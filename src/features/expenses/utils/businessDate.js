import {
  getBusinessDateKey,
  getRecordBusinessDate as resolveRecordBusinessDate,
  isBusinessDateKeyInRange,
  normalizeBusinessDateKey,
} from "../../../utils/businessDay";

export const getTodayBusinessDate = () => getBusinessDateKey(new Date());

export const getRecordBusinessDate = (record) =>
  resolveRecordBusinessDate(record, ["createdAt"]);

export const isValidBusinessDate = (value) => {
  const key = normalizeBusinessDateKey(value);
  return Boolean(key && key <= getTodayBusinessDate());
};

export const matchesBusinessDateRange = (record, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  return isBusinessDateKeyInRange(getRecordBusinessDate(record), fromDate, toDate);
};
