import { normalizeBusinessDateKey } from "./businessDay.js";

const timestampToMillis = (value) => {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number" || typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const compareOldestFirst = (a, b) =>
  timestampToMillis(a.createdAt) - timestampToMillis(b.createdAt) ||
  String(a.id || "").localeCompare(String(b.id || ""));

/**
 * Returns one display row per branch/business day.
 * Reopened attempts remain attached to the row for audit, but never count as
 * the current closing. If a day is still reopened and has no active closing,
 * it is shown with an explicit reopened state rather than its old shortage.
 */
export function groupDailyClosingRevisions(records = []) {
  const groups = new Map();

  records.forEach((record, index) => {
    const branchKey = String(record.branchId || record.branchName || "unknown-branch");
    const businessDate = normalizeBusinessDateKey(record.businessDate);
    const key = businessDate
      ? `${branchKey}::${businessDate}`
      : `${branchKey}::unkeyed:${record.id || index}`;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  });

  return Array.from(groups.values()).map((group) => {
    const history = [...group].sort(compareOldestFirst);
    const newestFirst = [...history].reverse();
    const activeClosings = newestFirst.filter((record) => record.status !== "reopened");
    const isReopenedOnly = activeClosings.length === 0;
    const current = isReopenedOnly ? newestFirst[0] : activeClosings[0];
    const revisions = history.filter((record) => record.id !== current.id);

    return {
      ...current,
      isReopenedOnly,
      revisions,
      revisionHistory: history,
      revisionCount: isReopenedOnly ? history.length : revisions.length,
    };
  }).sort((a, b) =>
    timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt) ||
    String(a.branchName || a.branchId || "").localeCompare(String(b.branchName || b.branchId || ""))
  );
}
