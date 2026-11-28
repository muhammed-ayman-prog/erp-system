/**
 * Cancellation reversal documents are stored in `returns` so that payment
 * reversals can be reconciled during daily closing. They are NOT merchandise
 * returns and must not appear in customer-return totals, target deductions,
 * or return history.
 */
export function isInvoiceCancellationRecord(record) {
  if (!record || typeof record !== "object") return false;

  return (
    record.isInvoiceCancellation === true ||
    String(record.category || "").trim().toLowerCase() === "cancellation" ||
    String(record.productId || "").trim().toUpperCase() === "INVOICE_CANCELLATION"
  );
}

export function isCancelledInvoice(invoice) {
  return ["cancelled", "canceled"].includes(
    String(invoice?.status || "").trim().toLowerCase()
  );
}
