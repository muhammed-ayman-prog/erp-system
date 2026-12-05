const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const {
  isValidResetPassword,
  generateTemporaryPassword,
} = require("./utils/passwordReset");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { logAction } = require("./utils/log");
const { normalizeUserEmail, isValidUserEmail, isInternalApsEmail } = require("./utils/userEmail");
const { requireActiveCaller, requireRoles, assertBranchAccess, assertPasswordChangeAllowed, assertPasswordResetSessionFresh, validatePositiveAmount, validateText } = require("./utils/authorization");
const { calculateClosingBalances, sumRefundPayments, filterSalesCancelledOnDate, isTransactionReversedInvoice, partitionRefundRowsForClosing, isInvoiceCancellationRecord } = require("./utils/dailyClosing");
const branches = require("./branches");
const audit = require("./audit");
const { getBusinessDateKey, getRecordBusinessDate: resolveRecordBusinessDate } = require("./utils/businessDate");
const { cancelRecordOnOpenBusinessDay, updateRecordOnOpenBusinessDay, createRecordOnOpenBusinessDay, isCancelledFinancialRecord } = require("./utils/expenseRecordMutations");
const { getBusinessDayLockRef, normalizeBusinessDateKey, readBusinessDayMutationVersions } = require("./utils/businessDateGuard");
const { commitDailyClosingWithLock } = require("./utils/dailyClosingLock");
admin.initializeApp();

// Resolve a salesperson login to the employee rows used by POS invoices.
// The mapping is stored on the user document so Firestore can scope target
// documents to the authenticated salesperson without exposing teammates.
const validateEmployeeAssignments = async ({ role, branchIds, employeeAssignments }) => {
  if (role !== "sales") return { employeeAssignments: [], employeeIds: [], employeeIdsByBranch: {} };

  const allowedBranchIds = Array.isArray(branchIds)
    ? [...new Set(branchIds.filter((id) => (
      typeof id === "string" &&
      id.trim() &&
      id.trim() !== "all" &&
      id.trim() !== "__all_assigned__"
    )))]
    : [];
  if (!allowedBranchIds.length) {
    throw new HttpsError("invalid-argument", "Assign the sales login to at least one branch");
  }

  const input = Array.isArray(employeeAssignments) ? employeeAssignments : [];
  const normalized = [];
  const seenBranches = new Set();

  for (const assignment of input) {
    const branchId = String(assignment?.branchId || "").trim();
    const employeeId = String(assignment?.employeeId || "").trim();
    if (!branchId || !employeeId) continue;
    if (!allowedBranchIds.includes(branchId)) {
      throw new HttpsError("invalid-argument", "Salesperson mapping must belong to an assigned branch");
    }
    if (seenBranches.has(branchId)) {
      throw new HttpsError("invalid-argument", "Select only one salesperson record per branch");
    }

    const branchSnap = await admin.firestore().collection("branches").doc(branchId).get();
    if (!branchSnap.exists) {
      throw new HttpsError("not-found", "Selected salesperson branch was not found");
    }
    const employee = (branchSnap.data()?.employees || []).find(
      (entry) => String(entry?.id || "") === employeeId
    );
    if (!employee || !String(employee.name || "").trim()) {
      throw new HttpsError("failed-precondition", "Selected salesperson is not registered in the branch");
    }

    seenBranches.add(branchId);
    normalized.push({
      branchId,
      employeeId,
      employeeName: String(employee.name).trim(),
    });
  }

  const missingBranchIds = allowedBranchIds.filter((branchId) => !seenBranches.has(branchId));
  if (missingBranchIds.length) {
    throw new HttpsError(
      "invalid-argument",
      "Link the sales login to one POS employee in every assigned branch"
    );
  }

  const employeeIdsByBranch = Object.fromEntries(
    normalized.map((assignment) => [assignment.branchId, [assignment.employeeId]])
  );

  return {
    employeeAssignments: normalized,
    employeeIds: normalized.map((assignment) => assignment.employeeId),
    employeeIdsByBranch,
  };
};

const getAuthorizedExpenseRecord = async (request, collectionName, id, allowedRoles = ["owner", "supervisor"]) => {
  const { caller } = await requireRoles(request, allowedRoles);

  if (typeof id !== "string" || !id.trim() || id.includes("/")) {
    throw new HttpsError("invalid-argument", "Record ID is required");
  }

  const db = admin.firestore();
  const recordRef = db.collection(collectionName).doc(id);
  const recordSnap = await recordRef.get();

  if (!recordSnap.exists) {
    throw new HttpsError("not-found", "Record not found");
  }

  const record = recordSnap.data();
  const branchId = record?.branchId;
  if (
  typeof branchId !== "string" ||
  !branchId.trim() ||
  branchId !== branchId.trim() ||
  branchId === "all" ||
  branchId === "__all_assigned__"
) {
  throw new HttpsError(
    "failed-precondition",
    "Record has invalid branch data"
  );
}

  assertBranchAccess(caller, branchId);

  const branchSnap = await db.collection("branches").doc(branchId).get();
  if (!branchSnap.exists) {
    throw new HttpsError(
      "failed-precondition",
      "Record branch does not exist"
    );
  }

  return { recordRef, recordSnap, record, branchId, branchSnap, caller };
};


const createFinancialRecordCancellation = ({ collectionName, action, kind }) => onCall(
  withLog(
    { action, module: "Expenses", severity: "danger" },
    async (request) => {
      const id = request.data?.id;
      const reason = validateText(request.data?.reason, "cancellation reason", 500);
      const { recordRef, record, branchId, branchSnap, caller } = await getAuthorizedExpenseRecord(
        request,
        collectionName,
        id,
        ["owner", "supervisor", "branch_manager"]
      );

      if (kind === "employee_bonus" && record.recordType === "branch_daily_target") {
        throw new HttpsError("failed-precondition", "Use the branch daily incentive cancellation operation for this record");
      }
      if (kind === "branch_daily_bonus" && record.recordType !== "branch_daily_target") {
        throw new HttpsError("failed-precondition", "This record is not a daily branch incentive");
      }

      const { before, after } = await cancelRecordOnOpenBusinessDay({
        db: admin.firestore(),
        recordRef,
        expectedBranchId: branchId,
        actorUid: request.auth.uid,
        actorName: caller.name || caller.displayName || request.auth.token?.name || caller.email || "",
        reason,
      });
      const branchName = String(branchSnap.data()?.name || before.branchName || "");
      const employeeName = before.employeeName || "";
      const targetName = kind === "expense"
        ? before.category || "Expense"
        : kind === "loan"
          ? employeeName || "Loan"
          : kind === "employee_bonus"
            ? employeeName || "Employee incentive"
            : "Daily branch incentive";

      return {
        success: true,
        branchId,
        branchName,
        targetId: id,
        targetName,
        before,
        after,
        logDetails: {
          amount: before.amount,
          category: before.category || "",
          employeeId: before.employeeId || "",
          employee: employeeName,
          note: before.note || "",
          businessDate: getRecordBusinessDate(before),
          recordType: kind,
          operation: "cancel",
          cancellationReason: reason,
          cancelledBy: request.auth.uid,
          cancelledByName: after.cancelledByName,
        },
      };
    }
  )
);

const getEmployeeForBranchRecord = (branchSnap, employeeId) => {
  if (typeof employeeId !== "string" || !employeeId.trim()) {
    throw new HttpsError("invalid-argument", "Employee is required");
  }

  const employees = branchSnap.data()?.employees;
  if (!Array.isArray(employees)) {
    throw new HttpsError(
      "failed-precondition",
      "Branch employee data is unavailable"
    );
  }

  const employee = employees.find(
    (entry) => entry && String(entry.id || "") === employeeId
  );
  if (!employee || typeof employee.name !== "string" || !employee.name.trim()) {
    throw new HttpsError(
      "failed-precondition",
      "Employee is not registered in this record's branch"
    );
  }

  return { id: employeeId, name: employee.name.trim() };
};

