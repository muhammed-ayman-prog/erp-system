/**
 * Average invoice value measures ordinary completed invoice sales only.
 * Returns and exchange settlement differences belong to net sales, not to
 * the value of the completed invoices used as the denominator.
 */
export function calculateAverageInvoice(grossSales, invoiceCount) {
  const sales = Number(grossSales);
  const count = Number(invoiceCount);
  if (!Number.isFinite(sales) || sales <= 0 || !Number.isFinite(count) || count <= 0) return 0;
  return sales / count;
}
