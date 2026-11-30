const BUSINESS_TIME_ZONE = "Africa/Cairo";
const DATE_KEY_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

function normalizeBusinessDateKey(value) {
  if (typeof value !== "string") return "";
  const match = value.trim().match(DATE_KEY_PATTERN);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function asValidDate(value) {
  if (!value) return null;
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : typeof value?.seconds === "number"
      ? new Date(value.seconds * 1000)
      : value instanceof Date
        ? value
        : typeof value === "string" || typeof value === "number"
          ? new Date(value)
          : null;
  return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
}

function getBusinessDateKey(value) {
  if (arguments.length === 0) value = new Date();
  if (value === null || value === undefined || value === "") return "";

  const dateOnlyKey = normalizeBusinessDateKey(value);
  if (dateOnlyKey) return dateOnlyKey;

  const date = asValidDate(value);
  if (!date) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: BUSINESS_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date).map(({ type, value: partValue }) => [type, partValue])
  );
  const day = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  if (Number(parts.hour) < 3) day.setUTCDate(day.getUTCDate() - 1);
  return `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`;
}

function getRecordBusinessDate(record, fallbackFields = ["saleDate", "refundDate", "createdAt"]) {
  const explicit = normalizeBusinessDateKey(record?.businessDate);
  if (explicit) return explicit;
  for (const field of fallbackFields) {
    const value = record?.[field];
    const dateOnly = normalizeBusinessDateKey(value);
    if (dateOnly) return dateOnly;
    const date = asValidDate(value);
    if (date) return getBusinessDateKey(date);
  }
  return "";
}

function isValidBusinessDate(value) {
  return Boolean(normalizeBusinessDateKey(value));
}

function isFutureBusinessDate(value, now = new Date()) {
  const key = normalizeBusinessDateKey(value);
  return Boolean(key && key > getBusinessDateKey(now));
}

module.exports = {
  normalizeBusinessDateKey,
  getBusinessDateKey,
  getRecordBusinessDate,
  isValidBusinessDate,
  isFutureBusinessDate,
};