const validateConcreteBranchId = (branchId) => {
  if (
    typeof branchId !== "string" ||
    !branchId.trim() ||
    branchId !== branchId.trim() ||
    branchId === "all" ||
    branchId === "__all_assigned__"
  ) {
    throw new HttpsError("invalid-argument", "A specific branch is required");
  }
};

const validateBusinessDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid business date"
    );
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  // التأكد من أن التاريخ صحيح فعليًا
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid business date"
    );
  }

  // Future-date validation follows the same 03:00 Africa/Cairo business day.
  const todayBusinessDate = getBusinessDateKey(new Date());

  if (value > todayBusinessDate) {
    throw new HttpsError(
      "invalid-argument",
      "Business date cannot be in the future"
    );
  }

  return value;
};

// Keep the same key format used by DailyClosing.jsx (YYYY-M-D).
const toStoredBusinessDateKey = (value) => {
  const [year, month, day] = value.split("-");
  return `${Number(year)}-${Number(month)}-${Number(day)}`;
};

// Legacy records without businessDate follow the same 03:00 Africa/Cairo
// boundary. Backdated legacy invoices use saleDate before falling back to createdAt.
const getRecordBusinessDate = (record) => {
  const businessDate = resolveRecordBusinessDate(record, ["saleDate", "refundDate", "createdAt"]);
  if (!businessDate) {
    throw new HttpsError(
      "failed-precondition",
      "Cannot determine the business date for this legacy record"
    );
  }
  return businessDate;
};



