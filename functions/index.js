const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const {
  isValidResetPassword,
  generateTemporaryPassword,
} = require("./utils/passwordReset");
const { FieldValue, FieldPath, Filter, Timestamp } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { logAction } = require("./utils/log");
const { normalizeUserEmail, isValidUserEmail, isInternalApsEmail } = require("./utils/userEmail");
const {
  requireActiveCaller,
  requireRoles,
  assertBranchAccess,
  assertPasswordChangeAllowed,
  assertPasswordResetSessionFresh,
  assertRecentAuthentication,
  validatePositiveAmount,
  validateText,
} = require("./utils/authorization");
const { calculateClosingBalances, filterSalesCancelledOnDate, partitionRefundRowsForClosing } = require("./utils/dailyClosing");
const branches = require("./branches");
const audit = require("./audit");
const { getBusinessDateKey, getRecordBusinessDate: resolveRecordBusinessDate } = require("./utils/businessDate");
const { cancelRecordOnOpenBusinessDay, updateRecordOnOpenBusinessDay, createRecordOnOpenBusinessDay, isCancelledFinancialRecord } = require("./utils/expenseRecordMutations");
const { getBusinessDayLockRef, normalizeBusinessDateKey, readBusinessDayMutationVersions } = require("./utils/businessDateGuard");
const { commitDailyClosingWithLock } = require("./utils/dailyClosingLock");
const {
  VALID_TREASURY_ACCOUNTS,
  VALID_TREASURY_EXPENSE_CATEGORIES,
  canonicalTreasuryDate,
  buildDailyClosingMovement,
  buildDailyClosingReversal,
  buildExpenseDeltas,
  buildTransferDeltas,
  reverseMovementDeltas,
  treasuryMonthKey,
  mergeTreasuryMonthlySummary,
  roundMoney: roundTreasuryMoney,
} = require("./utils/treasury");
const { buildBranchBusinessDayQueries } = require("./utils/dailyClosingQueries");
const {
  MISMATCH_TYPE: DAILY_CLOSING_MISMATCH_TYPE,
  isDailyClosingMismatch,
  isActiveOwnerProfile,
  buildDailyClosingMismatchNotification,
} = require("./utils/dailyClosingNotifications");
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

  // Validate that the supplied calendar date exists before accepting it.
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
      const { uid: actorUid, caller } = await requireActiveCaller(request);
      const targetUid = request.data?.uid;
      if (caller.role !== "owner" && targetUid !== actorUid) {
        throw new HttpsError(
          "permission-denied",
          "You can only change your own email address"
        );
      }
      if (targetUid === actorUid) {
        // Self-service requests must follow a fresh password reauthentication.
        // Owner requests for another account retain the existing admin flow.
        assertRecentAuthentication(request, 300);
      }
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

      const targetBranchIds = Array.isArray(target.branchIds) ? target.branchIds : [];
      const auditBranchId = targetBranchIds.find((id) => typeof id === "string" && id.trim())?.trim()
        || (typeof target.branchId === "string" ? target.branchId.trim() : "");

      return {
        success: true,
        branchId: auditBranchId,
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
      // Date fields reflect each collection's actual write schema. Keeping
      // fallback fields collection-specific avoids empty legacy queries while
      // preserving the current business-date resolution rules.
      const dailyClosingLegacyDateFields = {
        sales: ["saleDate", "createdAt"],
        returns: ["refundDate", "createdAt"],
        expenses: ["createdAt"],
        loans: ["createdAt"],
        bonuses: ["createdAt"],
        branchDailyTargets: ["createdAt"],
      };
      const loadBranchRows = async (collectionName) => {
        // Firestore implicitly applies existence/order constraints to inequality
        // fields. Query each legacy date field independently so a document that
        // lacks another fallback field is not silently excluded by a cross-field OR.
        const legacyDateFields = dailyClosingLegacyDateFields[collectionName] || ["createdAt"];
        const queries = buildBranchBusinessDayQueries({
          collectionRef: db.collection(collectionName),
          branchId,
          businessDate: validBusinessDate,
          legacyDateFields,
          Filter,
          Timestamp,
        });
        const snapshots = await Promise.all(queries.map((query) => query.get()));
        const uniqueDocs = new Map();
        for (const snapshot of snapshots) {
          for (const doc of snapshot.docs) {
            if (!uniqueDocs.has(doc.id)) uniqueDocs.set(doc.id, doc);
          }
        }
        const candidates = [...uniqueDocs.values()].map((doc) => ({ id: doc.id, ...doc.data() }));
        const selectedRows = candidates.filter((record) => {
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
        return selectedRows;
      };

      const [rawSalesRows, refundRows, expenseRows, loanRows, bonusRows, branchDailyTargetRows] = await Promise.all([
        loadBranchRows("sales"),
        loadBranchRows("returns"),
        loadBranchRows("expenses"),
        loadBranchRows("loans"),
        loadBranchRows("bonuses"),
        loadBranchRows("branchDailyTargets"),
      ]);
      // Invoice cancellation is a non-financial correction. Remove the
      // cancelled invoice from its original business day; do not create or
      // infer any outgoing payment/refund on the cancellation timestamp.
      const salesRows = filterSalesCancelledOnDate(
        rawSalesRows,
        rawSalesRows,
        validBusinessDate,
        getRecordBusinessDate
      );
      const { merchandiseRefunds } = partitionRefundRowsForClosing(refundRows);
      const closingTotals = calculateClosingBalances({
        sales: salesRows,
        refunds: merchandiseRefunds,
        expenses: expenseRows,
        loans: loanRows,
        bonuses: bonusRows,
        branchDailyTargets: branchDailyTargetRows,
      });
      const { salesPayments, refunds, exchangeDifference, totalSales, invoices, exchangeCount, totalExpenses, totalLoans, totalBonuses, totalBranchDailyTargets, expectedCash, expectedVisa, expectedInstapay } = closingTotals;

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
      const notificationWrites = [];
      if (isDailyClosingMismatch(closingData)) {
        // Query owner profiles only for a non-matching close. Notification
        // documents are committed in the same transaction as the closing,
        // so a rejected/retried close cannot leave a premature alert.
        const ownersSnapshot = await db.collection("users").where("role", "==", "owner").get();
        const activeOwnerIds = ownersSnapshot.docs
          .filter((ownerDoc) => isActiveOwnerProfile(ownerDoc.data() || {}))
          .map((ownerDoc) => ownerDoc.id);

        activeOwnerIds.forEach((ownerUid) => {
          const notificationRef = db.collection("notifications").doc(
            `daily_closing_mismatch_${closingRef.id}_${ownerUid}`
          );
          notificationWrites.push({
            ref: notificationRef,
            data: buildDailyClosingMismatchNotification({
              userId: ownerUid,
              closingId: closingRef.id,
              closingData,
              createdAt: FieldValue.serverTimestamp(),
            }),
          });
        });
      }

      const treasuryMovementRef = db.collection("branchTreasuryMovements").doc(`daily_closing_${closingRef.id}`);
      const treasuryMovementData = buildDailyClosingMovement({
        closingId: closingRef.id,
        closingData,
      });
      const treasurySummaryRef = getTreasuryMonthlySummaryRef(db, branchId, treasuryMovementData.businessDate);
      const treasurySummaryData = {
        branchId,
        branchName,
        businessMonth: treasuryMonthKey(treasuryMovementData.businessDate),
        updatedAt: FieldValue.serverTimestamp(),
      };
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
        treasuryMovementRef,
        treasuryMovementData,
        treasurySummaryRef,
        treasurySummaryData,
        notificationWrites,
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

        // Read the source ledger rows and deterministic reversal IDs before any
        // writes. Reopening a day must atomically reverse its original treasury
        // contribution so the balance never includes an open day.
        const treasuryRows = await Promise.all(closedDocs.map(async (closingDoc) => {
          const originalMovementRef = db.collection("branchTreasuryMovements").doc(`daily_closing_${closingDoc.id}`);
          const reversalMovementRef = db.collection("branchTreasuryMovements").doc(`daily_closing_reversal_${closingDoc.id}`);
          const notificationQuery = isDailyClosingMismatch(closingDoc.data() || {})
            ? db.collection("notifications").where("closingId", "==", closingDoc.id)
            : null;
          const [originalSnapshot, reversalSnapshot, notificationSnapshot] = await Promise.all([
            transaction.get(originalMovementRef),
            transaction.get(reversalMovementRef),
            notificationQuery ? transaction.get(notificationQuery) : Promise.resolve(null),
          ]);
          return {
            closingDoc,
            originalMovementRef,
            reversalMovementRef,
            originalSnapshot,
            reversalSnapshot,
            notificationSnapshot,
          };
        }));

        const reversalPlans = [];
        const summaryGroups = new Map();
        for (const row of treasuryRows) {
          // Older daily closings may not have been migrated yet. In that case
          // the backfill will ignore the reopened closing and no balance entry
          // should be invented for it.
          if (!row.originalSnapshot.exists || row.reversalSnapshot.exists) continue;
          const originalMovement = { id: row.originalMovementRef.id, ...row.originalSnapshot.data() };
          const reversalData = buildDailyClosingReversal({
            originalMovement,
            closingId: row.closingDoc.id,
            actor: { ...caller, uid: callerUid },
            serverTimestamp: FieldValue.serverTimestamp(),
          });
          const summaryRef = getTreasuryMonthlySummaryRef(db, reversalData.branchId, reversalData.businessDate);
          const group = summaryGroups.get(summaryRef.id) || {
            summaryRef,
            metadata: {
              branchId: reversalData.branchId,
              branchName: reversalData.branchName,
              businessMonth: treasuryMonthKey(reversalData.businessDate),
            },
            deltas: { cashDelta: 0, visaDelta: 0, instapayDelta: 0 },
          };
          group.deltas.cashDelta += reversalData.cashDelta;
          group.deltas.visaDelta += reversalData.visaDelta;
          group.deltas.instapayDelta += reversalData.instapayDelta;
          summaryGroups.set(summaryRef.id, group);
          reversalPlans.push({ row, reversalData });
        }
        const summaryGroupRows = [...summaryGroups.values()];
        const summarySnapshots = await Promise.all(summaryGroupRows.map((group) => transaction.get(group.summaryRef)));

        const lockData = lockSnap.exists ? lockSnap.data() || {} : {};
        const gateVersion = Number.isSafeInteger(Number(lockData.gateVersion))
          ? Number(lockData.gateVersion)
          : 0;
        const reopenedAt = FieldValue.serverTimestamp();
        // A mismatch alert belongs to the currently active close only. Once
        // the owner reopens that day, hide the old attempt's alert; a corrected
        // replacement close will create a fresh alert only if it still differs.
        for (const row of treasuryRows) {
          for (const notificationDoc of row.notificationSnapshot?.docs || []) {
            const notification = notificationDoc.data() || {};
            if (
              notification.type === DAILY_CLOSING_MISMATCH_TYPE &&
              notification.status !== "superseded"
            ) {
              transaction.update(notificationDoc.ref, {
                status: "superseded",
                supersededAt: reopenedAt,
              });
            }
          }
        }
        for (const doc of closedDocs) {
          transaction.update(doc.ref, {
            status: "reopened",
            reopenedAt,
            reopenedBy: auth.uid,
            reopenedByName: caller.name || caller.displayName || "Owner",
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        for (const plan of reversalPlans) {
          transaction.create(plan.row.reversalMovementRef, plan.reversalData);
        }
        summaryGroupRows.forEach((group, index) => {
          applyTreasuryMonthlySummaryDelta(
            transaction,
            group.summaryRef,
            summarySnapshots[index],
            group.metadata,
            group.deltas
          );
        });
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

// -----------------------------------------------------------------------------
// Branch Treasury: owner-only monthly branch balances and append-only movements.
// Daily closing movements are written inside the daily-closing transaction above.
// -----------------------------------------------------------------------------

const getTreasuryBranch = async (db, branchId) => {
  validateConcreteBranchId(branchId);
  const branchSnap = await db.collection("branches").doc(branchId).get();
  if (!branchSnap.exists || branchSnap.data()?.archived === true || branchSnap.data()?.isArchived === true ||
      ["disabled", "inactive", "archived"].includes(String(branchSnap.data()?.status || "").toLowerCase())) {
    throw new HttpsError("failed-precondition", "Branch is unavailable");
  }
  return { id: branchId, name: String(branchSnap.data()?.name || "") };
};

const getTreasuryMonthlySummaryRef = (db, branchId, businessDate) => {
  const businessMonth = treasuryMonthKey(businessDate);
  return db.collection("branchTreasuryMonthlySummaries").doc(`${branchId}__${businessMonth}`);
};

const applyTreasuryMonthlySummaryDelta = (transaction, summaryRef, summarySnapshot, metadata, deltas) => {
  const merged = mergeTreasuryMonthlySummary(
    summarySnapshot?.exists ? summarySnapshot.data() || {} : {},
    metadata,
    deltas
  );
  transaction.set(summaryRef, { ...merged, updatedAt: FieldValue.serverTimestamp() });
};

const getTreasuryActor = (caller, uid) => ({
  createdBy: caller.name || caller.displayName || caller.email || "Owner",
  createdById: uid,
});

exports.createBranchTreasuryExpense = onCall(
  withLog({ action: "CREATE_BRANCH_TREASURY_EXPENSE", module: "BranchTreasury", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner"]);
      const data = request.data || {};
      const db = admin.firestore();
      const branch = await getTreasuryBranch(db, data.branchId);
      const account = String(data.account || "").trim().toLowerCase();
      if (!VALID_TREASURY_ACCOUNTS.has(account)) throw new HttpsError("invalid-argument", "Invalid treasury account");
      const category = String(data.category || "").trim().toLowerCase();
      if (!VALID_TREASURY_EXPENSE_CATEGORIES.has(category)) throw new HttpsError("invalid-argument", "Invalid expense category");
      const amount = validatePositiveAmount(data.amount, "expense amount");
      const description = validateText(data.description, "expense description", 200, true);
      const notes = validateText(data.notes, "expense notes", 1000);
      const businessDate = validateBusinessDate(data.businessDate);
      const canonicalDate = canonicalTreasuryDate(businessDate);
      const requestId = validateText(data.requestId, "request ID", 80, true);
      if (!/^[A-Za-z0-9_-]{12,80}$/.test(requestId)) throw new HttpsError("invalid-argument", "Invalid request ID");
      const movementRef = db.collection("branchTreasuryMovements").doc(`expense_${uid}_${requestId}`);
      const deltas = buildExpenseDeltas(account, amount);
      const actor = getTreasuryActor(caller, uid);
      const movement = {
        ...deltas,
        sourceType: "manual_expense",
        sourceId: movementRef.id,
        movementType: "expense",
        branchId: branch.id,
        branchName: branch.name,
        businessDate: canonicalDate,
        sourceBusinessDate: businessDate,
        account,
        amount: roundTreasuryMoney(amount),
        category,
        description,
        notes,
        requestId,
        ...actor,
        createdAt: FieldValue.serverTimestamp(),
      };
      const summaryRef = getTreasuryMonthlySummaryRef(db, branch.id, canonicalDate);
      await db.runTransaction(async (transaction) => {
        const existingSnapshot = await transaction.get(movementRef);
        if (existingSnapshot.exists) {
          const existing = existingSnapshot.data() || {};
          const sameRequest = existing.createdById === uid && existing.branchId === branch.id &&
            existing.amount === roundTreasuryMoney(amount) && existing.account === account &&
            existing.category === category && existing.businessDate === canonicalDate &&
            existing.description === description && existing.notes === notes;
          if (!sameRequest) throw new HttpsError("already-exists", "Request ID was already used for another movement");
          return;
        }
        const summarySnapshot = await transaction.get(summaryRef);
        transaction.create(movementRef, movement);
        applyTreasuryMonthlySummaryDelta(transaction, summaryRef, summarySnapshot, {
          branchId: branch.id,
          branchName: branch.name,
          businessMonth: treasuryMonthKey(canonicalDate),
        }, deltas);
      });
      return {
        success: true,
        branchId: branch.id,
        targetId: movementRef.id,
        targetName: description,
        after: { amount, account, category, businessDate: canonicalDate, ...deltas },
        logDetails: { amount, account, category, businessDate: canonicalDate, description },
      };
    }
  )
);

exports.createBranchTreasuryTransfer = onCall(
  withLog({ action: "CREATE_BRANCH_TREASURY_TRANSFER", module: "BranchTreasury", severity: "info" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner"]);
      const data = request.data || {};
      const db = admin.firestore();
      const branch = await getTreasuryBranch(db, data.branchId);
      const fromAccount = String(data.fromAccount || "").trim().toLowerCase();
      const toAccount = String(data.toAccount || "").trim().toLowerCase();
      if (!VALID_TREASURY_ACCOUNTS.has(fromAccount) || !VALID_TREASURY_ACCOUNTS.has(toAccount)) {
        throw new HttpsError("invalid-argument", "Invalid treasury account");
      }
      if (fromAccount === toAccount) throw new HttpsError("invalid-argument", "Choose two different accounts");
      const amount = validatePositiveAmount(data.amount, "transfer amount");
      const businessDate = validateBusinessDate(data.businessDate);
      const canonicalDate = canonicalTreasuryDate(businessDate);
      const description = validateText(data.description, "transfer description", 200);
      const requestId = validateText(data.requestId, "request ID", 80, true);
      if (!/^[A-Za-z0-9_-]{12,80}$/.test(requestId)) throw new HttpsError("invalid-argument", "Invalid request ID");
      const movementRef = db.collection("branchTreasuryMovements").doc(`transfer_${uid}_${requestId}`);
      const deltas = buildTransferDeltas(fromAccount, toAccount, amount);
      const movement = {
        ...deltas,
        sourceType: "manual_transfer",
        sourceId: movementRef.id,
        movementType: "transfer",
        branchId: branch.id,
        branchName: branch.name,
        businessDate: canonicalDate,
        sourceBusinessDate: businessDate,
        fromAccount,
        toAccount,
        amount: roundTreasuryMoney(amount),
        description,
        notes: validateText(data.notes, "transfer notes", 1000),
        requestId,
        ...getTreasuryActor(caller, uid),
        createdAt: FieldValue.serverTimestamp(),
      };
      const summaryRef = getTreasuryMonthlySummaryRef(db, branch.id, canonicalDate);
      await db.runTransaction(async (transaction) => {
        const existingSnapshot = await transaction.get(movementRef);
        if (existingSnapshot.exists) {
          const existing = existingSnapshot.data() || {};
          const sameRequest = existing.createdById === uid && existing.branchId === branch.id &&
            existing.amount === roundTreasuryMoney(amount) && existing.fromAccount === fromAccount &&
            existing.toAccount === toAccount && existing.businessDate === canonicalDate &&
            existing.description === description && existing.notes === movement.notes;
          if (!sameRequest) throw new HttpsError("already-exists", "Request ID was already used for another movement");
          return;
        }
        const summarySnapshot = await transaction.get(summaryRef);
        transaction.create(movementRef, movement);
        applyTreasuryMonthlySummaryDelta(transaction, summaryRef, summarySnapshot, {
          branchId: branch.id,
          branchName: branch.name,
          businessMonth: treasuryMonthKey(canonicalDate),
        }, deltas);
      });
      return {
        success: true,
        branchId: branch.id,
        targetId: movementRef.id,
        targetName: description,
        after: { amount, fromAccount, toAccount, businessDate: canonicalDate, ...deltas },
        logDetails: { amount, fromAccount, toAccount, businessDate: canonicalDate, description },
      };
    }
  )
);

exports.reverseBranchTreasuryMovement = onCall(
  withLog({ action: "REVERSE_BRANCH_TREASURY_MOVEMENT", module: "BranchTreasury", severity: "warning" },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner"]);
      const movementId = String(request.data?.movementId || "").trim();
      if (!movementId || movementId.includes("/")) throw new HttpsError("invalid-argument", "Movement ID is required");
      const db = admin.firestore();
      const originalRef = db.collection("branchTreasuryMovements").doc(movementId);
      const reversalRef = db.collection("branchTreasuryMovements").doc(`reversal_${movementId}`);
      await db.runTransaction(async (transaction) => {
        const [originalSnap, reversalSnap] = await Promise.all([
          transaction.get(originalRef),
          transaction.get(reversalRef),
        ]);
        if (!originalSnap.exists) throw new HttpsError("not-found", "Treasury movement not found");
        if (reversalSnap.exists) throw new HttpsError("already-exists", "This movement has already been reversed");
        const original = originalSnap.data() || {};
        if (!["expense", "transfer"].includes(original.movementType)) {
          throw new HttpsError("failed-precondition", "This movement cannot be reversed from this screen");
        }
        const deltas = reverseMovementDeltas(original);
        const reversalDate = validateBusinessDate(request.data?.businessDate || getBusinessDateKey(new Date()));
        const reversalData = {
          ...deltas,
          sourceType: "manual_reversal",
          sourceId: movementId,
          originalMovementId: movementId,
          reversedMovementType: original.movementType,
          movementType: "reversal",
          branchId: original.branchId,
          branchName: original.branchName || "",
          businessDate: canonicalTreasuryDate(reversalDate),
          sourceBusinessDate: reversalDate,
          amount: roundTreasuryMoney(original.amount),
          description: `Reversal: ${String(original.description || "Treasury movement").slice(0, 160)}`,
          notes: validateText(request.data?.reason, "reversal reason", 1000),
          ...getTreasuryActor(caller, uid),
          createdAt: FieldValue.serverTimestamp(),
        };
        const summaryRef = getTreasuryMonthlySummaryRef(db, reversalData.branchId, reversalData.businessDate);
        const summarySnapshot = await transaction.get(summaryRef);
        transaction.create(reversalRef, reversalData);
        applyTreasuryMonthlySummaryDelta(transaction, summaryRef, summarySnapshot, {
          branchId: reversalData.branchId,
          branchName: reversalData.branchName,
          businessMonth: treasuryMonthKey(reversalData.businessDate),
        }, deltas);
      });
      const originalData = await originalRef.get();
      return {
        success: true,
        branchId: originalData.data()?.branchId || "",
        targetId: reversalRef.id,
        targetName: "Treasury movement reversal",
        logDetails: { originalMovementId: movementId },
      };
    }
  )
);

exports.backfillBranchTreasuryDailyClosings = onCall(
  { timeoutSeconds: 540, memory: "1GiB" },
  withLog({ action: "BACKFILL_BRANCH_TREASURY_CLOSINGS", module: "BranchTreasury", severity: "info" },
    async (request) => {
      await requireRoles(request, ["owner"]);
      const db = admin.firestore();
      const pageSize = 150;
      let cursor = null;
      let scanned = 0;
      let migrated = 0;
      let skipped = 0;

      // Each page is processed transactionally. Source closings and deterministic
      // ledger IDs are re-read, and monthly balance summaries are updated in the
      // same transaction, so retries/reopens cannot duplicate a balance credit.
      while (true) {
        let pageQuery = db.collection("dailyClosings")
          .where("status", "==", "closed")
          .orderBy(FieldPath.documentId())
          .limit(pageSize);
        if (cursor) pageQuery = pageQuery.startAfter(cursor);
        const page = await pageQuery.get();
        if (page.empty) break;

        const pageResult = await db.runTransaction(async (transaction) => {
          const sourceSnapshots = await Promise.all(page.docs.map((doc) => transaction.get(doc.ref)));
          const movementRefs = page.docs.map((doc) =>
            db.collection("branchTreasuryMovements").doc(`daily_closing_${doc.id}`)
          );
          const movementSnapshots = await Promise.all(movementRefs.map((ref) => transaction.get(ref)));
          const pendingMovements = [];
          const summaryGroups = new Map();
          let skippedCount = 0;

          for (let index = 0; index < page.docs.length; index += 1) {
            const sourceSnapshot = sourceSnapshots[index];
            const movementSnapshot = movementSnapshots[index];
            if (!sourceSnapshot.exists || sourceSnapshot.data()?.status !== "closed" || movementSnapshot.exists) {
              skippedCount += 1;
              continue;
            }
            const closingData = sourceSnapshot.data() || {};
            if (!closingData.branchId || !closingData.businessDate) {
              skippedCount += 1;
              continue;
            }
            let movementData;
            try {
              movementData = buildDailyClosingMovement({
                closingId: sourceSnapshot.id,
                closingData,
              });
            } catch {
              skippedCount += 1;
              continue;
            }
            movementData.createdAt = closingData.createdAt || FieldValue.serverTimestamp();
            movementData.migratedAt = FieldValue.serverTimestamp();
            pendingMovements.push({ ref: movementRefs[index], data: movementData });

            const summaryRef = getTreasuryMonthlySummaryRef(db, movementData.branchId, movementData.businessDate);
            const group = summaryGroups.get(summaryRef.id) || {
              summaryRef,
              metadata: {
                branchId: movementData.branchId,
                branchName: movementData.branchName,
                businessMonth: treasuryMonthKey(movementData.businessDate),
              },
              deltas: { cashDelta: 0, visaDelta: 0, instapayDelta: 0 },
            };
            group.deltas.cashDelta += movementData.cashDelta;
            group.deltas.visaDelta += movementData.visaDelta;
            group.deltas.instapayDelta += movementData.instapayDelta;
            summaryGroups.set(summaryRef.id, group);
          }

          const summaryGroupRows = [...summaryGroups.values()];
          const summarySnapshots = await Promise.all(summaryGroupRows.map((group) => transaction.get(group.summaryRef)));

          for (const movement of pendingMovements) transaction.create(movement.ref, movement.data);
          summaryGroupRows.forEach((group, index) => {
            applyTreasuryMonthlySummaryDelta(
              transaction,
              group.summaryRef,
              summarySnapshots[index],
              group.metadata,
              group.deltas
            );
          });
          return { createdCount: pendingMovements.length, skippedCount };
        });

        scanned += page.size;
        migrated += pageResult.createdCount;
        skipped += pageResult.skippedCount;
        cursor = page.docs[page.docs.length - 1];
        if (page.size < pageSize) break;
      }

      return {
        success: true,
        migrated,
        skipped,
        scanned,
        targetName: "Historical daily closing treasury movements",
        logDetails: { migrated, skipped, scanned },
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
