import { getDailyClosingReconciliation } from "./dailyClosingReconciliation.mjs";

/**
 * Converts the payment-method reconciliation into one readable history value.
 * Mixed positive/negative tender differences are intentionally not netted:
 * offsetting cash and Visa differences must remain visible as a mismatch.
 */
export function getClosingVarianceView(record = {}, reconciliation = getDailyClosingReconciliation(record)) {
  if (record.isReopenedOnly) {
    return { status: "reopened", amount: null, breakdown: [] };
  }

  if (reconciliation.status === "over" || reconciliation.status === "short") {
    return {
      status: reconciliation.status,
      amount: reconciliation.netDifference,
      breakdown: reconciliation.tenders.filter((tender) => tender.difference !== 0),
    };
  }

  if (reconciliation.status === "mixed") {
    return {
      status: "mixed",
      amount: null,
      breakdown: reconciliation.tenders.filter((tender) => tender.difference !== 0),
    };
  }

  return { status: "matched", amount: 0, breakdown: [] };
}

/** Counts each active daily closing in exactly one mutually-exclusive bucket. */
export function getDailyClosingHistoryStats(records = []) {
  const stats = { total: 0, matched: 0, over: 0, shortage: 0, mixed: 0 };

  records.forEach((record) => {
    if (record?.isReopenedOnly) return;
    stats.total += 1;
    const { status } = getClosingVarianceView(record);
    if (status === "matched") stats.matched += 1;
    else if (status === "over") stats.over += 1;
    else if (status === "short") stats.shortage += 1;
    else if (status === "mixed") stats.mixed += 1;
  });

  return stats;
}
