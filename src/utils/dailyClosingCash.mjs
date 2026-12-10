const ACTIVE_CLOSING_STATUSES = new Set(["closed", "complete", "completed"]);

function timestampMillis(value) {
  if (typeof value?.toMillis === "function") {
    const result = Number(value.toMillis());
    return Number.isFinite(result) ? result : 0;
  }

  if (typeof value?.seconds === "number") {
    return (value.seconds * 1000) + (Number(value.nanoseconds || 0) / 1_000_000);
  }

  if (value instanceof Date) return value.getTime();
  if (typeof value === "number" && Number.isFinite(value)) return value;

  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Sum actualCash from final daily closings only.
 * The caller is responsible for applying the dashboard date range; the
 * dashboard data hook already scopes rows to the selected/authorized branches.
 */
export function sumDailyClosingActualCash(rows = []) {
  const latestByBranchDay = new Map();

  (Array.isArray(rows) ? rows : []).forEach((row, index) => {
    if (!row || typeof row !== "object") return;

    const status = String(row.status || "").trim().toLowerCase();
    // Older closing documents may not carry a status; explicitly reopened or
    // otherwise non-final records are excluded.
    if (status && !ACTIVE_CLOSING_STATUSES.has(status)) return;

    const rawCash = row.actualCash;
    if (rawCash === null || rawCash === undefined || rawCash === "") return;
    const actualCash = Number(rawCash);
    if (!Number.isFinite(actualCash) || actualCash < 0) return;

    const branchKey = String(row.branchId || row.branch || row.branchName || "branch-unknown");
    const businessDate = String(row.businessDate || row.date || "").trim();
    const dayKey = businessDate || `record:${row.id || index}`;
    const key = `${branchKey}::${dayKey}`;
    const timestamp = timestampMillis(row.createdAt);
    const previous = latestByBranchDay.get(key);

    if (!previous || timestamp >= previous.timestamp) {
      latestByBranchDay.set(key, { actualCash, timestamp, index });
    }
  });

  const total = [...latestByBranchDay.values()].reduce((sum, row) => sum + row.actualCash, 0);
  return Math.round((total + Number.EPSILON) * 100) / 100;
}