exports.createUser = onCall(
  withLog({

  action:
    "CREATE_USER",

  module:
    "Users",

  severity:
    "success"

}, async (request) => {

    await requireRoles(request, ["owner"]);
    const data = request.data || {};

    const {
  email,
  password,
  name,
  role,
  branchIds,
  employeeAssignments,
} = data;

    const allowedRoles = new Set(["owner", "supervisor", "branch_manager", "assistant_manager", "sales"]);
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const normalizedName = typeof name === "string" ? name.trim() : "";
    if (!normalizedEmail || !password || !normalizedName || !role) {
      throw new HttpsError("invalid-argument", "Missing fields");
    }
    if (!allowedRoles.has(role)) {
      throw new HttpsError("invalid-argument", "Unsupported user role");
    }
    if (typeof password !== "string" || password.length < 6) {
      throw new HttpsError("invalid-argument", "Password must contain at least 6 characters");
    }

    const nextBranchIds = role === "owner" ? [] : (
      Array.isArray(branchIds)
        ? [...new Set(branchIds.filter((id) =>
            typeof id === "string" &&
            id.trim() &&
            id.trim() !== "all" &&
            id.trim() !== "__all_assigned__"
          ).map((id) => id.trim()))]
        : []
    );
    const normalizedEmployeeAssignments = await validateEmployeeAssignments({
      role,
      branchIds: nextBranchIds,
      employeeAssignments,
    });

    const userRecord = await admin.auth().createUser({
      email: normalizedEmail,
      password,
      displayName: normalizedName,
    });

    try {
      await admin.firestore().collection("users").doc(userRecord.uid).set({
        name: normalizedName,
        email: normalizedEmail,
        role,
        branchIds: nextBranchIds,
        employeeAssignments: normalizedEmployeeAssignments.employeeAssignments,
        employeeIds: normalizedEmployeeAssignments.employeeIds,
        employeeIdsByBranch: normalizedEmployeeAssignments.employeeIdsByBranch,
        status: "active",
        passwordChangeRequired: false,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (writeError) {
      // Avoid leaving an Auth account without its matching Firestore profile.
      try {
        await admin.auth().deleteUser(userRecord.uid);
      } catch (cleanupError) {
        console.error("createUser cleanup failed", {
          uid: userRecord.uid,
          message: cleanupError?.message || String(cleanupError),
        });
      }
      console.error("createUser profile write failed", writeError);
      throw new HttpsError("internal", "Could not create the user profile. No active user should be used until this is resolved.");
    }

    return {

  success: true,

  targetId:
    userRecord.uid,

  targetName:
    name,

  before:
    null,

  after: {

    name,

    email,

    role,

    branchIds: nextBranchIds,
    employeeAssignments: normalizedEmployeeAssignments.employeeAssignments,
    employeeIds: normalizedEmployeeAssignments.employeeIds,
    employeeIdsByBranch: normalizedEmployeeAssignments.employeeIdsByBranch,

    status:
      "active"

  },

  logDetails: {

    email,

    role,

    branchIds

  }

};
  })
);
exports.updateUser = onCall(
  withLog({

    action:
      "UPDATE_USER",

    module:
      "Users",

    severity:
      "info"

  }, async (request) => {

    const {
  uid,
  name,
  role,
  branchIds,
  employeeAssignments,
} = request.data;
    const { uid: authUid } = await requireRoles(request, ["owner"]);
    if (typeof uid !== "string" || !uid.trim() || uid.includes("/")) {
      throw new HttpsError("invalid-argument", "Invalid user ID");
    }
    if (typeof name !== "string" || !name.trim() || name.trim().length > 150) {
      throw new HttpsError("invalid-argument", "Invalid user name");
    }
    if (!["owner", "supervisor", "branch_manager", "assistant_manager", "sales"].includes(role)) {
      throw new HttpsError("invalid-argument", "Invalid user role");
    }
    if (!Array.isArray(branchIds) && role !== "owner") {
      throw new HttpsError("invalid-argument", "Invalid branch assignment");
    }
    if (uid === authUid) {
      // Owner may update profile details but cannot demote or lock their own account.
      if (role !== "owner") throw new HttpsError("failed-precondition", "You cannot change your own role");
    }

    const userRef = admin
  .firestore()
  .collection("users")
  .doc(uid);

const userSnap =
  await userRef.get();

if (!userSnap.exists) {
  throw new HttpsError(
    "not-found",
    "User not found"
  );
}

const before =
  userSnap.data();

const nextBranchIds =
  role === "owner"
    ? []
    : (Array.isArray(branchIds) ? branchIds : []);
const normalizedEmployeeAssignments = await validateEmployeeAssignments({
  role,
  branchIds: nextBranchIds,
  employeeAssignments,
});

await userRef.update({
  name,
  role,
  branchIds: nextBranchIds,
  employeeAssignments: normalizedEmployeeAssignments.employeeAssignments,
  employeeIds: normalizedEmployeeAssignments.employeeIds,
  employeeIdsByBranch: normalizedEmployeeAssignments.employeeIdsByBranch,
});

return {

  success: true,

  targetId:
    uid,

  targetName:
    name,

  before: {

    name:
      before.name,

    role:
      before.role,

    branchIds:
      before.branchIds || [],

    status:
      before.status

  },

  after: {

    name,

    role,

    branchIds: nextBranchIds,
    employeeAssignments: normalizedEmployeeAssignments.employeeAssignments,
    employeeIds: normalizedEmployeeAssignments.employeeIds,
    employeeIdsByBranch: normalizedEmployeeAssignments.employeeIdsByBranch,

    status:
      before.status

  },

  logDetails: {

    updatedFields: {

      name,

      role,

      branchIds:
        nextBranchIds

    }

  }

};
  })
);
exports.requestUserEmailChange = onCall(
  withLog(
    {
      action: "REQUEST_USER_EMAIL_CHANGE",
      module: "Users",
      severity: "warning",
    },
    async (request) => {
      const { uid: actorUid } = await requireRoles(request, ["owner"]);
      const targetUid = request.data?.uid;
      const requestedEmail = normalizeUserEmail(request.data?.newEmail);

      if (
        typeof targetUid !== "string" ||
        !targetUid.trim() ||
        targetUid !== targetUid.trim() ||
        targetUid.includes("/")
      ) {
        throw new HttpsError("invalid-argument", "Invalid user ID");
      }
      if (!isValidUserEmail(requestedEmail)) {
        throw new HttpsError("invalid-argument", "Enter a valid email address");
      }
      if (isInternalApsEmail(requestedEmail)) {
        throw new HttpsError(
          "invalid-argument",
          "Use a real inbox address. Internal APS addresses cannot receive verification or password reset emails."
        );
      }

      const db = admin.firestore();
      const userRef = db.collection("users").doc(targetUid);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        throw new HttpsError("not-found", "User not found");
      }

      let targetAuth;
      try {
        targetAuth = await admin.auth().getUser(targetUid);
      } catch (error) {
        if (error?.code === "auth/user-not-found") {
          throw new HttpsError("not-found", "Authentication account not found");
        }
        throw error;
      }

      if (targetAuth.disabled || userSnap.data()?.status === "disabled") {
        throw new HttpsError("failed-precondition", "Activate the user account before changing its email");
      }

      const currentEmail = normalizeUserEmail(targetAuth.email || userSnap.data()?.email);
      if (requestedEmail === currentEmail) {
        throw new HttpsError("failed-precondition", "The new email is already assigned to this account");
      }

      try {
        const existingAccount = await admin.auth().getUserByEmail(requestedEmail);
        if (existingAccount.uid !== targetUid) {
          throw new HttpsError("already-exists", "This email address is already used by another account");
        }
        throw new HttpsError("failed-precondition", "The new email is already assigned to this account");
      } catch (error) {
        if (error instanceof HttpsError) throw error;
        if (error?.code !== "auth/user-not-found") throw error;
      }

      const target = userSnap.data() || {};
      await userRef.update({
        pendingEmail: requestedEmail,
        emailChangeRequestedAt: FieldValue.serverTimestamp(),
        emailChangeRequestedBy: actorUid,
      });

      return {
        success: true,
        targetId: targetUid,
        targetName: target.name || targetAuth.displayName || "",
        before: { email: currentEmail },
        after: { email: currentEmail, pendingEmail: requestedEmail },
        logDetails: {
          requestedEmail,
          verificationRequired: true,
        },
      };
    }
  )
);

// The account holder completes the email change only after Firebase Auth has
// verified ownership of the pending address. Firestore is updated from the
// server, never from the browser, and the existing UID/password are retained.
exports.completePendingUserEmailChange = onCall(async (request) => {
  // Use the same active-account, password-reset and auth_time gate as every
  // other protected callable before accepting a verified email change.
  const { uid } = await requireActiveCaller(request);

  let authRecord;
  try {
    authRecord = await admin.auth().getUser(uid);
  } catch (error) {
    if (error?.code === "auth/user-not-found") {
      throw new HttpsError("not-found", "Authentication account not found");
    }
    throw error;
  }

  const verifiedEmail = normalizeUserEmail(authRecord.email);
  if (!verifiedEmail || authRecord.emailVerified !== true || authRecord.disabled) {
    throw new HttpsError("failed-precondition", "Verify the new email address before completing this change");
  }

  const db = admin.firestore();
  const userRef = db.collection("users").doc(uid);
  let beforeEmail = "";
  let targetName = "";

  await db.runTransaction(async (transaction) => {
    const userSnap = await transaction.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError("not-found", "User profile not found");
    }

    const profile = userSnap.data() || {};
    const pendingEmail = normalizeUserEmail(profile.pendingEmail);
    if (!pendingEmail || pendingEmail !== verifiedEmail) {
      throw new HttpsError("failed-precondition", "The verified email does not match the pending email change");
    }
    if (profile.status !== "active" || authRecord.disabled) {
      throw new HttpsError("permission-denied", "Active user account required");
    }
    // Re-check inside the transaction so a reset that starts after the initial
    // caller check cannot race this identity change.
    assertPasswordChangeAllowed(profile);
    assertPasswordResetSessionFresh(request, profile);

    beforeEmail = normalizeUserEmail(profile.email);
    targetName = profile.name || authRecord.displayName || "";
    transaction.update(userRef, {
      email: verifiedEmail,
      emailVerified: true,
      emailUpdatedAt: FieldValue.serverTimestamp(),
      emailUpdatedBy: uid,
      pendingEmail: FieldValue.delete(),
      emailChangeRequestedAt: FieldValue.delete(),
      emailChangeRequestedBy: FieldValue.delete(),
      // Invalidate sessions established before the verified identity change.
      passwordSessionInvalidatedAt: Math.floor(Date.now() / 1000) + 1,
    });
  });

  try {
    await admin.auth().revokeRefreshTokens(uid);
  } catch (error) {
    console.error("Email change token revocation failed", {
      uid,
      message: error?.message || String(error),
    });
  }

  try {
    await logAction({
      action: "COMPLETE_USER_EMAIL_CHANGE",
      module: "Users",
      severity: "success",
      status: "success",
      performedBy: uid,
      performedByName: targetName,
      targetId: uid,
      targetName,
      before: { email: beforeEmail },
      after: { email: verifiedEmail },
      details: { verifiedByAccountHolder: true },
    });
  } catch (logError) {
    console.error("Email change completion audit failed", logError?.message || logError);
  }

  return { success: true, email: verifiedEmail };
});

exports.resetUserPassword = onCall(
  withLog(
    {
      action: "RESET_USER_PASSWORD",
      module: "Users",
      severity: "warning",
    },
    async (request) => {
      const { uid: actorUid } = await requireRoles(request, ["owner"]);
      const { uid: targetUid, mode } = request.data || {};

      if (
        typeof targetUid !== "string" ||
        !targetUid.trim() ||
        targetUid !== targetUid.trim() ||
        targetUid.includes("/")
      ) {
        throw new HttpsError("invalid-argument", "Invalid user ID");
      }
      if (mode !== "temporary" && mode !== "manual") {
        throw new HttpsError("invalid-argument", "Invalid password reset mode");
      }
      if (targetUid === actorUid) {
        throw new HttpsError(
          "failed-precondition",
          "Use another Owner account to reset your own password"
        );
      }

      const db = admin.firestore();
      const userRef = db.collection("users").doc(targetUid);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        throw new HttpsError("not-found", "User not found");
      }

      const target = userSnap.data() || {};
      const nextPassword = mode === "temporary"
        ? generateTemporaryPassword()
        : request.data?.password;

      if (!isValidResetPassword(nextPassword)) {
        throw new HttpsError(
          "invalid-argument",
          "Password must contain between 8 and 128 characters"
        );
      }

      // Mark the account as requiring a password change before changing Auth.
      // Firestore rules and every protected callable will block the account
      // immediately. If Auth update fails, restore the previous profile flags.
      const previousResetState = {
        passwordChangeRequired: target.passwordChangeRequired === true,
        passwordResetAt: target.passwordResetAt,
        passwordResetBy: target.passwordResetBy,
        passwordSessionInvalidatedAt: target.passwordSessionInvalidatedAt,
        passwordResetInProgress: target.passwordResetInProgress === true,
      };

      await userRef.update({
        passwordChangeRequired: true,
        passwordResetInProgress: true,
        passwordResetAt: FieldValue.serverTimestamp(),
        passwordResetBy: actorUid,
        passwordSessionInvalidatedAt: Math.floor(Date.now() / 1000) + 1,
      });

      try {
        await admin.auth().updateUser(targetUid, { password: nextPassword });
      } catch (authError) {
        try {
          await userRef.update({
            passwordChangeRequired: previousResetState.passwordChangeRequired,
            passwordResetAt: previousResetState.passwordResetAt ?? FieldValue.delete(),
            passwordResetBy: previousResetState.passwordResetBy ?? FieldValue.delete(),
            passwordSessionInvalidatedAt: previousResetState.passwordSessionInvalidatedAt ?? FieldValue.delete(),
            passwordResetInProgress: previousResetState.passwordResetInProgress,
          });
        } catch (rollbackError) {
          console.error("Password reset profile rollback failed", {
            uid: targetUid,
            message: rollbackError?.message || String(rollbackError),
          });
        }
        if (authError?.code === "auth/user-not-found") {
          throw new HttpsError("not-found", "Authentication account not found");
        }
        console.error("Admin password update failed", {
          uid: targetUid,
          message: authError?.message || String(authError),
        });
        throw new HttpsError("internal", "Could not reset the user password");
      }

      await userRef.update({ passwordResetInProgress: false });

      let sessionsRevoked = true;
      try {
        await admin.auth().revokeRefreshTokens(targetUid);
      } catch (revokeError) {
        sessionsRevoked = false;
        console.error("Password reset token revocation failed", {
          uid: targetUid,
          message: revokeError?.message || String(revokeError),
        });
      }

      return {
        success: true,
        targetId: targetUid,
        targetName: String(target.name || target.email || ""),
        before: {
          passwordChangeRequired: previousResetState.passwordChangeRequired,
        },
        after: {
          passwordChangeRequired: true,
        },
        logDetails: {
          resetMode: mode,
          sessionsRevoked,
          passwordChangeRequired: true,
        },
        ...(mode === "temporary" ? { temporaryPassword: nextPassword } : {}),
      };
    }
  )
);

