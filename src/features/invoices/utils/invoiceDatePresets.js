import {
  addBusinessDateDays,
  getBusinessDateKey,
} from "../../../utils/businessDay.js";

/**
 * Quick invoice date ranges based on APS's Cairo business day (03:00–02:59).
 * The current business date is the inclusive end for rolling/current periods.
 */
export function getInvoiceDatePresetRanges(referenceDate = new Date()) {
  const today = getBusinessDateKey(referenceDate);
  if (!today) return [];

  const yesterday = addBusinessDateDays(today, -1);
  const currentMonthStart = `${today.slice(0, 7)}-01`;
  const previousMonthEnd = addBusinessDateDays(currentMonthStart, -1);
  const previousMonthStart = `${previousMonthEnd.slice(0, 7)}-01`;

  return [
    { key: "today", fromDate: today, toDate: today },
    { key: "yesterday", fromDate: yesterday, toDate: yesterday },
    { key: "last7Days", fromDate: addBusinessDateDays(today, -6), toDate: today },
    { key: "last30Days", fromDate: addBusinessDateDays(today, -29), toDate: today },
    { key: "thisMonth", fromDate: currentMonthStart, toDate: today },
    { key: "lastMonth", fromDate: previousMonthStart, toDate: previousMonthEnd },
  ];
}
