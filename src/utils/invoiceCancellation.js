/**
 * Compatibility classifier for synthetic invoice-cancellation rows written
 * by older builds into `returns`. Invoice cancellation is non-financial: these
 * legacy markers are not merchandise returns and never affect cash balances.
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
