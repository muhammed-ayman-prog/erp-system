import { isActiveFinancialRecord } from "../../expenses/utils/recordStatus.mjs";
import {
  collection,
  getDocs,
  query,
  where,
  Timestamp,
} from "firebase/firestore";
import { db } from "../../../firebaseDb";

const MONTHLY_FIELDS = {
  sales: ["businessDate", "saleDate", "createdAt"],
  returns: ["businessDate", "refundDate", "createdAt"],
  stock: ["businessDate", "createdAt"],
  purchases: ["businessDate", "createdAt"],
  expenses: ["businessDate", "createdAt"],
  bonuses: ["businessDate", "createdAt"],
  branchDailyTargets: ["businessDate", "createdAt"],
  loans: ["businessDate", "createdAt"],
  dailyClosings: ["businessDate", "createdAt"],
  adjustments: ["businessDate", "createdAt"],
  logs: ["createdAt"],
  transfers: ["transferDate", "createdAt"],
  transferRequests: ["businessDate", "createdAt", "requestedAt"],
};

function previousMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function nextMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthBounds(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const utcStart = Date.UTC(year, monthNumber - 1, 1);
  const utcEnd = Date.UTC(year, monthNumber, 1);
  // Include a one-day UTC margin around Cairo's local month boundaries;
  // the analytics layer applies the exact Africa/Cairo month after retrieval.
  return {
    stringStart: `${month}-01`,
    stringEnd: `${nextMonth(month)}-01`,
    timestampStart: Timestamp.fromDate(new Date(utcStart - 86400000)),
    timestampEnd: Timestamp.fromDate(new Date(utcEnd + 86400000)),
  };
}

function docsToRows(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

async function loadMonthlyCollection(name, months, fields = MONTHLY_FIELDS[name] || ["createdAt"]) {
  const collectionRef = collection(db, name);
  const requests = [];
  [...new Set(months.filter(Boolean))].forEach((month) => {
    const bounds = monthBounds(month);
    fields.forEach((field) => {
      const isDateOnly = field === "businessDate" || field === "transferDate";

      // DailyClosing historically stores businessDate as YYYY-M-D (unpadded),
      // while newer/other collections use YYYY-MM-DD. Lexicographic range
      // queries are incorrect for the unpadded shape, so fetch exact day keys
      // in Firestore `in` batches and keep a timestamp fallback for legacy rows.
      if (name === "dailyClosings" && field === "businessDate") {
        const [year, monthNumber] = month.split("-").map(Number);
        const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
        const paddedKeys = Array.from({ length: daysInMonth }, (_, index) =>
          `${month}-${String(index + 1).padStart(2, "0")}`
        );
        const unpaddedKeys = Array.from({ length: daysInMonth }, (_, index) =>
          `${year}-${monthNumber}-${index + 1}`
        );
        [...paddedKeys, ...unpaddedKeys].forEach((key, index, keys) => {
          // Batch no more than Firestore's 30-value `in` limit.
          if (index % 30 === 0) {
            requests.push(query(
              collectionRef,
              where(field, "in", keys.slice(index, index + 30))
            ));
          }
        });
        return;
      }

      requests.push(query(
        collectionRef,
        where(field, ">=", isDateOnly ? bounds.stringStart : bounds.timestampStart),
        where(field, "<", isDateOnly ? bounds.stringEnd : bounds.timestampEnd),
      ));
    });
  });

  const snapshots = await Promise.all(requests.map((request) => getDocs(request)));
  const byId = new Map();
  snapshots.forEach((snapshot) => docsToRows(snapshot).forEach((row) => byId.set(row.id, row)));
  return [...byId.values()];
}

async function loadCurrentSnapshot(name) {
  return docsToRows(await getDocs(collection(db, name)));
}

/**
 * Loads only the selected month (plus the previous month for sales comparison).
 * The full report is Owner-only; Firestore rules enforce this for the underlying
 * collections. Inventory and product catalogs are current snapshots, not historical.
 */
export async function loadReportData(user, month) {
  if (!user?.uid || user?.role !== "owner") {
    throw new Error("Only an active owner can load the consolidated reports.");
  }
  if (!/^\d{4}-\d{2}$/.test(month || "")) {
    throw new Error("A valid reporting month is required.");
  }

  const previous = previousMonth(month);
  const sourceNames = [
    "sales", "returns", "stock", "purchases", "expenses", "bonuses", "branchDailyTargets", "loans",
    "dailyClosings", "adjustments", "logs", "transfers", "transferRequests",
  ];
  const results = await Promise.all(sourceNames.map(async (name) => {
    try {
      const months = name === "sales" || name === "returns" ? [month, previous] : [month];
      return [name, { rows: await loadMonthlyCollection(name, months), error: null }];
    } catch (error) {
      return [name, { rows: [], error }];
    }
  }));

  const [inventoryResult, productsResult, branchesResult, branchTargetsResult, employeeTargetsResult] = await Promise.allSettled([
    loadCurrentSnapshot("inventory"),
    loadCurrentSnapshot("products"),
    loadCurrentSnapshot("branches"),
    getDocs(query(collection(db, "monthlyTargets"), where("month", "==", month))).then(docsToRows),
    getDocs(query(collection(db, "monthlyEmployeeTargets"), where("month", "==", month))).then(docsToRows),
  ]);

  const monthlySources = Object.fromEntries(results);
  const bonusRows = (monthlySources.bonuses?.rows || []).filter(isActiveFinancialRecord);
  const branchDailyBonusRows = (monthlySources.branchDailyTargets?.rows || []).filter(isActiveFinancialRecord);
  monthlySources.expenses.rows = (monthlySources.expenses?.rows || []).filter(isActiveFinancialRecord);
  monthlySources.loans.rows = (monthlySources.loans?.rows || []).filter(isActiveFinancialRecord);
  const employeeBonusTotal = bonusRows.reduce((sum, row) => sum + (Number(row.amount) > 0 ? Number(row.amount) : 0), 0);
  const branchDailyBonusTotal = branchDailyBonusRows.reduce((sum, row) => sum + (Number(row.amount) > 0 ? Number(row.amount) : 0), 0);
  return {
    ...monthlySources,
    bonusRows,
    branchDailyBonusRows,
    employeeBonusTotal,
    branchDailyBonusTotal,
    bonusTotal: employeeBonusTotal + branchDailyBonusTotal,
    inventory: inventoryResult.status === "fulfilled"
      ? { rows: inventoryResult.value, error: null }
      : { rows: [], error: inventoryResult.reason },
    products: productsResult.status === "fulfilled"
      ? { rows: productsResult.value, error: null }
      : { rows: [], error: productsResult.reason },
    monthlyTargets: branchTargetsResult.status === "fulfilled"
      ? { rows: branchTargetsResult.value, error: null }
      : { rows: [], error: branchTargetsResult.reason },
    monthlyEmployeeTargets: employeeTargetsResult.status === "fulfilled"
      ? { rows: employeeTargetsResult.value, error: null }
      : { rows: [], error: employeeTargetsResult.reason },
    branches: branchesResult.status === "fulfilled"
      ? branchesResult.value
      : [],
    branchesError: branchesResult.status === "rejected" ? branchesResult.reason : null,
    reportMonth: month,
    previousMonth: previous,
  };
}
