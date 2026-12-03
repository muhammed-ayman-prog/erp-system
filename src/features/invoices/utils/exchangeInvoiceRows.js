import { isExchangeReplacementSale } from "../../../utils/exchangeRecords.js";

const asText = (value) => (typeof value === "string" ? value.trim() : "");

const finiteAmount = (...values) => {
  for (const value of values) {
    if (value === undefined || value === null || value === "") continue;
    const amount = Number(value);
    if (Number.isFinite(amount)) return Math.max(0, amount);
  }
  return 0;
};

const exchangePairKey = (record) => {
  const sourceId = asText(record?.sourceInvoiceId || record?.exchangeParentInvoiceId);
  const replacementId = asText(record?.replacementInvoiceId || record?.id);
  return sourceId && replacementId ? `${sourceId}::${replacementId}` : "";
};

/**
 * Merge canonical exchange documents with links derivable from the persisted
 * replacement sale documents. The sales fallback keeps the invoice list
 * usable if the collection-wide exchange listener is temporarily behind.
 */
export function buildExchangeRecordsForDisplay(exchanges = [], sales = []) {
  const recordsByPair = new Map();

  for (const exchange of Array.isArray(exchanges) ? exchanges : []) {
    const key = exchangePairKey(exchange);
    if (!key) continue;
    recordsByPair.set(key, { ...exchange, _displaySource: "canonical" });
  }

  for (const sale of Array.isArray(sales) ? sales : []) {
    if (!isExchangeReplacementSale(sale)) continue;

    const sourceInvoiceId = asText(sale.exchangeParentInvoiceId);
    const replacementInvoiceId = asText(sale.id);
    if (!sourceInvoiceId || !replacementInvoiceId) continue;

    const key = `${sourceInvoiceId}::${replacementInvoiceId}`;
    const derived = {
      id: sale.exchangeId || `derived-${replacementInvoiceId}`,
      exchangeId: sale.exchangeId || "",
      rootInvoiceId: sale.exchangeRootInvoiceId || sourceInvoiceId,
      sourceInvoiceId,
      sourceInvoiceNumber: sale.exchangeSourceInvoiceNumber || "",
      replacementInvoiceId,
      replacementInvoiceNumber: sale.invoiceNumber || replacementInvoiceId,
      replacementAmount: finiteAmount(sale.total, sale.newTotal),
      settlement: sale.exchangeSettlement || null,
      branchId: sale.branchId || "",
      branchName: sale.branchName || "",
      customerId: sale.customerId || null,
      customerName: sale.customerName || "",
      employeeId: sale.employeeId || "",
      employeeName: sale.employeeName || "",
      businessDate: sale.businessDate || sale.saleDate || sale.createdAt || null,
      createdAt: sale.createdAt || sale.saleDate || null,
      _displaySource: "replacement-sale",
    };

    const existing = recordsByPair.get(key);
    recordsByPair.set(key, existing
      ? { ...derived, ...existing, _displaySource: "merged" }
      : derived);
  }

  return [...recordsByPair.values()];
}

/** Build one visible, clickable invoice-list row for each replacement sale. */
export function buildExchangeReplacementRows(exchanges = [], sales = []) {
  const salesById = new Map(
    (Array.isArray(sales) ? sales : []).map((sale) => [String(sale.id), sale])
  );

  return (Array.isArray(exchanges) ? exchanges : [])
    .map((exchange) => {
      const replacementInvoiceId = asText(exchange?.replacementInvoiceId);
      if (!replacementInvoiceId) return null;

      const sale = salesById.get(replacementInvoiceId) || null;
      const amount = finiteAmount(
        sale?.total,
        sale?.newTotal,
        exchange?.replacementAmount
      );
      const sourceInvoiceId = asText(exchange?.sourceInvoiceId || sale?.exchangeParentInvoiceId);
      const row = {
        ...(sale || {}),
        id: replacementInvoiceId,
        invoiceNumber: sale?.invoiceNumber || exchange?.replacementInvoiceNumber || replacementInvoiceId,
        total: amount,
        newTotal: finiteAmount(sale?.newTotal, amount),
        saleType: "EXCHANGE_REPLACEMENT",
        isExchangeReplacement: true,
        exchangeId: sale?.exchangeId || exchange?.exchangeId || exchange?.id || "",
        exchangeRootInvoiceId: sale?.exchangeRootInvoiceId || exchange?.rootInvoiceId || sourceInvoiceId,
        exchangeParentInvoiceId: sale?.exchangeParentInvoiceId || sourceInvoiceId,
        exchangeSettlement: sale?.exchangeSettlement || exchange?.settlement || null,
        paymentMethod: "exchange",
        branchId: sale?.branchId || exchange?.branchId || "",
        branchName: sale?.branchName || exchange?.branchName || "",
        customerId: sale?.customerId || exchange?.customerId || null,
        customerName: sale?.customerName || exchange?.customerName || "",
        customerPhone: sale?.customerPhone || exchange?.customerPhone || "",
        employeeId: sale?.employeeId || exchange?.employeeId || "",
        employeeName: sale?.employeeName || exchange?.employeeName || "",
        businessDate: sale?.businessDate || exchange?.businessDate || exchange?.createdAt || null,
        saleDate: sale?.saleDate || exchange?.createdAt || exchange?.businessDate || null,
        createdAt: sale?.createdAt || exchange?.createdAt || null,
        status: sale?.status || "completed",
        _isExchangeReplacementRow: true,
        _replacementInvoiceMissing: !sale,
        rowType: "exchangeReplacement",
        rowId: `exchange-replacement-${replacementInvoiceId}`,
      };
      return row;
    })
    .filter(Boolean);
}