exports.completeForcedPasswordChange = onCall(async (request) => {
  const { uid, caller } = await requireActiveCaller(request, {
    allowPasswordChangeRequired: true,
  });

  if (caller.passwordChangeRequired !== true) {
    throw new HttpsError("failed-precondition", "No required password change is pending");
  }

  const newPassword = request.data?.newPassword;
  if (!isValidResetPassword(newPassword)) {
    throw new HttpsError(
      "invalid-argument",
      "Password must contain between 8 and 128 characters"
    );
  }

  // The signed-in user can only change their own password. The plaintext
  // password is sent directly to Auth and is never written to Firestore or Logs.
  await admin.auth().updateUser(uid, { password: newPassword });

  // Invalidate every session that authenticated with the temporary password,
  // including parallel sessions created after the administrator's reset.
  // auth_time is second-granularity, so use the next second as the boundary;
  // the user signs in again with the permanent password after this completes.
  const invalidatedAt = Math.floor(Date.now() / 1000) + 1;
  await admin.firestore().collection("users").doc(uid).update({
    passwordChangeRequired: false,
    passwordChangedAt: FieldValue.serverTimestamp(),
    passwordSessionInvalidatedAt: invalidatedAt,
    passwordResetBy: FieldValue.delete(),
  });
  try {
    await admin.auth().revokeRefreshTokens(uid);
  } catch (revokeError) {
    // The profile's auth_time boundary and Firestore/Callable checks still
    // block the temporary-password sessions if token revocation is unavailable.
    console.error("Forced password change token revocation failed", {
      uid,
      message: revokeError?.message || String(revokeError),
    });
  }

  return { success: true, requiresSignIn: true };
});

exports.toggleUserStatus = onCall(
  withLog({

    action:
      "TOGGLE_USER_STATUS",

    module:
      "Users",

    severity:
      "warning"

  }, async (request) => {

    const { uid: authUid } = await requireRoles(request, ["owner"]);
    const { uid } = request.data || {};
    if (typeof uid !== "string" || !uid.trim() || uid.includes("/")) {
      throw new HttpsError("invalid-argument", "Invalid user ID");
    }
    if (uid === authUid) {
      throw new HttpsError(
        "permission-denied",
        "You cannot disable yourself"
      );
    }
    const userRef = admin.firestore().collection("users").doc(uid);
    const snap = await userRef.get();

    if (!snap.exists) throw new HttpsError("not-found", "User not found");
    const current = snap.data().status || "active";
    if (snap.data().role === "owner") {
      throw new HttpsError(
        "permission-denied",
        "Owner cannot be disabled"
      );
    }
    const next = current === "active" ? "disabled" : "active";

    await userRef.update({ status: next });

    return {

  success: true,

  targetId:
    uid,

  targetName:
    snap.data().name || "",

  before: {

    status:
      current

  },

  after: {

    status:
      next

  },

  logDetails: {

    oldStatus:
      current,

    newStatus:
      next

  }

};
  })
);
exports.createExpense = onCall(
  withLog(
    {
      action: "CREATE_EXPENSE",
      module: "Expenses",
      severity: "success",
    },
    async (request) => {

      const { uid, caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager"]);
      const { amount, note, category, branchId, businessDate } = request.data || {};
      const safeAmount = validatePositiveAmount(amount, "expense amount");
      const safeCategory = validateText(category, "expense category", 100, true);
      const safeNote = validateText(note, "expense note", 1000);
      const validBusinessDate = validateBusinessDate(businessDate);
      assertBranchAccess(caller, branchId);

      const branchSnap = await admin.firestore().collection("branches").doc(branchId).get();
      if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) {
        throw new HttpsError("failed-precondition", "Branch is unavailable");
      }
      const db = admin.firestore();
      const expenseRef = await createRecordOnOpenBusinessDay({
        db,
        collectionName: "expenses",
        branchId,
        businessDate: validBusinessDate,
        recordData: {
          amount: safeAmount,
          note: safeNote,
          category: safeCategory,
          branchId,
          businessDate: validBusinessDate,
          userId: uid,
          createdAt: FieldValue.serverTimestamp(),
        },
      });
      const branchName = branchSnap.data()?.name || "";
      return {
        success: true,

        branchId,
        branchName,

        targetId: expenseRef.id,
        targetName: safeCategory,

        before: null,

        after: {
  amount: safeAmount,
  note: safeNote,
  category: safeCategory,
  branchId,
  businessDate: validBusinessDate,
},

        logDetails: {
  amount: safeAmount,
  category: safeCategory,
  note: safeNote,
  businessDate: validBusinessDate,
}
      };
    }
  )
);
exports.updateExpense = onCall(
  withLog(
    {
      action: "UPDATE_EXPENSE",
      module: "Expenses",
      severity: "warning",
    },
    async (request) => {
      const { id, amount, note, category, businessDate } = request.data || {};
      const {
        recordRef: expenseRef,
        record: before,
        branchId,
        branchSnap,
      } = await getAuthorizedExpenseRecord(request, "expenses", id);
      if (isCancelledFinancialRecord(before)) {
        throw new HttpsError("failed-precondition", "Cancelled records cannot be edited");
      }
      const safeAmount = validatePositiveAmount(amount, "expense amount");
      const safeCategory = validateText(category, "expense category", 100, true);
      const safeNote = validateText(note, "expense note", 1000);
      const updateData = { amount: safeAmount, note: safeNote, category: safeCategory };

if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}
const originalBusinessDate = getRecordBusinessDate(before);
const updatedBusinessDate = updateData.businessDate || before.businessDate || originalBusinessDate;
      await updateRecordOnOpenBusinessDay({
        db: admin.firestore(),
        recordRef: expenseRef,
        expectedBranchId: branchId,
        updateData,
      });

      return {
        success: true,

        branchId,

        branchName:
          branchSnap.exists
            ? branchSnap.data().name
            : "",

        targetId: id,

        targetName:
          category,

        before: {
          amount:
            before.amount,
          note:
            before.note,
          category:
            before.category,
          businessDate: before.businessDate || "",
        },

        after: {
  amount: safeAmount,
  note: safeNote,
  category: safeCategory,
  businessDate: updatedBusinessDate,
},

        logDetails: {
  amount: safeAmount,
  note: safeNote,
  category: safeCategory,
  businessDate: updatedBusinessDate,
},
      };
    }
  )
);
exports.cancelExpense = createFinancialRecordCancellation({ collectionName: "expenses", action: "CANCEL_EXPENSE", kind: "expense" });
// Backward-compatible callable name; it now performs a soft cancellation.
exports.deleteExpense = createFinancialRecordCancellation({ collectionName: "expenses", action: "CANCEL_EXPENSE", kind: "expense" });

