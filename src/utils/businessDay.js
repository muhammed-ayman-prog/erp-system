const BUSINESS_TIME_ZONE = "Africa/Cairo";
const DATE_KEY_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

export function normalizeBusinessDateKey(value) {
  if (typeof value !== "string") return "";
  const match = value.trim().match(DATE_KEY_PATTERN);
  if (!match) return "";

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) return "";

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function asValidDate(value) {
  if (!value) return null;
  let date = null;
  if (typeof value?.toDate === "function") date = value.toDate();
  else if (typeof value?.seconds === "number") date = new Date(value.seconds * 1000);
  else if (value instanceof Date) date = value;
  else if (typeof value === "number" || typeof value === "string") date = new Date(value);
  return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
}

function getCairoDateTimeParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

export function getBusinessDateKey(value) {
  // No argument means "now"; an explicitly missing value means "no date".
  if (arguments.length === 0) value = new Date();
  if (value === null || value === undefined || value === "") return "";

  // Date-only keys already represent a business date; do not reinterpret them
  // as UTC midnight (which would move them to the previous Cairo business day).
  const dateOnlyKey = normalizeBusinessDateKey(value);
  if (dateOnlyKey) return dateOnlyKey;

  const date = asValidDate(value);
  if (!date) return "";

  const parts = getCairoDateTimeParts(date);
  const day = new Date(Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day)
  ));

  if (Number(parts.hour) < 3) day.setUTCDate(day.getUTCDate() - 1);

  return `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`;
}

export function getRecordBusinessDate(record, fallbackFields = ["createdAt"]) {
  const explicitBusinessDate = normalizeBusinessDateKey(record?.businessDate);
  if (explicitBusinessDate) return explicitBusinessDate;

  for (const field of fallbackFields) {
    const value = record?.[field];
    const explicitDate = normalizeBusinessDateKey(value);
    if (explicitDate) return explicitDate;
    const date = asValidDate(value);
    if (date) return getBusinessDateKey(date);
  }

  return "";
}

export function addBusinessDateDays(value, days) {
  const key = normalizeBusinessDateKey(value);
  if (!key || !Number.isInteger(days)) return "";
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function cairoLocalTimeToUtc(dateKey, hour) {
  const key = normalizeBusinessDateKey(dateKey);
  if (!key || !Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  const [year, month, day] = key.split("-").map(Number);
  const desiredLocalAsUtc = Date.UTC(year, month - 1, day, hour, 0, 0, 0);
  let guess = desiredLocalAsUtc;

  // Resolve the IANA offset iteratively, so winter/summer Cairo offsets are both correct.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const parts = getCairoDateTimeParts(new Date(guess));
    const representedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const correction = desiredLocalAsUtc - representedAsUtc;
    guess += correction;
    if (correction === 0) break;
  }

  return new Date(guess);
}

export function getBusinessDayBounds(dateKey = getBusinessDateKey()) {
  const key = normalizeBusinessDateKey(dateKey);
  if (!key) return null;
  const nextKey = addBusinessDateDays(key, 1);
  const start = cairoLocalTimeToUtc(key, 3);
  const end = cairoLocalTimeToUtc(nextKey, 3);
  if (!start || !end || end <= start) return null;
  return { start, end };
}

export function businessDateKeyToUtcDate(value) {
  const key = normalizeBusinessDateKey(value);
  if (!key) return null;
  return new Date(`${key}T12:00:00.000Z`);
}

export function isBusinessDateKeyInRange(value, fromDate, toDate) {
  const key = normalizeBusinessDateKey(value);
  if (!key) return false;
  const from = normalizeBusinessDateKey(fromDate);
  const to = normalizeBusinessDateKey(toDate);
  return (!from || key >= from) && (!to || key <= to);
}

export const getTodayBusinessDate = () => getBusinessDateKey(new Date());

export function getBusinessMonthKey(value) {
  const key = arguments.length === 0
    ? getBusinessDateKey(new Date())
    : getBusinessDateKey(value);
  return key ? key.slice(0, 7) : "";
}

export function getCairoHour(value = new Date()) {
  const date = asValidDate(value);
  if (!date) return null;
  const parts = getCairoDateTimeParts(date);
  return Number(parts.hour);
}

export const BUSINESS_TIME_ZONE_NAME = BUSINESS_TIME_ZONE;

/** Returns a chronological hour index for a business day that starts at 03:00 Cairo. */
export function getBusinessHourIndex(value) {
  const cairoHour = getCairoHour(value);
  return cairoHour === null ? null : (cairoHour - 3 + 24) % 24;
}
