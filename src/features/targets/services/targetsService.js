import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../../firebaseDb";
import logAction from "../../../utils/logAction";

export function getMonthlyTargetId(month, branchId) {
  return `${month}__${branchId}`;
}

export function getMonthlyEmployeeTargetId(month, branchId, employeeId) {
  return `${month}__${branchId}__${employeeId}`;
}

function toNonNegativeNumber(value, label) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`Invalid ${label}`);
  }
  return number;
}

/**
 * Saves one branch target and separate employee target documents. Keeping the
 * employee documents separate is what lets Firestore rules hide teammates'
 * target values from a sales login.
 */
export async function saveMonthlyTarget({
  month,
  branch,
  branchTarget,
  salesTargets,
  user,
}) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Invalid target month");
  if (!branch?.id || !branch?.name) throw new Error("A valid branch is required");

  const normalizedBranchTarget = {
    amount: toNonNegativeNumber(branchTarget?.amount, "branch amount target"),
  };
  const normalizedSalesTargets = (Array.isArray(salesTargets) ? salesTargets : [])
    .filter((employee) => employee?.employeeId && String(employee.employeeName || "").trim())
    .map((employee) => ({
      employeeId: String(employee.employeeId),
      employeeName: String(employee.employeeName).trim(),
      role: String(employee.role || "seller"),
      amount: toNonNegativeNumber(employee.amount, "employee amount target"),
    }));

  const branchRef = doc(db, "monthlyTargets", getMonthlyTargetId(month, branch.id));
  const beforeSnapshot = await getDoc(branchRef);
  const before = beforeSnapshot.exists() ? beforeSnapshot.data() : null;
  const existingEmployeeSnapshot = await getDocs(query(
    collection(db, "monthlyEmployeeTargets"),
    where("branchId", "==", branch.id),
    where("month", "==", month)
  ));
  const existingById = new Map(existingEmployeeSnapshot.docs.map((snapshot) => [snapshot.id, snapshot.data()]));

  const batch = writeBatch(db);
  const branchPayload = {
    month,
    branchId: branch.id,
    branchName: branch.name,
    branchTarget: normalizedBranchTarget,
    createdAt: before?.createdAt || serverTimestamp(),
    createdBy: before?.createdBy || user?.uid || "",
    updatedAt: serverTimestamp(),
    updatedBy: user?.uid || "",
    updatedByName: user?.name || user?.email || "",
    // Drop the legacy embedded list after splitting it into protected docs.
    salesTargets: deleteField(),
  };
  batch.set(branchRef, branchPayload, { merge: true });

  const retainedEmployeeTargetIds = new Set(
    normalizedSalesTargets.map((employee) => getMonthlyEmployeeTargetId(month, branch.id, employee.employeeId))
  );
  for (const existingId of existingById.keys()) {
    if (!retainedEmployeeTargetIds.has(existingId)) {
      batch.delete(doc(db, "monthlyEmployeeTargets", existingId));
    }
  }

  const savedEmployeeTargets = normalizedSalesTargets.map((employee) => {
    const id = getMonthlyEmployeeTargetId(month, branch.id, employee.employeeId);
    const existing = existingById.get(id) || {};
    const reference = doc(db, "monthlyEmployeeTargets", id);
    const payload = {
      month,
      branchId: branch.id,
      branchName: branch.name,
      ...employee,
      createdAt: existing.createdAt || serverTimestamp(),
      createdBy: existing.createdBy || user?.uid || "",
      updatedAt: serverTimestamp(),
      updatedBy: user?.uid || "",
      updatedByName: user?.name || user?.email || "",
    };
    batch.set(reference, payload, { merge: true });
    return { id, ...payload };
  });

  await batch.commit();

  await logAction({
    action: before ? "UPDATE_MONTHLY_TARGET" : "CREATE_MONTHLY_TARGET",
    module: "Targets",
    entityType: "monthly_target",
    severity: before ? "warning" : "success",
    performedBy: user?.uid || "",
    performedByName: user?.name || user?.email || "",
    branchId: branch.id,
    branchName: branch.name,
    targetId: branchRef.id,
    targetName: `${branch.name} · ${month}`,
    before,
    after: {
      month,
      branchId: branch.id,
      branchName: branch.name,
      branchTarget: normalizedBranchTarget,
      employeeTargetCount: savedEmployeeTargets.length,
    },
    details: {
      branchTarget: normalizedBranchTarget,
      employeeTargetCount: savedEmployeeTargets.length,
    },
  });

  return {
    id: branchRef.id,
    ...branchPayload,
    employeeTargets: savedEmployeeTargets,
  };
}

