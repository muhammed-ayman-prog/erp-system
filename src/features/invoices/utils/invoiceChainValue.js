const toFiniteNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const roundMoney = (value) =>
  Math.round((toFiniteNumber(value) + Number.EPSILON) * 100) / 100;

/**
 * Returns the current merchandise value represented by an invoice and all
 * replacement invoices created from it. Historical invoice totals stay
 * untouched; each node contributes its remaining value (total - returns),
 * while its replacement invoices contribute their own remaining values.
 *
 * `exchanges` must contain the whole exchange chain for the selected invoice's
 * rootInvoiceId. `linkedInvoices` maps replacement invoice IDs to live sales
 * documents. When a linked document is temporarily unavailable, the persisted
 * replacementAmount on the canonical exchange record is used as a fallback.
 */
export function getCurrentInvoiceChainValue(invoice, exchanges = [], linkedInvoices = {}) {
  if (!invoice?.id) return 0;

  const exchangesBySource = new Map();
  for (const exchange of Array.isArray(exchanges) ? exchanges : []) {
    const sourceId = String(exchange?.sourceInvoiceId || '').trim();
    const replacementId = String(exchange?.replacementInvoiceId || '').trim();
    if (!sourceId || !replacementId) continue;
    const rows = exchangesBySource.get(sourceId) || [];
    rows.push(exchange);
    exchangesBySource.set(sourceId, rows);
  }

  const visit = (invoiceId, invoiceRecord, fallbackTotal, ancestors) => {
    if (!invoiceId || ancestors.has(invoiceId)) return 0;
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(invoiceId);

    const storedTotal = [invoiceRecord?.total, invoiceRecord?.finalTotal, invoiceRecord?.netTotal]
      .map((value) => value === undefined || value === null ? NaN : Number(value))
      .find(Number.isFinite);
    const total = Math.max(0, storedTotal === undefined
      ? toFiniteNumber(fallbackTotal)
      : storedTotal);
    const refunded = Math.max(0, toFiniteNumber(
      invoiceRecord?.refundedAmount ?? invoiceRecord?.returnedTotal,
      0
    ));

    let value = Math.max(0, roundMoney(total - refunded));
    for (const exchange of exchangesBySource.get(invoiceId) || []) {
      const childId = String(exchange.replacementInvoiceId || '').trim();
      if (!childId) continue;
      const childInvoice = linkedInvoices instanceof Map
        ? linkedInvoices.get(childId) || null
        : linkedInvoices?.[childId] || null;
      value += visit(
        childId,
        childInvoice,
        exchange.replacementAmount,
        nextAncestors
      );
    }

    return roundMoney(value);
  };

  return visit(String(invoice.id), invoice, 0, new Set());
}

/**
 * Total shown in the invoice list. Ordinary invoices retain the established
 * stored total/newTotal display. Any invoice participating in an exchange
 * chain shows the remaining value of that invoice and its descendants.
 */
export function getInvoiceTableDisplayTotal(
  invoice,
  exchanges = [],
  invoicesById = new Map(),
  exchangeInvoiceIds = new Set()
) {
  if (!invoice) return 0;
  if (["cancelled", "canceled"].includes(String(invoice.status || "").toLowerCase())) return 0;

  const invoiceId = String(invoice.id || "");
  if (invoiceId && exchangeInvoiceIds?.has(invoiceId)) {
    return getCurrentInvoiceChainValue(invoice, exchanges, invoicesById);
  }

  const amount = Number(invoice.newTotal ?? invoice.total ?? 0);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}