exports.createLoan = onCall(
  withLog(
    {
      action: "ADD_LOAN",
      module: "Expenses",
      severity: "success",
    },
    async (request) => {

      const { caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager"]);
      const { employeeId, amount, note, branchId, businessDate } = request.data || {};
      assertBranchAccess(caller, branchId);
      const safeAmount = validatePositiveAmount(amount, "loan amount");
      const validBusinessDate = validateBusinessDate(businessDate);
      const branchSnap = await admin.firestore().collection("branches").doc(branchId).get();
      if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) throw new HttpsError("failed-precondition", "Branch is unavailable");
      const employee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const safeNote = validateText(note, "loan note", 1000);
      const db = admin.firestore();
      const loanRef = await createRecordOnOpenBusinessDay({
        db,
        collectionName: "loans",
        branchId,
        businessDate: validBusinessDate,
        recordData: {
          employeeId: employee.id,
          employeeName: employee.name,
          amount: safeAmount,
          note: safeNote,
          branchId,
          businessDate: validBusinessDate,
          createdAt: FieldValue.serverTimestamp(),
        },
      });

      return {
        success: true,

        branchId,

        branchName:
          branchSnap.exists
            ? branchSnap.data().name
            : "",

        targetId:
          loanRef.id,

        targetName:
          employee.name,

        before: null,

        after: {
  employeeId: employee.id,
  employeeName: employee.name,
  amount: safeAmount,
  note: safeNote,
  businessDate: validBusinessDate,
},

        logDetails: {
  employeeId: employee.id,
  employee: employee.name,
  amount: safeAmount,
  note: safeNote,
  businessDate: validBusinessDate,
},
      };
    }
  )
);
exports.updateLoan = onCall(
  withLog(
    {
      action: "UPDATE_LOAN",
      module: "Expenses",
      severity: "warning",
    },
    async (request) => {
      const {
        id,
        employeeId,
        amount,
        note,
        businessDate,
      } = request.data || {};
      const {
        recordRef: ref,
        record: before,
        branchId,
        branchSnap,
      } = await getAuthorizedExpenseRecord(request, "loans", id);
      if (isCancelledFinancialRecord(before)) {
        throw new HttpsError("failed-precondition", "Cancelled records cannot be edited");
      }
      const validatedEmployee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const safeAmount = validatePositiveAmount(amount, "loan amount");
      const safeNote = validateText(note, "loan note", 1000);
      const updateData = { employeeId: validatedEmployee.id, employeeName: validatedEmployee.name, amount: safeAmount, note: safeNote };

if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}

const originalBusinessDate = getRecordBusinessDate(before);
const updatedBusinessDate = updateData.businessDate || before.businessDate || originalBusinessDate;
await updateRecordOnOpenBusinessDay({
  db: admin.firestore(),
  recordRef: ref,
  expectedBranchId: branchId,
  updateData,
});

      return {
        success: true,

        branchId,

        branchName:
          branchSnap.exists
            ? branchSnap.data().name
            : "",

        targetId: id,

        targetName:
          validatedEmployee.name,

        before: {
  ...before,
  businessDate: before.businessDate || "",
},

after: {
  employeeId: validatedEmployee.id,
  employeeName: validatedEmployee.name,
  amount: safeAmount,
  note: safeNote,
  businessDate: updatedBusinessDate,
},

        logDetails: {
  employeeId: validatedEmployee.id,
  employee: validatedEmployee.name,
  amount: safeAmount,
  note: safeNote,
  businessDate: updatedBusinessDate,
},
      };
    }
  )
);

exports.cancelLoan = createFinancialRecordCancellation({ collectionName: "loans", action: "CANCEL_LOAN", kind: "loan" });
// Backward-compatible callable name; it now performs a soft cancellation.
exports.deleteLoan = createFinancialRecordCancellation({ collectionName: "loans", action: "CANCEL_LOAN", kind: "loan" });

exports.createBonus = onCall(
  withLog(
    {
      action: "ADD_BONUS",
      module: "Expenses",
      severity: "success",
    },
    async (request) => {
      const { caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager"]);
      const { employeeId, amount, note, branchId, businessDate } = request.data || {};
      assertBranchAccess(caller, branchId);
      const safeAmount = validatePositiveAmount(amount, "bonus amount");
      const safeNote = validateText(note, "bonus note", 1000);
      const validBusinessDate = validateBusinessDate(businessDate);
      const branchSnap = await admin.firestore().collection("branches").doc(branchId).get();
      if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) throw new HttpsError("failed-precondition", "Branch is unavailable");
      const employee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const db = admin.firestore();
      const bonusRef = await createRecordOnOpenBusinessDay({
        db,
        collectionName: "bonuses",
        branchId,
        businessDate: validBusinessDate,
        recordData: {
          employeeId: employee.id,
          employeeName: employee.name,
          amount: safeAmount,
          note: safeNote,
          branchId,
          businessDate: validBusinessDate,
          createdAt: FieldValue.serverTimestamp(),
        },
      });

      return {
        success: true,

        branchId,

        branchName: branchSnap.exists
          ? branchSnap.data().name
          : "",

        targetId: bonusRef.id,

        targetName: employee.name,

        before: null,

        after: {
          employeeId: employee.id,
          employeeName: employee.name,
          amount: safeAmount,
          note: safeNote,
          businessDate: validBusinessDate,
        },

        logDetails: {
          employeeId: employee.id,
          employee: employee.name,
          amount: safeAmount,
          note: safeNote,
          businessDate: validBusinessDate,
        },
      };
    }
  )
);


exports.updateBonus = onCall(
  withLog(
    {
      action: "UPDATE_BONUS",
      module: "Expenses",
      severity: "warning",
    },
    async (request) => {
      const {
        id,
        employeeId,
        amount,
        note,
        businessDate,
      } = request.data || {};
      const {
        recordRef: ref,
        record: before,
        branchId,
        branchSnap,
      } = await getAuthorizedExpenseRecord(request, "bonuses", id);
      if (isCancelledFinancialRecord(before)) {
        throw new HttpsError("failed-precondition", "Cancelled records cannot be edited");
      }
      if (before.recordType === "branch_daily_target") {
        throw new HttpsError("failed-precondition", "Use the branch daily bonus update operation for this record");
      }
      const validatedEmployee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const safeAmount = validatePositiveAmount(amount, "bonus amount");
      const safeNote = validateText(note, "bonus note", 1000);
      const updateData = { employeeId: validatedEmployee.id, employeeName: validatedEmployee.name, amount: safeAmount, note: safeNote };

      if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}

      const originalBusinessDate = getRecordBusinessDate(before);
      const updatedBusinessDate = updateData.businessDate || before.businessDate || originalBusinessDate;

      await updateRecordOnOpenBusinessDay({
        db: admin.firestore(),
        recordRef: ref,
        expectedBranchId: branchId,
        updateData,
      });

      return {
        success: true,

        branchId,

        branchName: branchSnap.exists
          ? branchSnap.data().name
          : "",

        targetId: id,

        targetName: validatedEmployee.name,

        before: {
          ...before,
          businessDate: before.businessDate || "",
        },

        after: {
          employeeId: validatedEmployee.id,
          employeeName: validatedEmployee.name,
          amount: safeAmount,
          note: safeNote,
          businessDate: updatedBusinessDate,
        },

        logDetails: {
          employeeId: validatedEmployee.id,
          employee: validatedEmployee.name,
          amount: safeAmount,
          note: safeNote,
          businessDate: updatedBusinessDate,
        },
      };
    }
  )
);

exports.cancelBonus = createFinancialRecordCancellation({ collectionName: "bonuses", action: "CANCEL_BONUS", kind: "employee_bonus" });
// Backward-compatible callable name; it now performs a soft cancellation.
exports.deleteBonus = createFinancialRecordCancellation({ collectionName: "bonuses", action: "CANCEL_BONUS", kind: "employee_bonus" });

