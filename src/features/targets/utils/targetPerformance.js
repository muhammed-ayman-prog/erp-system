import { isInvoiceCancellationRecord } from "../../../utils/invoiceCancellation";

const CAIRO_TIME_ZONE = "Africa/Cairo";

function toDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === "function") {
    const date = value.toDate();
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value?.seconds === "number") {
    const date = new Date(value.seconds * 1000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

export function getCairoMonth(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}/.test(value)) return value.slice(0, 7);
  const date = toDate(value);
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return year && month ? `${year}-${month}` : "";
}

function getSalePieceCount(sale) {
  if (!Array.isArray(sale.items)) return 0;
  return sale.items.reduce((total, item) => {
    const containerType = String(item?.containerType || "").toLowerCase().trim();
    if (containerType === "oil") return total;
    return total + Math.max(0, Number(item?.qty ?? 1) || 0);
  }, 0);
}

function getRefundPieceCount(refund) {
  const container = String(refund?.container || refund?.containerType || "").toLowerCase().trim();
  if (container === "oil") return 0;
  return Math.max(0, Number(refund?.quantity || 0));
}

function ensureBranch(map, branchId, branchName = "") {
  if (!map.has(branchId)) {
    map.set(branchId, { branchId, branchName: branchName || "", actualAmount: 0, actualUnits: 0 });
  } else if (branchName && !map.get(branchId).branchName) {
    map.get(branchId).branchName = branchName;
  }
  return map.get(branchId);
}

function ensureEmployee(map, branchId, employeeId, employeeName, branchName = "") {
  if (!employeeId) return null;
  const key = `${branchId}::${employeeId}`;
  if (!map.has(key)) {
    map.set(key, { key, branchId, branchName: branchName || "", employeeId, employeeName: employeeName || "", actualAmount: 0, actualUnits: 0 });
  } else if (employeeName && !map.get(key).employeeName) {
    map.get(key).employeeName = employeeName;
  }
  return map.get(key);
}

function valueTargetMetrics(actualAmount, target = {}) {
  const targetAmount = Math.max(0, Number(target.amount || 0));
  return {
    targetAmount,
    amountAchievement: targetAmount > 0 ? (actualAmount / targetAmount) * 100 : null,
  };
}

