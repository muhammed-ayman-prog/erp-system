/**
 * Shared classification and settlement helpers for persisted exchange records.
 * Legacy exchange records without an explicit method continue to mean cash.
 */
export const EXCHANGE_PAYMENT_METHODS = Object.freeze(["cash", "visa", "instapay"]);

export function normalizeExchangePaymentMethod(value) {
  const method = String(value || "cash").trim().toLowerCase();
  return EXCHANGE_PAYMENT_METHODS.includes(method) ? method : "cash";
}

export function isExchangeReplacementSale(record) {
  const settlement = record?.exchangeSettlement;
  return Boolean(
    record?.isExchangeReplacement === true ||
    String(record?.saleType || "").trim().toUpperCase() === "EXCHANGE_REPLACEMENT" ||
    (settlement && typeof settlement === "object") ||
    (record?.settlement && typeof record.settlement === "object")
  );
}

const roundMoney = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

/** Signed replacement value adjustment: positive when collected, negative when refunded. */
export function getExchangeNetDifference(record) {
  if (!isExchangeReplacementSale(record)) return 0;
  const settlement = record?.exchangeSettlement || record?.settlement;
  if (settlement && typeof settlement === "object") {
    const returnAmount = settlement.returnAmount;
    const replacementAmount = settlement.replacementAmount;
    if (returnAmount !== undefined && replacementAmount !== undefined) {
      const returned = Number(returnAmount);
      const replacement = Number(replacementAmount);
      if (Number.isFinite(returned) && Number.isFinite(replacement)) {
        return roundMoney(replacement - returned);
      }
    }
  }
  const amounts = getExchangeSettlementAmounts(record);
  return roundMoney(amounts.cashIn - amounts.cashOut);
}

/**
 * One shared definition for top-level sales KPIs:
 * - replacement invoice documents are not ordinary invoices;
 * - only the signed exchange difference is added to ordinary sales;
 * - the replacement merchandise value is never counted twice.
 */
export function summarizeSalesKpis(sales = []) {
  let ordinarySales = 0;
  let exchangeDifference = 0;
  let invoices = 0;
  const exchangeIds = new Set();
  let anonymousExchangeCount = 0;

  (sales || []).forEach((sale) => {
    if (isExchangeReplacementSale(sale)) {
      const exchangeId = String(sale.exchangeId || sale.id || "").trim();
      if (exchangeId) {
        if (exchangeIds.has(exchangeId)) return;
        exchangeIds.add(exchangeId);
      } else {
        anonymousExchangeCount += 1;
      }
      exchangeDifference += getExchangeNetDifference(sale);
      return;
    }

    const amount = Number(sale?.total ?? sale?.finalTotal ?? sale?.netTotal ?? 0);
    if (Number.isFinite(amount)) ordinarySales += amount;
    invoices += 1;
  });

  const roundedOrdinarySales = roundMoney(ordinarySales);
  const roundedExchangeDifference = roundMoney(exchangeDifference);
  return {
    ordinarySales: roundedOrdinarySales,
    exchangeDifference: roundedExchangeDifference,
    totalSales: roundMoney(roundedOrdinarySales + roundedExchangeDifference),
    invoices,
    exchangeCount: exchangeIds.size + anonymousExchangeCount,
  };
}

export function isExchangeReturnRecord(record) {
  return Boolean(
    record?.isExchange === true ||
    String(record?.type || "").trim().toLowerCase() === "exchange" ||
    (typeof record?.exchangeId === "string" && record.exchangeId.trim())
  );
}

function emptyMethodAmounts() {
  return { cash: 0, visa: 0, instapay: 0 };
}

export function getExchangeSettlementAmounts(record) {
  const settlement = record?.settlement || record?.exchangeSettlement;
  if (!settlement || typeof settlement !== "object") {
    return {
      cashIn: 0,
      cashOut: 0,
      method: "cash",
      cashInByMethod: emptyMethodAmounts(),
      cashOutByMethod: emptyMethodAmounts(),
    };
  }

  const direction = String(settlement.cashDirection || "none").trim().toLowerCase();
  const rawAmount = Number(settlement.cashAmount || 0);
  const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0;
  const method = normalizeExchangePaymentMethod(settlement.method || settlement.paymentMethod);
  const cashInByMethod = emptyMethodAmounts();
  const cashOutByMethod = emptyMethodAmounts();

  if (direction === "in") cashInByMethod[method] = amount;
  if (direction === "out") cashOutByMethod[method] = amount;

  return {
    cashIn: direction === "in" ? amount : 0,
    cashOut: direction === "out" ? amount : 0,
    method,
    cashInByMethod,
    cashOutByMethod,
  };
}

/**
 * The `exchanges` collection is the canonical financial record for an exchange.
 * Values and tender channels come from the atomic backend record, not from
 * independently filtered sale/return documents.
 */
export function summarizeExchangeRecords(exchanges = []) {
  return (exchanges || []).reduce((totals, exchange) => {
    const returnCredit = Number(exchange?.returnAmount ?? exchange?.returnCredit ?? 0);
    const replacementValue = Number(exchange?.replacementAmount ?? exchange?.replacementValue ?? 0);
    const settlement = getExchangeSettlementAmounts(exchange);

    totals.count += 1;
    totals.returnCredit += Number.isFinite(returnCredit) && returnCredit > 0 ? returnCredit : 0;
    totals.replacementValue += Number.isFinite(replacementValue) && replacementValue > 0 ? replacementValue : 0;
    totals.cashIn += settlement.cashIn;
    totals.cashOut += settlement.cashOut;
    for (const method of EXCHANGE_PAYMENT_METHODS) {
      totals.cashInByMethod[method] += settlement.cashInByMethod[method];
      totals.cashOutByMethod[method] += settlement.cashOutByMethod[method];
    }
    return totals;
  }, {
    count: 0,
    returnCredit: 0,
    replacementValue: 0,
    cashIn: 0,
    cashOut: 0,
    cashInByMethod: emptyMethodAmounts(),
    cashOutByMethod: emptyMethodAmounts(),
  });
}