exports.createBranchDailyTarget = onCall(
  withLog(
    {
      action: "ADD_BRANCH_DAILY_TARGET",
      module: "Expenses",
      severity: "success",
    },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager"]);
      const { amount, note, branchId, businessDate } = request.data || {};
      assertBranchAccess(caller, branchId);

      const safeAmount = validatePositiveAmount(amount, "branch daily bonus amount");
      const safeNote = validateText(note, "branch daily bonus note", 1000);
      const validBusinessDate = validateBusinessDate(businessDate);
      const db = admin.firestore();
      const branchSnap = await db.collection("branches").doc(branchId).get();

      if (
        !branchSnap.exists ||
        branchSnap.data()?.archived === true ||
        branchSnap.data()?.isArchived === true ||
        ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())
      ) {
        throw new HttpsError("failed-precondition", "Branch is unavailable");
      }

      const branchName = String(branchSnap.data()?.name || "");
      const targetRef = await createRecordOnOpenBusinessDay({
        db,
        collectionName: "branchDailyTargets",
        branchId,
        businessDate: validBusinessDate,
        recordData: {
          recordType: "branch_daily_target",
          amount: safeAmount,
          note: safeNote,
          branchId,
          branchName,
          businessDate: validBusinessDate,
          createdById: uid,
          createdBy: caller.name || caller.displayName || request.auth?.token?.name || "Unknown",
          createdAt: FieldValue.serverTimestamp(),
        },
      });

      return {
        success: true,
        branchId,
        branchName,
        targetId: targetRef.id,
        targetName: "Branch Daily Bonus",
        before: null,
        after: {
          recordType: "branch_daily_target",
          amount: safeAmount,
          note: safeNote,
          businessDate: validBusinessDate,
        },
        logDetails: {
          branchId,
          branchName,
          amount: safeAmount,
          note: safeNote,
          businessDate: validBusinessDate,
          recordType: "branch_daily_target",
        },
      };
    }
  )
);

exports.updateBranchDailyTarget = onCall(
  withLog(
    {
      action: "UPDATE_BRANCH_DAILY_TARGET",
      module: "Expenses",
      severity: "warning",
    },
    async (request) => {
      const { id, amount, note, businessDate } = request.data || {};
      const {
        recordRef,
        record: before,
        branchId,
        branchSnap,
      } = await getAuthorizedExpenseRecord(request, "branchDailyTargets", id);

      if (isCancelledFinancialRecord(before)) {
        throw new HttpsError("failed-precondition", "Cancelled records cannot be edited");
      }
      if (before.recordType !== "branch_daily_target") {
        throw new HttpsError("failed-precondition", "This record is not a branch daily bonus");
      }

      const safeAmount = validatePositiveAmount(amount, "branch daily bonus amount");
      const safeNote = validateText(note, "branch daily bonus note", 1000);
      const updatedBusinessDate = businessDate === undefined
        ? getRecordBusinessDate(before)
        : validateBusinessDate(businessDate);

      await updateRecordOnOpenBusinessDay({
        db: admin.firestore(),
        recordRef,
        expectedBranchId: branchId,
        updateData: {
          amount: safeAmount,
          note: safeNote,
          businessDate: updatedBusinessDate,
        },
      });

      const branchName = String(branchSnap.data()?.name || before.branchName || "");
      return {
        success: true,
        branchId,
        branchName,
        targetId: id,
        targetName: "Branch Daily Bonus",
        before: {
          recordType: before.recordType,
          amount: before.amount,
          note: before.note || "",
          businessDate: getRecordBusinessDate(before),
        },
        after: {
          recordType: before.recordType,
          amount: safeAmount,
          note: safeNote,
          businessDate: updatedBusinessDate,
        },
        logDetails: {
          branchId,
          branchName,
          amount: safeAmount,
          note: safeNote,
          businessDate: updatedBusinessDate,
          recordType: "branch_daily_target",
        },
      };
    }
  )
);

exports.cancelBranchDailyTarget = createFinancialRecordCancellation({ collectionName: "branchDailyTargets", action: "CANCEL_BRANCH_DAILY_BONUS", kind: "branch_daily_bonus" });
// Backward-compatible callable name; it now performs a soft cancellation.
exports.deleteBranchDailyTarget = createFinancialRecordCancellation({ collectionName: "branchDailyTargets", action: "CANCEL_BRANCH_DAILY_BONUS", kind: "branch_daily_bonus" });

