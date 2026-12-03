import { isActiveFinancialRecord } from "./recordStatus.mjs";
const positiveAmount = (row) => {
  const amount = Number(row?.amount ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

export function summarizeBonusRecords(employeeBonuses = [], branchDailyBonuses = []) {
  const employeeRows = (Array.isArray(employeeBonuses) ? employeeBonuses : []).filter(isActiveFinancialRecord);
  const branchRows = (Array.isArray(branchDailyBonuses) ? branchDailyBonuses : []).filter(isActiveFinancialRecord);
  const employeeAmount = employeeRows.reduce((sum, row) => sum + positiveAmount(row), 0);
  const branchDailyAmount = branchRows.reduce((sum, row) => sum + positiveAmount(row), 0);

  return {
    amount: employeeAmount + branchDailyAmount,
    count: employeeRows.length + branchRows.length,
    employeeAmount,
    employeeCount: employeeRows.length,
    employees: new Set(employeeRows.map((row) => row?.employeeId || row?.employeeName).filter(Boolean)).size,
    branchDailyAmount,
    branchDailyCount: branchRows.length,
  };
}

function bonusRecordTimestamp(row) {
  const businessDate = String(row?.businessDate || row?.date || "");
  const match = businessDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const [, year, month, day] = match;
    return Date.UTC(Number(year), Number(month) - 1, Number(day));
  }
  if (typeof row?.createdAt?.toMillis === "function") return row.createdAt.toMillis();
  if (typeof row?.createdAt?.seconds === "number") return row.createdAt.seconds * 1000;
  const parsed = businessDate ? Date.parse(businessDate) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function combineBonusRecords(employeeBonuses = [], branchDailyBonuses = []) {
  const employeeRows = (Array.isArray(employeeBonuses) ? employeeBonuses : []).map((row) => ({
    ...row,
    bonusType: 'employee',
  }));
  const branchRows = (Array.isArray(branchDailyBonuses) ? branchDailyBonuses : []).map((row) => ({
    ...row,
    bonusType: 'branch_daily',
    // A branch shift bonus is a single branch-level amount, not an amount allocated per employee.
    employeeId: null,
    employeeName: null,
  }));

  return [...employeeRows, ...branchRows].sort((left, right) =>
    bonusRecordTimestamp(right) - bonusRecordTimestamp(left)
  );
}
