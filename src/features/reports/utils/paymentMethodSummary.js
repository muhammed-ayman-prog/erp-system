import {
  EXCHANGE_PAYMENT_METHODS,
  getExchangeSettlementAmounts,
  isExchangeReplacementSale,
  isExchangeReturnRecord,
} from "../../../utils/exchangeRecords.js";

const DEFAULT_REFUND_AMOUNT = (refund) => {
  const value = Number(refund?.amount ?? refund?.price ?? refund?.total ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

function isCancelledSale(sale) {
  return ["cancelled", "canceled", "void", "deleted"].includes(String(sale?.status || "").toLowerCase());
}

function isInvoiceCancellation(refund) {
  return Boolean(
    refund?.isInvoiceCancellation === true ||
    String(refund?.category || "").trim().toLowerCase() === "cancellation" ||
    String(refund?.productId || "").trim().toUpperCase() === "INVOICE_CANCELLATION"
  );
}

function getMethodAmounts(exchange) {
  if (exchange?.cashInByMethod || exchange?.cashOutByMethod) {
    return {
      cashInByMethod: exchange.cashInByMethod || { cash: 0, visa: 0, instapay: 0 },
      cashOutByMethod: exchange.cashOutByMethod || { cash: 0, visa: 0, instapay: 0 },
    };
  }
  if (exchange?.cashIn !== undefined || exchange?.cashOut !== undefined) {
    const method = String(exchange.settlementMethod || exchange.method || "cash").trim().toLowerCase();
    const cashInByMethod = { cash: 0, visa: 0, instapay: 0 };
    const cashOutByMethod = { cash: 0, visa: 0, instapay: 0 };
    if (EXCHANGE_PAYMENT_METHODS.includes(method)) {
      cashInByMethod[method] = Number(exchange.cashIn) || 0;
      cashOutByMethod[method] = Number(exchange.cashOut) || 0;
    }
    return { cashInByMethod, cashOutByMethod };
  }
  return getExchangeSettlementAmounts(exchange);
}

/**
 * Shared payment tender reconciliation for reports and dashboards.
 * Exchange replacement invoices and exchange merchandise credits are
 * deliberately excluded from ordinary sales/refunds; only their persisted
 * cash/visa/instapay difference movements are added from the exchange ledger.
 */
export function buildPaymentMethodsSummary(
  sales = [],
  returns = [],
  exchanges = [],
  getRefundAmount = DEFAULT_REFUND_AMOUNT
) {
  const rowsByMethod = new Map(EXCHANGE_PAYMENT_METHODS.map((method) => [method, {
    key: method,
    ordinarySales: 0,
    ordinaryRefunds: 0,
    exchangeCollected: 0,
    exchangeRefunded: 0,
  }]));

  (sales || []).filter((sale) => !isExchangeReplacementSale(sale) && !isCancelledSale(sale)).forEach((sale) => {
    const total = Number(sale?.total ?? sale?.finalTotal ?? sale?.netTotal ?? 0);
    const payments = Array.isArray(sale?.payments) && sale.payments.length
      ? sale.payments
      : [{ method: sale?.paymentMethod || "cash", amount: total }];
    payments.forEach((payment) => {
      const method = String(payment?.method || "").trim().toLowerCase();
      const amount = Number(payment?.amount ?? 0);
      const row = rowsByMethod.get(method);
      if (row && Number.isFinite(amount) && amount > 0) row.ordinarySales += amount;
    });
  });

  (returns || [])
    .filter((refund) => (
      !isExchangeReturnRecord(refund) &&
      !isInvoiceCancellation(refund) &&
      refund?.status !== "reversed" &&
      refund?.isReversed !== true
    ))
    .forEach((refund) => {
      const method = String(refund?.refundPaymentMethod || "cash").trim().toLowerCase();
      const amount = Number(getRefundAmount(refund));
      const row = rowsByMethod.get(method);
      if (row && Number.isFinite(amount) && amount > 0) row.ordinaryRefunds += amount;
    });

  (exchanges || []).forEach((exchange) => {
    const amounts = getMethodAmounts(exchange);
    EXCHANGE_PAYMENT_METHODS.forEach((method) => {
      const row = rowsByMethod.get(method);
      const collected = Number(amounts.cashInByMethod?.[method] ?? 0);
      const refunded = Number(amounts.cashOutByMethod?.[method] ?? 0);
      if (Number.isFinite(collected) && collected > 0) row.exchangeCollected += collected;
      if (Number.isFinite(refunded) && refunded > 0) row.exchangeRefunded += refunded;
    });
  });

  const rows = [...rowsByMethod.values()].map((row) => {
    const totalCollected = row.ordinarySales + row.exchangeCollected;
    const totalRefunded = row.ordinaryRefunds + row.exchangeRefunded;
    return {
      ...row,
      totalCollected,
      totalRefunded,
      net: totalCollected - totalRefunded,
    };
  });

  return {
    rows,
    totalCollected: rows.reduce((sum, row) => sum + row.totalCollected, 0),
    totalRefunded: rows.reduce((sum, row) => sum + row.totalRefunded, 0),
    net: rows.reduce((sum, row) => sum + row.net, 0),
  };
}
