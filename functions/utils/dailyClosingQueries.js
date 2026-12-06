"use strict";

const { normalizeBusinessDateKey } = require("./businessDate");

const BUSINESS_TIME_ZONE = "Africa/Cairo";
const ISO_STRING_COMPATIBILITY_MARGIN_MS = 24 * 60 * 60 * 1000;

function getBusinessDateKeys(value) {
  const normalized = normalizeBusinessDateKey(value);
  if (!normalized) return [];
  const [year, month, day] = normalized.split("-").map(Number);
  const stored = `${year}-${month}-${day}`;
  return [...new Set([normalized, stored])];
}

function getDatePartsInTimeZone(date, timeZone = BUSINESS_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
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

// Convert a local wall-clock time in the requested IANA zone to an instant.
// Iterative offset resolution handles Cairo winter/summer UTC offsets without
// hard-coding +02:00 or +03:00.
function zonedWallTimeToUtc(year, month, day, hour, timeZone = BUSINESS_TIME_ZONE) {
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, 0, 0, 0);
  let guess = wallClockAsUtc;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const parts = getDatePartsInTimeZone(new Date(guess), timeZone);
    const representedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
      0
    );
    const offsetMs = representedAsUtc - guess;
    const nextGuess = wallClockAsUtc - offsetMs;
    if (nextGuess === guess) return new Date(nextGuess);
    guess = nextGuess;
  }
  return new Date(guess);
}

function getNextDateParts(year, month, day) {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function getCairoBusinessDayBounds(value) {
  const normalized = normalizeBusinessDateKey(value);
  if (!normalized) return null;
  const [year, month, day] = normalized.split("-").map(Number);
  const next = getNextDateParts(year, month, day);

  return {
    start: zonedWallTimeToUtc(year, month, day, 3),
    end: zonedWallTimeToUtc(next.year, next.month, next.day, 3),
  };
}

function makeExactStringFilter(Filter, field, keys) {
  if (keys.length === 1) return Filter.where(field, "==", keys[0]);
  return Filter.where(field, "in", keys);
}

function makeSingleFieldDateFilter({ Filter, Timestamp, field, keys, bounds }) {
  const alternatives = [makeExactStringFilter(Filter, field, keys)];
  const timestampStart = Timestamp.fromDate(bounds.start);
  const timestampEnd = Timestamp.fromDate(bounds.end);
  const numericStart = bounds.start.getTime();
  const numericEnd = bounds.end.getTime();
  const stringStart = new Date(bounds.start.getTime() - ISO_STRING_COMPATIBILITY_MARGIN_MS).toISOString();
  const stringEnd = new Date(bounds.end.getTime() + ISO_STRING_COMPATIBILITY_MARGIN_MS).toISOString();

  alternatives.push(Filter.and(
    Filter.where(field, ">=", timestampStart),
    Filter.where(field, "<", timestampEnd)
  ));
  alternatives.push(Filter.and(
    Filter.where(field, ">=", numericStart),
    Filter.where(field, "<", numericEnd)
  ));
  alternatives.push(Filter.and(
    Filter.where(field, ">=", stringStart),
    Filter.where(field, "<", stringEnd)
  ));

  // Every disjunct intentionally filters the SAME date field. Firestore adds
  // implicit existence/order constraints for inequality fields. Combining
  // saleDate, refundDate and createdAt inequalities in one OR can therefore
  // exclude documents that do not contain every other date field, even when
  // their businessDate matches. Different date fields must use separate queries.
  return Filter.or(...alternatives);
}

/**
 * Build independent day-scoped queries: one for businessDate, then one per
 * legacy fallback date field. Results must be merged by document ID by caller.
 *
 * Do not combine inequality filters for different date fields in one OR query.
 */
function buildBranchBusinessDayQueries({
  collectionRef,
  branchId,
  businessDate,
  legacyDateFields = ["saleDate", "refundDate", "createdAt"],
  Filter,
  Timestamp,
}) {
  if (!collectionRef || typeof collectionRef.where !== "function") {
    throw new TypeError("A Firestore collection reference is required");
  }
  if (typeof branchId !== "string" || !branchId.trim()) {
    throw new TypeError("A concrete branch ID is required");
  }
  const keys = getBusinessDateKeys(businessDate);
  const bounds = getCairoBusinessDayBounds(businessDate);
  if (!keys.length || !bounds) throw new TypeError("A valid business date is required");
  if (!Filter || !Timestamp) throw new TypeError("Firestore Filter and Timestamp adapters are required");

  const branchFilter = Filter.where("branchId", "==", branchId);
  const queries = [
    collectionRef.where(Filter.and(
      branchFilter,
      makeExactStringFilter(Filter, "businessDate", keys)
    )),
  ];

  for (const field of [...new Set(legacyDateFields)]) {
    if (typeof field !== "string" || !field.trim() || field === "businessDate") continue;
    const dateFieldFilter = makeSingleFieldDateFilter({ Filter, Timestamp, field, keys, bounds });
    queries.push(collectionRef.where(Filter.and(branchFilter, dateFieldFilter)));
  }

  return queries;
}

module.exports = {
  BUSINESS_TIME_ZONE,
  ISO_STRING_COMPATIBILITY_MARGIN_MS,
  getBusinessDateKeys,
  zonedWallTimeToUtc,
  getCairoBusinessDayBounds,
  buildBranchBusinessDayQueries,
};