export function calculateTargetPerformance({
  branches = [],
  sales = [],
  returns = [],
  targets = [],
  employeeTargets = [],
  month,
}) {
  const branchActuals = new Map();
  const employeeActuals = new Map();
  const salesById = new Map(sales.map((sale) => [sale.id, sale]));

  sales.forEach((sale) => {
    if (!sale?.branchId || ["cancelled", "canceled"].includes(String(sale.status || "").toLowerCase())) return;
    if (getCairoMonth(sale.businessDate || sale.saleDate || sale.createdAt) !== month) return;

    const amount = Number(sale.total ?? sale.finalTotal ?? sale.netTotal ?? 0) || 0;
    const units = getSalePieceCount(sale);
    const branch = ensureBranch(branchActuals, sale.branchId, sale.branchName);
    branch.actualAmount += amount;
    branch.actualUnits += units;

    const seller = ensureEmployee(
      employeeActuals,
      sale.branchId,
      sale.employeeId || sale.items?.find((item) => item?.employeeId)?.employeeId,
      sale.employeeName || sale.items?.find((item) => item?.employeeName)?.employeeName,
      sale.branchName
    );
    if (seller) {
      seller.actualAmount += amount;
      seller.actualUnits += units;
    }
  });

  // Refunds reduce performance in the month the refund was issued.
  returns.forEach((refund) => {
    if (isInvoiceCancellationRecord(refund)) return;
    if (!refund?.branchId || (refund.type && refund.type !== "refund")) return;
    if (getCairoMonth(refund.businessDate || refund.refundDate || refund.createdAt) !== month) return;

    const amount = Math.max(0, Number(refund.price || 0));
    const units = getRefundPieceCount(refund);
    const originalSale = salesById.get(refund.invoiceDocId);
    const branch = ensureBranch(branchActuals, refund.branchId, refund.branchName || originalSale?.branchName);
    branch.actualAmount -= amount;
    branch.actualUnits -= units;

    const seller = ensureEmployee(
      employeeActuals,
      refund.branchId,
      refund.employeeId || originalSale?.employeeId,
      refund.employeeName || originalSale?.employeeName,
      refund.branchName || originalSale?.branchName
    );
    if (seller) {
      seller.actualAmount -= amount;
      seller.actualUnits -= units;
    }
  });

  const targetByBranch = new Map(targets.map((target) => [target.branchId, target]));
  const branchRows = branches.map((branch) => {
    const actual = branchActuals.get(branch.id) || { actualAmount: 0, actualUnits: 0 };
    const targetDoc = targetByBranch.get(branch.id) || {};
    return {
      id: branch.id,
      branchId: branch.id,
      name: branch.name || actual.branchName || "—",
      actualAmount: actual.actualAmount,
      actualUnits: actual.actualUnits,
      ...valueTargetMetrics(actual.actualAmount, targetDoc.branchTarget || {}),
      targetDoc,
      employees: Array.isArray(branch.employees) ? branch.employees : [],
    };
  });

  const employeeTargetById = new Map(
    employeeTargets.map((target) => [`${target.branchId}::${target.employeeId}`, target])
  );
  // Compatibility with the old embedded salesTargets array during migration.
  targets.forEach((branchTarget) => {
    (branchTarget.salesTargets || []).forEach((target) => {
      const key = `${branchTarget.branchId}::${target.employeeId}`;
      if (!employeeTargetById.has(key)) {
        employeeTargetById.set(key, { ...target, branchId: branchTarget.branchId, branchName: branchTarget.branchName, month: branchTarget.month });
      }
    });
  });

  const employeeRows = [];
  branches.forEach((branch) => {
    const employeesById = new Map();
    (branch.employees || []).forEach((employee) => {
      if (employee?.id && employee?.name?.trim()) employeesById.set(employee.id, employee);
    });

    employeeTargets
      .filter((target) => target.branchId === branch.id)
      .forEach((target) => employeesById.set(target.employeeId, {
        id: target.employeeId,
        name: target.employeeName || "",
        role: target.role || "seller",
      }));

    employeeActuals.forEach((actual) => {
      if (actual.branchId === branch.id && actual.employeeId) {
        employeesById.set(actual.employeeId, {
          id: actual.employeeId,
          name: actual.employeeName || "",
          role: "seller",
        });
      }
    });

    employeesById.forEach((employee, employeeId) => {
      const actual = employeeActuals.get(`${branch.id}::${employeeId}`) || { actualAmount: 0, actualUnits: 0 };
      const savedTarget = employeeTargetById.get(`${branch.id}::${employeeId}`) || {};
      employeeRows.push({
        key: `${branch.id}::${employeeId}`,
        id: employeeId,
        employeeId,
        name: savedTarget.employeeName || employee.name || "—",
        role: employee.role || savedTarget.role || "seller",
        branchId: branch.id,
        branchName: branch.name || savedTarget.branchName || "—",
        actualAmount: actual.actualAmount,
        actualUnits: actual.actualUnits,
        ...valueTargetMetrics(actual.actualAmount, savedTarget),
        hasTarget: Number(savedTarget.amount || 0) > 0,
      });
    });
  });

  branchRows.sort((a, b) => (b.amountAchievement ?? -1) - (a.amountAchievement ?? -1) || b.actualAmount - a.actualAmount);
  employeeRows.sort((a, b) => (b.amountAchievement ?? -1) - (a.amountAchievement ?? -1) || b.actualAmount - a.actualAmount);

  return { branchRows, employeeRows };
}
