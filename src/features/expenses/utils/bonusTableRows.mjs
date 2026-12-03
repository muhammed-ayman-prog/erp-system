/**
 * Build one view-model for employee bonuses and branch shift bonuses.
 * The records remain in their original Firestore collections; this is display-only.
 */
export function mergeBonusTableRows(employeeBonuses = [], branchDailyBonuses = []) {
  const employeeRows = (Array.isArray(employeeBonuses) ? employeeBonuses : []).map((record, index) => ({
    id: `employee:${record?.id || index}`,
    recordType: "employee",
    employeeName: record?.employeeName || "",
    branchId: record?.branchId || "",
    amount: Number(record?.amount) || 0,
    note: record?.note || "",
    businessDate: record?.businessDate || "",
    createdAt: record?.createdAt || null,
    record,
  }));

  const branchRows = (Array.isArray(branchDailyBonuses) ? branchDailyBonuses : []).map((record, index) => ({
    id: `branch:${record?.id || index}`,
    recordType: "branch",
    employeeName: "",
    branchId: record?.branchId || "",
    amount: Number(record?.amount) || 0,
    note: record?.note || "",
    businessDate: record?.businessDate || "",
    createdAt: record?.createdAt || null,
    record,
  }));

  return [...employeeRows, ...branchRows];
}

export function filterBonusTableRows(rows = [], filter = "all") {
  const source = Array.isArray(rows) ? rows : [];
  if (filter === "employee" || filter === "branch") {
    return source.filter((row) => row.recordType === filter);
  }
  return source;
}