exports.getBusinessDayStatuses = onCall(async (request) => {
  const { caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager", "assistant_manager"]);
  const groups = request.data?.groups;
  if (!Array.isArray(groups) || groups.length > 20) {
    throw new HttpsError("invalid-argument", "A valid list of branch business dates is required");
  }

  const checks = [];
  for (const group of groups) {
    const branchId = group?.branchId;
    validateConcreteBranchId(branchId);
    assertBranchAccess(caller, branchId);
    const dates = Array.isArray(group?.businessDates) ? group.businessDates : [];
    if (dates.length > 30) throw new HttpsError("invalid-argument", "Too many business dates in one branch group");
    for (const rawDate of dates) {
      const businessDate = normalizeBusinessDateKey(rawDate);
      checks.push({ branchId, businessDate });
    }
  }
  if (checks.length > 300) throw new HttpsError("invalid-argument", "Too many business dates requested");

  const db = admin.firestore();
  const closedKeys = [];
  await Promise.all(checks.map(async ({ branchId, businessDate }) => {
    const lockRef = getBusinessDayLockRef(db, branchId, businessDate);
    const closingQuery = db.collection("dailyClosings")
      .where("branchId", "==", branchId)
      .where("businessDate", "==", businessDate);
    const [lockSnapshot, closingSnapshot] = await Promise.all([lockRef.get(), closingQuery.get()]);
    const lockData = lockSnapshot.exists ? lockSnapshot.data() || {} : {};
    const hasActiveClosing = closingSnapshot.docs.some((doc) => doc.data()?.status !== "reopened");
    if (lockData.status === "closed" || hasActiveClosing) closedKeys.push(`${branchId}::${businessDate}`);
  }));

  return { closedKeys };
});

exports.createDailyClosing = onCall(
  withLog(
    {
      action: "CREATE_DAILY_CLOSING",
      module: "DailyClosing",
      severity: "success",
    },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager"]);
      const data = request.data || {};
      const { branchId, businessDate } = data;
      validateConcreteBranchId(branchId);
      assertBranchAccess(caller, branchId);
      const validBusinessDate = validateBusinessDate(businessDate);
      const storedBusinessDate = toStoredBusinessDateKey(validBusinessDate);
      const db = admin.firestore();
      const businessDayLockRef = getBusinessDayLockRef(db, branchId, validBusinessDate);
      const [initialLockSnapshot, initialMutationCounters] = await Promise.all([
        businessDayLockRef.get(),
        readBusinessDayMutationVersions(db, branchId, validBusinessDate),
      ]);
      const initialLockData = initialLockSnapshot.exists ? initialLockSnapshot.data() || {} : {};
      if (initialLockData.status === "closed") {
        throw new HttpsError("already-exists", "This business day is already closed");
      }

      const branchSnap = await db.collection("branches").doc(branchId).get();
      if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) {
        throw new HttpsError("failed-precondition", "Branch is unavailable");
      }
      const branchName = branchSnap.data()?.name || "";

      // Closing figures are derived from server-owned operational records.
      // The client is trusted only for the physical counted amounts and notes.
      const loadBranchRows = async (collectionName) => {
        const snapshot = await db.collection(collectionName).where("branchId", "==", branchId).get();
        return snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((record) => {
            let recordDate;
            try {
              recordDate = getRecordBusinessDate(record);
            } catch {
              throw new HttpsError(
                "failed-precondition",
                `Cannot close this day because ${collectionName}/${record.id} has no valid business date. Correct the record first.`
              );
            }
            return recordDate === validBusinessDate;
          });
      };

      const loadLegacyCancelledSales = async () => {
        const snapshot = await db.collection("sales")
          .where("branchId", "==", branchId)
          .where("status", "==", "cancelled")
          .get();
        return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      };
      const [rawSalesRows, refundRows, expenseRows, loanRows, bonusRows, branchDailyTargetRows, cancelledSales] = await Promise.all([
        loadBranchRows("sales"),
        loadBranchRows("returns"),
        loadBranchRows("expenses"),
        loadBranchRows("loans"),
        loadBranchRows("bonuses"),
        loadBranchRows("branchDailyTargets"),
        loadLegacyCancelledSales(),
      ]);
      // Same-day cancellations are excluded from both that day's sales and
      // refund totals (the incoming payment and its reversal net to zero).
      // Later cancellations remain excluded from sales but their cash refund
      // is booked separately on the actual cancellation business day.
      const salesRows = filterSalesCancelledOnDate(
        rawSalesRows,
        cancelledSales,
        validBusinessDate,
        getRecordBusinessDate
      );
      const {
        merchandiseRefunds,
        cancellationRefunds: invoiceCancellationRefundRows,
      } = partitionRefundRowsForClosing(
        refundRows,
        cancelledSales,
        validBusinessDate,
        getRecordBusinessDate
      );
      const cancellationRefundInvoiceIds = new Set(
        refundRows
          .filter((row) => isInvoiceCancellationRecord(row) && typeof row.invoiceDocId === "string")
          .map((row) => row.invoiceDocId)
      );
      // Legacy cancelled invoices have no dedicated refund row. Match their
      // cancellation timestamp independently from the original sale date.
      const legacyCancellationPayments = [];
      for (const sale of cancelledSales) {
        // A transaction reversal is a bookkeeping correction, not a cash refund.
        // Its source sale and refund rows are both removed from operational totals.
        if (isTransactionReversedInvoice(sale)) continue;
        if (cancellationRefundInvoiceIds.has(sale.id)) continue;
        if (!sale.cancelledAt) {
          throw new HttpsError("failed-precondition", `Cancelled invoice ${sale.invoiceNumber || sale.id} has no cancellation timestamp; reconcile before closing`);
        }
        let cancellationDate;
        try {
          cancellationDate = getRecordBusinessDate({ createdAt: sale.cancelledAt });
        } catch {
          throw new HttpsError("failed-precondition", `Cancelled invoice ${sale.invoiceNumber || sale.id} has an invalid cancellation timestamp`);
        }
        if (cancellationDate !== validBusinessDate) continue;
        let originalSaleBusinessDate;
        try {
          originalSaleBusinessDate = getRecordBusinessDate(sale);
        } catch {
          throw new HttpsError("failed-precondition", `Cancelled invoice ${sale.invoiceNumber || sale.id} has an invalid original sale date`);
        }
        // Same-day cancelled sale and refund are a net-zero pair. Do not book
        // the outgoing leg after its incoming sale has been removed above.
        if (originalSaleBusinessDate === validBusinessDate) continue;
        const payments = Array.isArray(sale.payments) && sale.payments.length
          ? sale.payments
          : [{ method: sale.paymentMethod || "cash", amount: sale.total }];
        const normalizedPayments = payments.map((payment) => {
          const method = String(payment?.method || "").toLowerCase();
          const amount = Number(payment?.amount ?? 0);
          if (!["cash", "visa", "instapay"].includes(method) || !Number.isFinite(amount) || amount < 0) {
            throw new HttpsError("failed-precondition", `Cancelled invoice ${sale.invoiceNumber || sale.id} has invalid payment details`);
          }
          return { method, amount: Math.round((amount + Number.EPSILON) * 100) / 100 };
        });
        const paymentCents = normalizedPayments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
        if (paymentCents !== Math.round(Number(sale.total || 0) * 100)) {
          throw new HttpsError("failed-precondition", `Cancelled invoice ${sale.invoiceNumber || sale.id} payment details do not match its total`);
        }
        legacyCancellationPayments.push(normalizedPayments);
      }
      const closingTotals = calculateClosingBalances({
        sales: salesRows,
        refunds: merchandiseRefunds,
        cancellationRefunds: invoiceCancellationRefundRows,
        expenses: expenseRows,
        loans: loanRows,
        bonuses: bonusRows,
        branchDailyTargets: branchDailyTargetRows,
      });
      if (legacyCancellationPayments.length) {
        const legacyRefunds = sumRefundPayments([], legacyCancellationPayments);
        closingTotals.cancellationRefunds.total += legacyRefunds.total;
        closingTotals.cancellationRefunds.cash += legacyRefunds.cash;
        closingTotals.cancellationRefunds.visa += legacyRefunds.visa;
        closingTotals.cancellationRefunds.instapay += legacyRefunds.instapay;
        closingTotals.expectedCash -= legacyRefunds.cash;
        closingTotals.expectedVisa -= legacyRefunds.visa;
        closingTotals.expectedInstapay -= legacyRefunds.instapay;
      }
      const { salesPayments, refunds, cancellationRefunds, exchangeDifference, totalSales, invoices, exchangeCount, totalExpenses, totalLoans, totalBonuses, totalBranchDailyTargets, expectedCash, expectedVisa, expectedInstapay } = closingTotals;

      const readActual = (key) => {
        const value = Number(data[key] ?? 0);
        if (!Number.isFinite(value) || value < 0) throw new HttpsError("invalid-argument", `Invalid actual amount: ${key}`);
        return Math.round((value + Number.EPSILON) * 100) / 100;
      };
      const actualCash = readActual("actualCash");
      const actualVisa = readActual("actualVisa");
      const actualInstapay = readActual("actualInstapay");
      const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
      const difference = roundMoney(actualCash - expectedCash);
      const visaDifference = roundMoney(actualVisa - expectedVisa);
      const instapayDifference = roundMoney(actualInstapay - expectedInstapay);
      const getDifferenceStatus = (value) => value === 0 ? "matched" : value > 0 ? "over" : "short";
      const allPaymentsMatched = difference === 0 && visaDifference === 0 && instapayDifference === 0;
      const closingData = {
        branchId,
        branchName,
        businessDate: storedBusinessDate,
        expectedCash: roundMoney(expectedCash),
        actualCash,
        difference,
        differenceStatus: getDifferenceStatus(difference),
        expectedVisa: roundMoney(expectedVisa),
        actualVisa,
        visaDifference,
        visaDifferenceStatus: getDifferenceStatus(visaDifference),
        expectedInstapay: roundMoney(expectedInstapay),
        actualInstapay,
        instapayDifference,
        instapayDifferenceStatus: getDifferenceStatus(instapayDifference),
        allPaymentsMatched,
        totalSales: roundMoney(totalSales),
        cashSales: roundMoney(salesPayments.cash),
        visaSales: roundMoney(salesPayments.visa),
        instapaySales: roundMoney(salesPayments.instapay),
        refunds: roundMoney(refunds.total),
        exchangeDifference: roundMoney(exchangeDifference),
        invoiceCancellationRefunds: roundMoney(cancellationRefunds.total),
        invoiceCancellationRefundCash: roundMoney(cancellationRefunds.cash),
        invoiceCancellationRefundVisa: roundMoney(cancellationRefunds.visa),
        invoiceCancellationRefundInstapay: roundMoney(cancellationRefunds.instapay),
        expenses: roundMoney(totalExpenses),
        loans: roundMoney(totalLoans),
        bonuses: roundMoney(totalBonuses),
        branchDailyTargets: roundMoney(totalBranchDailyTargets),
        invoices,
        exchangeCount,
        notes: validateText(data.notes, "closing notes", 2000),
        status: "closed",
        createdBy: caller.name || caller.displayName || request.auth?.token?.name || "Unknown",
        createdById: uid,
        createdAt: FieldValue.serverTimestamp(),
      };

      const closingRef = db.collection("dailyClosings").doc();
      const closingQuery = db.collection("dailyClosings")
        .where("branchId", "==", branchId)
        .where("businessDate", "==", storedBusinessDate);
      await commitDailyClosingWithLock({
        db,
        closingRef,
        closingQuery,
        lockRef: businessDayLockRef,
        branchId,
        businessDate: storedBusinessDate,
        shardRefs: initialMutationCounters.shardRefs,
        initialMutationVersions: initialMutationCounters.mutationVersions,
        closingData,
      });

      const closingDataForLog = { ...closingData };
      delete closingDataForLog.createdAt;
      return {
        success: true,
        branchId,
        branchName,
        targetId: closingRef.id,
        targetName: `Daily Closing ${validBusinessDate}`,
        before: null,
        after: closingDataForLog,
        logDetails: {
          branchId,
          branchName,
          businessDate: validBusinessDate,
          expectedCash: closingData.expectedCash,
          actualCash,
          expectedVisa: closingData.expectedVisa,
          actualVisa,
          expectedInstapay: closingData.expectedInstapay,
          actualInstapay,
          totalSales: closingData.totalSales,
          refunds: closingData.refunds,
          exchangeDifference: closingData.exchangeDifference,
          invoiceCancellationRefunds: closingData.invoiceCancellationRefunds,
          invoiceCancellationRefundCash: closingData.invoiceCancellationRefundCash,
          invoiceCancellationRefundVisa: closingData.invoiceCancellationRefundVisa,
          invoiceCancellationRefundInstapay: closingData.invoiceCancellationRefundInstapay,
          expenses: closingData.expenses,
          loans: closingData.loans,
          bonuses: closingData.bonuses,
          branchDailyTargets: closingData.branchDailyTargets,
          invoices: closingData.invoices,
          exchangeCount: closingData.exchangeCount,
        },
      };
    }
  )
);

