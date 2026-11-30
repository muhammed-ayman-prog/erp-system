import { getBusinessDateKey, normalizeBusinessDateKey } from "./businessDay";

export function isDateInRange(value, fromDate, toDate) {
  if (value === null || value === undefined || value === "") return false;
  const target = normalizeBusinessDateKey(value) || getBusinessDateKey(value);
  if (!target) return false;

  const from = normalizeBusinessDateKey(fromDate);
  const to = normalizeBusinessDateKey(toDate);
  return (!from || target >= from) && (!to || target <= to);
}

// Default date filters follow the Cairo business day (03:00 to 02:59:59).
export function getTodayRange() {
  const today = getBusinessDateKey(new Date());
  return { fromDate: today, toDate: today };
}
