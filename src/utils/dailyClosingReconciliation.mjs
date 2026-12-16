const toAmount = (value) => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

const hasAnyValue = (record, keys) =>
  keys.some((key) => record?.[key] !== undefined && record?.[key] !== null);

/**
 * Builds a consistent view of a saved daily closing across the available
 * payment methods. Older closing documents that only contain cash fields
 * remain supported and are not treated as if missing tenders were zero.
 */
export function getDailyClosingReconciliation(record = {}) {
  const tenders = [];

  const cashExpected = toAmount(record.expectedCash);
  const cashActual = toAmount(record.actualCash);
  const cashDifference = record.difference === undefined || record.difference === null
    ? cashActual - cashExpected
    : toAmount(record.difference);

  tenders.push({
    key: "cash",
    expected: cashExpected,
    actual: cashActual,
    difference: cashDifference,
  });

  if (hasAnyValue(record, ["expectedVisa", "actualVisa", "visaDifference"])) {
    const expected = toAmount(record.expectedVisa);
    const actual = toAmount(record.actualVisa);
    tenders.push({
      key: "visa",
      expected,
      actual,
      difference: record.visaDifference === undefined || record.visaDifference === null
        ? actual - expected
        : toAmount(record.visaDifference),
    });
  }

  if (hasAnyValue(record, ["expectedInstapay", "actualInstapay", "instapayDifference"])) {
    const expected = toAmount(record.expectedInstapay);
    const actual = toAmount(record.actualInstapay);
    tenders.push({
      key: "instapay",
      expected,
      actual,
      difference: record.instapayDifference === undefined || record.instapayDifference === null
        ? actual - expected
        : toAmount(record.instapayDifference),
    });
  }

  const hasOver = tenders.some((tender) => tender.difference > 0);
  const hasShortage = tenders.some((tender) => tender.difference < 0);
  const status = hasOver && hasShortage
    ? "mixed"
    : hasOver
      ? "over"
      : hasShortage
        ? "short"
        : "matched";

  return {
    tenders,
    expectedTotal: tenders.reduce((sum, tender) => sum + tender.expected, 0),
    actualTotal: tenders.reduce((sum, tender) => sum + tender.actual, 0),
    netDifference: tenders.reduce((sum, tender) => sum + tender.difference, 0),
    grossDifference: tenders.reduce((sum, tender) => sum + Math.abs(tender.difference), 0),
    hasOver,
    hasShortage,
    status,
    allMatched: status === "matched",
  };
}
