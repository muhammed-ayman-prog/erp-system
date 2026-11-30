const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { requireRoles, assertBranchAccess, validatePositiveAmount, validateText } = require("./utils/authorization");
const { calculateClosingBalances, sumRefundPayments, filterSalesCancelledOnDate, partitionRefundRowsForClosing, isInvoiceCancellationRecord } = require("./utils/dailyClosing");
const branches = require("./branches");
const audit = require("./audit");
const { getBusinessDateKey, getRecordBusinessDate: resolveRecordBusinessDate } = require("./utils/businessDate");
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

const getAuthorizedExpenseRecord = async (request, collectionName, id) => {
  const { caller } = await requireRoles(request, ["owner", "supervisor"]);

  if (typeof id !== "string" || !id.trim()) {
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

  return { recordRef, recordSnap, record, branchId, branchSnap };
};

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

// A missing status is treated as closed for compatibility with existing
// dailyClosings documents. Only an explicit "reopened" status unlocks a day.
const assertBusinessDateIsOpen = async (branchId, businessDate) => {
  if (!branchId || !businessDate) {
    throw new HttpsError(
      "invalid-argument",
      "Branch and business date are required"
    );
  }

  const snapshot = await admin
    .firestore()
    .collection("dailyClosings")
    .where("branchId", "==", branchId)
    .where("businessDate", "==", toStoredBusinessDateKey(businessDate))
    .get();

  const hasActiveClosing = snapshot.docs.some(
    (doc) => doc.data()?.status !== "reopened"
  );

  if (hasActiveClosing) {
    throw new HttpsError(
      "failed-precondition",
      "This business day is closed. An owner must reopen it before changing its transactions."
    );
  }
};

const assertRecordBusinessDateIsOpen = async (branchId, record, nextBusinessDate) => {
  const originalBusinessDate = getRecordBusinessDate(record);

  // The original day must be open even when the user tries to move the
  // transaction to another date.
  await assertBusinessDateIsOpen(branchId, originalBusinessDate);

  if (nextBusinessDate && nextBusinessDate !== originalBusinessDate) {
    await assertBusinessDateIsOpen(branchId, nextBusinessDate);
  }

  return originalBusinessDate;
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
      await assertBusinessDateIsOpen(branchId, validBusinessDate);

      const expenseRef =
        await admin
          .firestore()
          .collection("expenses")
          .add({
            amount: safeAmount,
note: safeNote,
category: safeCategory,
branchId,
businessDate: validBusinessDate,
userId: uid,
createdAt:
  FieldValue.serverTimestamp(),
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
      const safeAmount = validatePositiveAmount(amount, "expense amount");
      const safeCategory = validateText(category, "expense category", 100, true);
      const safeNote = validateText(note, "expense note", 1000);
      const updateData = { amount: safeAmount, note: safeNote, category: safeCategory };

if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}
const originalBusinessDate = await assertRecordBusinessDateIsOpen(
  before.branchId,
  before,
  updateData.businessDate || undefined
);
const updatedBusinessDate =
  updateData.businessDate || before.businessDate || originalBusinessDate;
      await expenseRef.update(updateData);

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
exports.deleteExpense = onCall(
  withLog(
    {
      action: "DELETE_EXPENSE",
      module: "Expenses",
      severity: "danger",
    },
    async (request) => {

      await requireRoles(request, ["owner"]);
      const id = request.data?.id;
      if (typeof id !== "string" || !id.trim() || id.includes("/")) throw new HttpsError("invalid-argument", "Invalid expense ID");

      const expenseRef = admin
        .firestore()
        .collection("expenses")
        .doc(id);

      const snap =
        await expenseRef.get();

      if (!snap.exists) {
        throw new HttpsError(
          "not-found",
          "Expense not found"
        );
      }

      const before =
        snap.data();

      await assertRecordBusinessDateIsOpen(
        before.branchId,
        before
      );

      const branchSnap =
        await admin
          .firestore()
          .collection("branches")
          .doc(before.branchId)
          .get();

      await expenseRef.delete();

      return {
        success: true,

        branchId:
          before.branchId,

        branchName:
          branchSnap.exists
            ? branchSnap.data().name
            : "",

        targetId: id,

        targetName:
          before.category,

        before,

        after: null,

        logDetails: {
          amount:
            before.amount,
          category:
            before.category,
          note:
            before.note,
        },
      };
    }
  )
);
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
      await assertBusinessDateIsOpen(branchId, validBusinessDate);

      const loanRef =
        await admin
          .firestore()
          .collection("loans")
          .add({
  employeeId: employee.id,
  employeeName: employee.name,
  amount: safeAmount,
  note: safeNote,
  branchId,
  businessDate: validBusinessDate,
  createdAt:
    FieldValue.serverTimestamp(),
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
      const validatedEmployee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const safeAmount = validatePositiveAmount(amount, "loan amount");
      const safeNote = validateText(note, "loan note", 1000);
      const updateData = { employeeId: validatedEmployee.id, employeeName: validatedEmployee.name, amount: safeAmount, note: safeNote };

if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}

const originalBusinessDate = await assertRecordBusinessDateIsOpen(
  before.branchId,
  before,
  updateData.businessDate || undefined
);
const updatedBusinessDate =
  updateData.businessDate || before.businessDate || originalBusinessDate;
await ref.update(updateData);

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
      await assertBusinessDateIsOpen(branchId, validBusinessDate);

      const bonusRef = await admin
        .firestore()
        .collection("bonuses")
        .add({
          employeeId: employee.id,
          employeeName: employee.name,
          amount: safeAmount,
          note: safeNote,
          branchId,
          businessDate: validBusinessDate,
          createdAt:
            FieldValue.serverTimestamp(),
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
      if (before.recordType === "branch_daily_target") {
        throw new HttpsError("failed-precondition", "Use the branch daily target update operation for this record");
      }
      const validatedEmployee = getEmployeeForBranchRecord(branchSnap, employeeId);
      const safeAmount = validatePositiveAmount(amount, "bonus amount");
      const safeNote = validateText(note, "bonus note", 1000);
      const updateData = { employeeId: validatedEmployee.id, employeeName: validatedEmployee.name, amount: safeAmount, note: safeNote };

      if (businessDate !== undefined) {
  updateData.businessDate =
    validateBusinessDate(businessDate);
}

      const originalBusinessDate = await assertRecordBusinessDateIsOpen(
        before.branchId,
        before,
        updateData.businessDate || undefined
      );
      const updatedBusinessDate =
        updateData.businessDate ||
        before.businessDate ||
        originalBusinessDate;

      await ref.update(updateData);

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

      const safeAmount = validatePositiveAmount(amount, "branch daily target amount");
      const safeNote = validateText(note, "branch daily target note", 1000);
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

      await assertBusinessDateIsOpen(branchId, validBusinessDate);

      const branchName = String(branchSnap.data()?.name || "");
      const targetRef = await db.collection("branchDailyTargets").add({
        recordType: "branch_daily_target",
        amount: safeAmount,
        note: safeNote,
        branchId,
        branchName,
        businessDate: validBusinessDate,
        createdById: uid,
        createdBy: caller.name || caller.displayName || request.auth?.token?.name || "Unknown",
        createdAt: FieldValue.serverTimestamp(),
      });

      return {
        success: true,
        branchId,
        branchName,
        targetId: targetRef.id,
        targetName: "Branch Daily Target",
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

      if (before.recordType !== "branch_daily_target") {
        throw new HttpsError("failed-precondition", "This record is not a branch daily target");
      }

      const safeAmount = validatePositiveAmount(amount, "branch daily target amount");
      const safeNote = validateText(note, "branch daily target note", 1000);
      const updatedBusinessDate = businessDate === undefined
        ? getRecordBusinessDate(before)
        : validateBusinessDate(businessDate);

      await assertRecordBusinessDateIsOpen(branchId, before, updatedBusinessDate);
      await recordRef.update({
        amount: safeAmount,
        note: safeNote,
        businessDate: updatedBusinessDate,
      });

      const branchName = String(branchSnap.data()?.name || before.branchName || "");
      return {
        success: true,
        branchId,
        branchName,
        targetId: id,
        targetName: "Branch Daily Target",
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
      const { salesPayments, refunds, cancellationRefunds, totalSales, totalExpenses, totalLoans, totalBonuses, totalBranchDailyTargets, expectedCash, expectedVisa, expectedInstapay } = closingTotals;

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
        invoiceCancellationRefunds: roundMoney(cancellationRefunds.total),
        invoiceCancellationRefundCash: roundMoney(cancellationRefunds.cash),
        invoiceCancellationRefundVisa: roundMoney(cancellationRefunds.visa),
        invoiceCancellationRefundInstapay: roundMoney(cancellationRefunds.instapay),
        expenses: roundMoney(totalExpenses),
        loans: roundMoney(totalLoans),
        bonuses: roundMoney(totalBonuses),
        branchDailyTargets: roundMoney(totalBranchDailyTargets),
        invoices: salesRows.length,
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
      await db.runTransaction(async (transaction) => {
        const existingSnapshot = await transaction.get(closingQuery);
        if (existingSnapshot.docs.some((doc) => doc.data()?.status !== "reopened")) {
          throw new HttpsError("already-exists", "This business day is already closed");
        }
        transaction.create(closingRef, closingData);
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
          invoiceCancellationRefunds: closingData.invoiceCancellationRefunds,
          invoiceCancellationRefundCash: closingData.invoiceCancellationRefundCash,
          invoiceCancellationRefundVisa: closingData.invoiceCancellationRefundVisa,
          invoiceCancellationRefundInstapay: closingData.invoiceCancellationRefundInstapay,
          expenses: closingData.expenses,
          loans: closingData.loans,
          bonuses: closingData.bonuses,
          branchDailyTargets: closingData.branchDailyTargets,
          invoices: salesRows.length,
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

      const closingSnap = await db
        .collection("dailyClosings")
        .where("branchId", "==", branchId)
        .where("businessDate", "==", storedBusinessDate)
        .get();

      const closedDocs = closingSnap.docs.filter(
        (doc) => doc.data()?.status !== "reopened"
      );

      if (closedDocs.length === 0) {
        throw new HttpsError(
          "failed-precondition",
          "There is no active daily closing to reopen"
        );
      }

      const batch = db.batch();
      const reopenedAt = FieldValue.serverTimestamp();

      closedDocs.forEach((doc) => {
        batch.update(doc.ref, {
          status: "reopened",
          reopenedAt,
          reopenedBy: auth.uid,
          reopenedByName: caller.name || caller.displayName || "Owner",
          updatedAt: FieldValue.serverTimestamp(),
        });
      });

      await batch.commit();

      const branchSnap = await db
        .collection("branches")
        .doc(branchId)
        .get();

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

// POS customer lookup. Only the minimum fields required by the checkout UI
// are returned; customer phone, notes, tags and purchase history are never
// exposed by this callable.
const { normalizeEgyptianPhone, buildPhoneSearchCandidates } = require("./utils/phone");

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
    customer: {
      name: typeof customer.name === "string" ? customer.name.slice(0, 150) : "",
      totalSpent: Number.isFinite(Number(customer.totalSpent)) ? Number(customer.totalSpent) : 0,
      ordersCount: Number.isFinite(Number(customer.ordersCount)) ? Number(customer.ordersCount) : 0,
    },
  };
});

exports.createClientAuditLog = audit.createClientAuditLog;
