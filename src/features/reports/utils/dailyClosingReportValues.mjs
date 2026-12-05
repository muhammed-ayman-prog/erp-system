/**
 * Returns the payment amounts entered and saved when a branch daily closing
 * was completed. Current records use actualCash/actualVisa/actualInstapay;
 * legacy aliases are supported without substituting expected sales totals.
 */
function readFirstAmount(record, keys) {
  for (const key of keys) {
    const value = record?.[key];
    if (value === null || value === undefined || value === "") continue;
    const amount = Number(value);
    if (Number.isFinite(amount)) return amount;
  }
  return 0;
}

export function getDailyClosingReportPaymentAmounts(record = {}) {
  return {
    cash: readFirstAmount(record, ["actualCash", "cashTotal", "cash"]),
    visa: readFirstAmount(record, ["actualVisa", "visaTotal", "visa"]),
    instapay: readFirstAmount(record, ["actualInstapay", "instapayTotal", "instapay"]),
  };
}
