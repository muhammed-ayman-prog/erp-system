const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { randomUUID } = require("crypto");
const { requireRoles, validateText } = require("./utils/authorization");
exports.createBranch = onCall(
  withLog(
    {
      action: "CREATE_BRANCH",
      module: "Branches",
      severity: "success",
    },
    async (request) => {
      await requireRoles(request, ["owner"]);

      const {
        name,
        code,
        phone,
        address,
        manager,
        employees
      } = request.data;
      const safeName = validateText(name, "branch name", 100, true);
      const safeCode = validateText(code, "branch code", 30, true);
      if (!Array.isArray(employees) || employees.length > 500) throw new HttpsError("invalid-argument", "Invalid employee list");
      const normalizedEmployees = employees.map((employee) => {
        if (!employee || typeof employee !== "object" || Array.isArray(employee)) {
          throw new HttpsError("invalid-argument", "Invalid employee record");
        }
        const id = validateText(employee.id, "employee ID", 150) || randomUUID();
        return {
          id,
          name: validateText(employee.name, "employee name", 150, true),
          role: validateText(employee.role, "employee role", 80),
        };
      });
      const db = admin.firestore();
      const branchRef = db.collection("branches").doc();
      const counterRef = db.collection("counters").doc(branchRef.id);
      const branchData = {
        name: safeName,
        code: safeCode,
        phone: validateText(phone, "phone", 40),
        address: validateText(address, "address", 300),
        manager: validateText(manager, "manager", 100),
        employees: normalizedEmployees,
        status: "active",
        isArchived: false,
        createdAt: FieldValue.serverTimestamp(),
      };
      const batch = db.batch();
      batch.create(branchRef, branchData);
      batch.create(counterRef, { lastNumber: 0 });
      await batch.commit();

      return {
        success: true,

        branchId: branchRef.id,

        branchName: safeName,

        targetId: branchRef.id,

        targetName: name,

        before: null,

        after: {
          name: safeName,
          code: safeCode,
          phone: validateText(phone, "phone", 40),
          address: validateText(address, "address", 300),
          manager: validateText(manager, "manager", 100),
          employees: normalizedEmployees
        },

        logDetails: {
          code,
          phone,
          manager
        }
      };
    }
  )
);
exports.updateBranch = onCall(
  withLog(
    {
      action: "UPDATE_BRANCH",
      module: "Branches",
      severity: "warning",
    },
    async (request) => {
      await requireRoles(request, ["owner"]);

      const {
        id,
        name,
        code,
        phone,
        address,
        manager,
        employees
      } = request.data;
      if (typeof id !== "string" || !id.trim() || id.includes("/")) throw new HttpsError("invalid-argument", "Invalid branch ID");
      if (!Array.isArray(employees) || employees.length > 500) throw new HttpsError("invalid-argument", "Invalid employee list");
      const safeName = validateText(name, "branch name", 100, true);
      const safeCode = validateText(code, "branch code", 30, true);
      const ref =
        admin
          .firestore()
          .collection("branches")
          .doc(id);

      const snap =
        await ref.get();

      if (!snap.exists) {
        throw new HttpsError(
          "not-found",
          "Branch not found"
        );
      }

      const before =
        snap.data();
      const previousEmployees = before.employees || [];

const normalizedEmployees = employees.map((employee) => {
  if (!employee || typeof employee !== "object" || Array.isArray(employee)) {
    throw new HttpsError("invalid-argument", "Invalid employee record");
  }
  const employeeName = validateText(employee.name, "employee name", 150, true);
  const employeeRole = validateText(employee.role, "employee role", 80);
  const suppliedId = validateText(employee.id, "employee ID", 150);
  const oldEmployee = previousEmployees.find((entry) =>
    entry && entry.name === employeeName && entry.role === employeeRole
  );
  const employeeId = suppliedId || oldEmployee?.id || randomUUID();
  return { id: employeeId, name: employeeName, role: employeeRole };
});
const uniqueEmployeeIds = new Set(normalizedEmployees.map((employee) => employee.id));
if (uniqueEmployeeIds.size !== normalizedEmployees.length) {
  throw new HttpsError("invalid-argument", "Duplicate employee IDs are not allowed");
}
      await ref.update({
        name: safeName,
        code: safeCode,
        phone: validateText(phone, "phone", 40),
        address: validateText(address, "address", 300),
        manager: validateText(manager, "manager", 100),
        employees: normalizedEmployees,
        updatedAt: FieldValue.serverTimestamp()
      });

      return {
        success: true,

        branchId: id,

        branchName: safeName,

        targetId: id,

        targetName: name,

        before,

        after: {
          name: safeName,
          code: safeCode,
          phone: validateText(phone, "phone", 40),
          address: validateText(address, "address", 300),
          manager: validateText(manager, "manager", 100),
          employees: normalizedEmployees
        },

        logDetails: {
          updatedFields: {
            name,
            code,
            phone,
            address,
            manager
          }
        }
      };
    }
  )
);
exports.archiveBranch = onCall(
  withLog(
    {
      action: "DISABLE_BRANCH",
      module: "Branches",
      severity: "warning",
    },
    async (request) => {
      await requireRoles(request, ["owner"]);

      const { id } = request.data;

      if (typeof id !== "string" || !id.trim() || id.includes("/")) throw new HttpsError("invalid-argument", "Invalid branch ID");
      const ref = admin
        .firestore()
        .collection("branches")
        .doc(id);

      const snap = await ref.get();

      if (!snap.exists) {
        throw new HttpsError(
          "not-found",
          "Branch not found"
        );
      }

      const before = snap.data();

      await ref.update({
        isArchived: true,
        status: "inactive"
      });

      return {
        success: true,

        branchId: id,

        branchName:
          before.name,

        targetId: id,

        targetName:
          before.name,

        before,

        after: {
          ...before,
          isArchived: true,
          status: "inactive"
        },

        logDetails: {
          status: "inactive"
        }
      };
    }
  )
);
exports.restoreBranch = onCall(
  withLog(
    {
      action: "ENABLE_BRANCH",
      module: "Branches",
      severity: "success",
    },
    async (request) => {
      await requireRoles(request, ["owner"]);

      const { id } = request.data;

      if (typeof id !== "string" || !id.trim() || id.includes("/")) throw new HttpsError("invalid-argument", "Invalid branch ID");
      const ref = admin
        .firestore()
        .collection("branches")
        .doc(id);

      const snap = await ref.get();

      if (!snap.exists) {
        throw new HttpsError(
          "not-found",
          "Branch not found"
        );
      }

      const before = snap.data();

      await ref.update({
        isArchived: false,
        status: "active"
      });

      return {
        success: true,

        branchId: id,

        branchName:
          before.name,

        targetId: id,

        targetName:
          before.name,

        before,

        after: {
          ...before,
          isArchived: false,
          status: "active"
        },

        logDetails: {
          status: "active"
        }
      };
    }
  )
);