/**
 * One-time compatibility migration for old monthlyTargets docs that stored
 * salesTargets as an embedded array. Owner/supervisor can migrate only the
 * branch documents already visible in their own scope.
 */
export async function migrateLegacyEmployeeTargets({
  branchTargets = [],
  employeeTargets = [],
  user,
}) {
  // employeeTargets is kept in the signature for backward compatibility.
  // The transaction re-reads every destination document from Firestore so a
  // stale UI snapshot can never authorize overwriting newer target data.
  void employeeTargets;

  if (!user || !["owner", "supervisor"].includes(user.role)) return [];

  const migrated = [];

  for (const candidate of branchTargets) {
    const month = String(candidate?.month || "");
    const branchId = String(candidate?.branchId || "");
    if (!/^\d{4}-\d{2}$/.test(month) || !branchId) continue;

    const branchDocId = candidate.id || getMonthlyTargetId(month, branchId);
    const branchRef = doc(db, "monthlyTargets", branchDocId);

    const result = await runTransaction(db, async (transaction) => {
      // Always use the latest source snapshot, not the values passed from UI.
      const branchSnapshot = await transaction.get(branchRef);
      if (!branchSnapshot.exists()) return { status: "missing", additions: [] };

      const branchData = branchSnapshot.data();
      if (String(branchData.month || "") !== month || String(branchData.branchId || "") !== branchId) {
        return { status: "source-identity-conflict", additions: [] };
      }
      const embedded = Array.isArray(branchData.salesTargets) ? branchData.salesTargets : [];
      if (!embedded.length) return { status: "already-clean", additions: [] };

      const expectedById = new Map();
      for (const employee of embedded) {
        const employeeId = String(employee?.employeeId || "").trim();
        const employeeName = String(employee?.employeeName || "").trim();
        const amount = Number(employee?.amount);
        const hasAmount = employee?.amount !== null && employee?.amount !== undefined && String(employee.amount).trim() !== "";

        if (!employeeId || !employeeName || !hasAmount || !Number.isFinite(amount) || amount < 0) {
          return { status: "invalid-row", additions: [] };
        }

        const id = getMonthlyEmployeeTargetId(month, branchId, employeeId);
        const expected = {
          id,
          month,
          branchId,
          employeeId,
          employeeName,
          role: String(employee.role || "seller"),
          amount,
          branchName: String(branchData.branchName || ""),
          createdBy: String(branchData.createdBy || ""),
          updatedBy: user.uid || "",
          updatedByName: user.name || user.email || "",
          createdAt: branchData.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const previous = expectedById.get(id);
        if (previous) {
          const duplicateMatches = previous.month === expected.month &&
            previous.branchId === expected.branchId &&
            previous.employeeId === expected.employeeId &&
            previous.employeeName === expected.employeeName &&
            previous.role === expected.role &&
            previous.amount === expected.amount;
          if (!duplicateMatches) return { status: "duplicate-conflict", additions: [] };
          continue;
        }
        expectedById.set(id, expected);
      }

      const rows = [...expectedById.values()];
      const destinationRefs = rows.map((row) => doc(db, "monthlyEmployeeTargets", row.id));
      // Complete every read before issuing any transaction writes.
      const destinationSnapshots = await Promise.all(
        destinationRefs.map((reference) => transaction.get(reference))
      );

      const additions = [];
      for (let index = 0; index < rows.length; index += 1) {
        const expected = rows[index];
        const destination = destinationSnapshots[index];

        if (destination.exists()) {
          const actual = destination.data();
          const actualAmount = Number(actual.amount);
          const hasActualAmount = actual.amount !== null && actual.amount !== undefined &&
            String(actual.amount).trim() !== "" && Number.isFinite(actualAmount);
          const exactMatch = String(actual.month || "") === expected.month &&
            String(actual.branchId || "") === expected.branchId &&
            String(actual.employeeId || "") === expected.employeeId &&
            String(actual.employeeName || "").trim() === expected.employeeName &&
            String(actual.role || "seller") === expected.role &&
            hasActualAmount && actualAmount === expected.amount;

          // Any mismatch preserves the entire legacy source document.
          if (!exactMatch) return { status: "destination-conflict", additions: [] };
        } else {
          additions.push(expected);
        }
      }

      // Create only missing destinations, then remove the source array in the
      // SAME transaction. Firestore retries if any read document changes.
      additions.forEach((entry) => {
        const { id, ...data } = entry;
        transaction.set(doc(db, "monthlyEmployeeTargets", id), data);
      });
      transaction.update(branchRef, {
        salesTargets: deleteField(),
        legacyEmployeesMigratedAt: serverTimestamp(),
      });

      return { status: "migrated", additions };
    });

    migrated.push(...result.additions);
  }

  return migrated;
}