exports.reopenDailyClosing = onCall(
  withLog(
    {
      action: "REOPEN_DAILY_CLOSING",
      module: "DailyClosing",
      severity: "warning",
    },
    async (request) => {
      const { uid: callerUid, caller } = await requireRoles(request, ["owner"]);
      const auth = { uid: callerUid, token: request.auth?.token || {} };

      const { branchId, businessDate } = request.data || {};
      validateConcreteBranchId(branchId);

      const validBusinessDate = validateBusinessDate(businessDate);
      const storedBusinessDate = toStoredBusinessDateKey(validBusinessDate);
      const db = admin.firestore();

      const closingQuery = db.collection("dailyClosings")
        .where("branchId", "==", branchId)
        .where("businessDate", "==", storedBusinessDate);
      const businessDayLockRef = getBusinessDayLockRef(db, branchId, validBusinessDate);
      const branchSnap = await db.collection("branches").doc(branchId).get();
      let closedDocs = [];

      await db.runTransaction(async (transaction) => {
        const [closingSnap, lockSnap] = await Promise.all([
          transaction.get(closingQuery),
          transaction.get(businessDayLockRef),
        ]);
        closedDocs = closingSnap.docs.filter((doc) => doc.data()?.status !== "reopened");
        if (closedDocs.length === 0) {
          throw new HttpsError(
            "failed-precondition",
            "There is no active daily closing to reopen"
          );
        }

        const lockData = lockSnap.exists ? lockSnap.data() || {} : {};
        const gateVersion = Number.isSafeInteger(Number(lockData.gateVersion))
          ? Number(lockData.gateVersion)
          : 0;
        const reopenedAt = FieldValue.serverTimestamp();
        for (const doc of closedDocs) {
          transaction.update(doc.ref, {
            status: "reopened",
            reopenedAt,
            reopenedBy: auth.uid,
            reopenedByName: caller.name || caller.displayName || "Owner",
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        transaction.set(businessDayLockRef, {
          branchId,
          businessDate: storedBusinessDate,
          status: "open",
          gateVersion: gateVersion + 1,
          reopenedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
      });

      const branchName = branchSnap.exists
        ? branchSnap.data().name || ""
        : "";

      return {
        success: true,
        branchId,
        branchName,
        targetId: closedDocs.map((doc) => doc.id).join(","),
        targetName: `Daily Closing ${validBusinessDate}`,
        before: {
          status: "closed",
          businessDate: validBusinessDate,
          closingCount: closedDocs.length,
        },
        after: {
          status: "reopened",
          businessDate: validBusinessDate,
          closingCount: closedDocs.length,
          reopenedBy: auth.uid,
          reopenedByName: caller.name || caller.displayName || "Owner",
        },
        logDetails: {
          businessDate: validBusinessDate,
          branchId,
          branchName,
          reopenedClosingCount: closedDocs.length,
        },
      };
    }
  )
);

exports.createBranch =
  branches.createBranch;

exports.updateBranch =
  branches.updateBranch;

exports.archiveBranch =
  branches.archiveBranch;

exports.restoreBranch =
  branches.restoreBranch;
const purchases = require("./purchases");

exports.createPurchase =
  purchases.createPurchase;

exports.updatePurchase =
  purchases.updatePurchase;

exports.undoPurchase =
  purchases.undoPurchase;

// Waste
const waste = require("./waste");

exports.createWaste =
  waste.createWaste;

exports.updateWaste =
  waste.updateWaste;

// Stock transfer approval workflow
const transfers = require("./transfers");

exports.getTransferBranches = transfers.getTransferBranches;
exports.createTransferRequest = transfers.createTransferRequest;
exports.approveTransferRequest = transfers.approveTransferRequest;
exports.rejectTransferRequest = transfers.rejectTransferRequest;
exports.executeOwnerTransfer = transfers.executeOwnerTransfer;

// Server-side checkout and invoice actions
const sales = require("./sales");
exports.createSale = sales.createSale;
exports.cancelInvoice = sales.cancelInvoice;
exports.partialRefund = sales.partialRefund;
exports.reverseSaleRefund = sales.reverseSaleRefund;
exports.exchangeInvoice = sales.exchangeInvoice;

// POS customer lookup. Return only the customer's display name and precomputed
// tier; spending totals, order counts, phone, notes and purchase history stay
// on the server and are never exposed by this callable.
const { normalizeEgyptianPhone, buildPhoneSearchCandidates } = require("./utils/phone");
const { buildPosCustomerSummary } = require("./utils/customerTier");

exports.lookupCustomerForSale = onCall(async (request) => {
  const { caller } = await requireRoles(request, ["owner", "supervisor", "branch_manager", "assistant_manager", "sales"]);
  const branchId = request.data?.branchId;
  assertBranchAccess(caller, branchId);
  const rawPhone = validateText(request.data?.phone, "customer phone", 40, true);
  const normalizedPhone = normalizeEgyptianPhone(rawPhone);
  if (!normalizedPhone) return { customer: null };

  const db = admin.firestore();
  const branchSnap = await db.collection("branches").doc(branchId).get();
  if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) {
    throw new HttpsError("failed-precondition", "Branch is unavailable");
  }

  const phoneCandidates = buildPhoneSearchCandidates(rawPhone);
  const candidateQueries = [
    db.collection("customers").where("phoneNormalized", "==", normalizedPhone).limit(5),
    db.collection("customers").where("phone", "in", phoneCandidates).limit(10),
  ];
  const snapshots = await Promise.all(candidateQueries.map((candidateQuery) => candidateQuery.get()));
  const matches = new Map();
  for (const snapshot of snapshots) {
    for (const document of snapshot.docs) matches.set(document.id, document);
  }

  if (matches.size > 1) {
    throw new HttpsError(
      "failed-precondition",
      "Multiple customer records use this phone number. Resolve duplicate customer records before continuing."
    );
  }

  const customerDoc = matches.values().next().value;
  if (!customerDoc) return { customer: null };
  const customer = customerDoc.data() || {};
  return {
    customer: buildPosCustomerSummary(customer),
  };
});

exports.createClientAuditLog = audit.createClientAuditLog;
