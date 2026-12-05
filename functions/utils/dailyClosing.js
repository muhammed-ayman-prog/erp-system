const { HttpsError } = require("firebase-functions/v2/https");
const { getReturnAmount } = require("./returnAmount");
const { isCancelledFinancialRecord } = require("./expenseRecordMutations");

const PAYMENT_METHODS = new Set(["cash", "visa", "instapay"]);
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function hasLegacyExchangeSettlement(sale) {
  const settlement = sale?.settlement;
  return Boolean(
    settlement &&
    typeof settlement === "object" &&
    !Array.isArray(settlement) &&
    Object.prototype.hasOwnProperty.call(settlement, "returnAmount") &&
    Object.prototype.hasOwnProperty.call(settlement, "replacementAmount")
  );
}

function isExchangeReplacementSale(sale) {
  const saleType = String(sale?.saleType || "").trim().toUpperCase();
  return Boolean(
    sale?.isExchangeReplacement === true ||
    saleType === "EXCHANGE_REPLACEMENT" ||
    Object.prototype.hasOwnProperty.call(sale || {}, "exchangeSettlement") ||
    hasLegacyExchangeSettlement(sale)
  );
}

function getExchangeSettlement(sale) {
  if (Object.prototype.hasOwnProperty.call(sale || {}, "exchangeSettlement")) {
    return sale.exchangeSettlement;
  }
  return hasLegacyExchangeSettlement(sale) ? sale.settlement : null;
}

function sumSalesPayments(sales) {
  const totals = { cash: 0, visa: 0, instapay: 0 };
  const seenExchangeIds = new Set();

  for (const sale of sales || []) {
    const total = Number(sale.total ?? 0);
    if (!Number.isFinite(total) || total < 0) {
      throw new HttpsError("failed-precondition", "Invalid invoice total found while closing the day");
    }

    const isExchangeReplacement = isExchangeReplacementSale(sale);
    let exchangeSettlement = null;
    if (isExchangeReplacement) {
      const exchangeId = String(sale.exchangeId || "").trim();
      if (exchangeId && seenExchangeIds.has(exchangeId)) {
        throw new HttpsError(
          "failed-precondition",
          "Multiple replacement invoices reference the same exchange ID; reconcile duplicate exchange records before closing the day"
        );
      }
      if (exchangeId) seenExchangeIds.add(exchangeId);

      exchangeSettlement = getExchangeSettlement(sale);
      if (!exchangeSettlement || typeof exchangeSettlement !== "object" || Array.isArray(exchangeSettlement)) {
        throw new HttpsError(
          "failed-precondition",
          "Exchange replacement invoice is missing a valid payment settlement"
        );
      }
    }

    if (isExchangeReplacement) {
      const settlement = exchangeSettlement;
      const direction = String(settlement.cashDirection || "none").toLowerCase();
      const amount = Number(settlement.cashAmount ?? 0);
      const returnAmount = Number(settlement.returnAmount);
      const replacementAmount = Number(settlement.replacementAmount);
      if (
        !Number.isFinite(amount) || amount < 0 ||
        !Number.isFinite(returnAmount) || returnAmount < 0 ||
        !Number.isFinite(replacementAmount) || replacementAmount < 0 ||
        !["in", "out", "none"].includes(direction)
      ) {
        throw new HttpsError("failed-precondition", "Invalid exchange payment settlement found while closing the day");
      }
      const expectedDifference = roundMoney(replacementAmount - returnAmount);
      const expectedDirection = expectedDifference > 0 ? "in" : expectedDifference < 0 ? "out" : "none";
      if (
        Math.abs(roundMoney(replacementAmount) - roundMoney(total)) > 0.01 ||
        direction !== expectedDirection ||
        Math.abs(roundMoney(amount) - Math.abs(expectedDifference)) > 0.01
      ) {
        throw new HttpsError("failed-precondition", "Exchange payment settlement does not reconcile with the exchanged values");
      }
      const method = String(settlement.method || settlement.paymentMethod || "cash").trim().toLowerCase();
      if (!PAYMENT_METHODS.has(method)) {
        throw new HttpsError("failed-precondition", "Exchange settlement has an invalid payment method");
      }
      if (direction === "in") totals[method] += amount;
      if (direction === "out") totals[method] -= amount;
      continue;
    }
    const payments = Array.isArray(sale.payments) && sale.payments.length
      ? sale.payments
      : [{ method: sale.paymentMethod || "cash", amount: total }];
    let paymentTotalCents = 0;
    for (const payment of payments) {
      const method = String(payment?.method || "").toLowerCase();
      const amount = Number(payment?.amount ?? 0);
      if (!PAYMENT_METHODS.has(method) || !Number.isFinite(amount) || amount < 0) {
        throw new HttpsError("failed-precondition", "Invalid payment data found in a sale record");
      }
      paymentTotalCents += Math.round(amount * 100);
      totals[method] += amount;
    }
    if (paymentTotalCents !== Math.round(total * 100)) {
      throw new HttpsError("failed-precondition", "Sale payment details do not match invoice total");
    }
  }
  return Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, roundMoney(value)]));
}

function sumRefundPayments(refundRows, legacyCancellationPayments = []) {
  const refunds = { total: 0, cash: 0, visa: 0, instapay: 0 };
  for (const refund of refundRows || []) {
    if (refund?.status === "reversed" || refund?.isReversed === true) continue;
    const amount = getReturnAmount(refund);
    if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("failed-precondition", "Invalid refund data found");
    // Exchange return lines are merchandise credits used inside an exchange,
    // not ordinary customer refunds. Keep them out of the Returns total; the
    // signed settlement is reported separately as exchangeDifference.
    if (
      refund.isExchange === true ||
      String(refund.type || "").toLowerCase() === "exchange" ||
      (typeof refund.exchangeId === "string" && refund.exchangeId.trim())
    ) {
      continue;
    }
    const method = String(refund.refundPaymentMethod || "cash").toLowerCase();
    if (!PAYMENT_METHODS.has(method)) throw new HttpsError("failed-precondition", "Invalid refund payment method found");
    refunds.total += amount;
    refunds[method] += amount;
  }
  for (const cancellationPayments of legacyCancellationPayments || []) {
    for (const payment of cancellationPayments) {
      const method = String(payment?.method || "").toLowerCase();
      const amount = Number(payment?.amount ?? 0);
      if (!PAYMENT_METHODS.has(method) || !Number.isFinite(amount) || amount < 0) {
        throw new HttpsError("failed-precondition", "Invalid legacy cancellation payment details");
      }
      refunds.total += amount;
      refunds[method] += amount;
    }
  }
  return Object.fromEntries(Object.entries(refunds).map(([key, value]) => [key, roundMoney(value)]));
}

function sumNonNegativeAmounts(rows, label) {
  return roundMoney((rows || []).filter((row) => !isCancelledFinancialRecord(row)).reduce((sum, row) => {
    const amount = Number(row.amount || 0);
    if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("failed-precondition", `Invalid ${label} data found`);
    return sum + amount;
  }, 0));
}

function isTransactionReversedInvoice(sale) {
  return sale?.transactionReversed === true;
}

function filterSalesCancelledOnDate(sales, cancelledSales, targetDate, getDateKey) {
  const cancelledOnTargetDate = new Set();
  for (const sale of cancelledSales || []) {
    const status = String(sale.status || "").toLowerCase();
    if (!sale.id || !["cancelled", "canceled"].includes(status)) continue;
    // A transaction reversal removes the original sale from its source business
    // date, even when the owner performs the correction on a later open date.
    if (isTransactionReversedInvoice(sale)) {
      try {
        if (getDateKey(sale) === targetDate) cancelledOnTargetDate.add(sale.id);
      } catch {
        // Keep the invoice visible when its source business date is ambiguous.
      }
      continue;
    }
    if (!sale.cancelledAt) continue;
    if (getDateKey({ createdAt: sale.cancelledAt }) === targetDate) {
      cancelledOnTargetDate.add(sale.id);
    }
  }
  return (sales || []).filter((sale) => !cancelledOnTargetDate.has(sale.id));
}


/**
 * Separate real merchandise returns from invoice-cancellation refunds.
 *
 * A same-business-day cancellation reverses a sale that is also excluded from
 * that day's sales totals. Its refund row must therefore be excluded from the
 * same day's refund totals as well; otherwise the cash settlement is reduced
 * twice (the incoming sale is removed, but its outgoing cancellation remains).
 *
 * A cancellation made on a later business day is a real cash outflow on that
 * later day and remains in cancellationRefunds, but never in merchandise
 * refunds.
 */
function isInvoiceCancellationRecord(record) {
  return Boolean(
    record &&
    typeof record === "object" &&
    (
      record.isInvoiceCancellation === true ||
      String(record.category || "").trim().toLowerCase() === "cancellation" ||
      String(record.productId || "").trim().toUpperCase() === "INVOICE_CANCELLATION"
    )
  );
}

function partitionRefundRowsForClosing(refundRows, cancelledSales, targetDate, getDateKey) {
  const sameDayCancelledInvoiceIds = new Set();

  for (const sale of cancelledSales || []) {
    const status = String(sale?.status || "").toLowerCase();
    if (!sale?.id || !["cancelled", "canceled"].includes(status) || !sale.cancelledAt) {
      continue;
    }

    try {
      const originalSaleDate = getDateKey(sale);
      const cancellationDate = getDateKey({ createdAt: sale.cancelledAt });
      if (originalSaleDate === targetDate && cancellationDate === targetDate) {
        sameDayCancelledInvoiceIds.add(sale.id);
      }
    } catch {
      // Fail conservatively: if either date cannot be proven to be the same day,
      // keep the cancellation refund as a separate cash outflow for reconciliation.
    }
  }

  const merchandiseRefunds = [];
  const cancellationRefunds = [];

  for (const refund of refundRows || []) {
    if (refund?.status === "reversed" || refund?.isReversed === true) continue;
    if (isInvoiceCancellationRecord(refund)) {
      if (refund.invoiceDocId && sameDayCancelledInvoiceIds.has(refund.invoiceDocId)) {
        continue;
      }
      cancellationRefunds.push(refund);
    } else {
      merchandiseRefunds.push(refund);
    }
  }

  return {
    merchandiseRefunds,
    cancellationRefunds,
    sameDayCancelledInvoiceIds,
  };
}

function calculateClosingBalances({ sales, refunds, cancellationRefunds, expenses, loans, bonuses, branchDailyTargets }) {
  const salesRows = sales || [];
  const salesPayments = sumSalesPayments(salesRows);
  const refundPayments = sumRefundPayments(refunds);
  const cancellationRefundPayments = sumRefundPayments(cancellationRefunds);
  const totalExpenses = sumNonNegativeAmounts(expenses, "expense");
  const totalLoans = sumNonNegativeAmounts(loans, "loan");
  const totalBonuses = sumNonNegativeAmounts(bonuses, "bonus");
  const totalBranchDailyTargets = sumNonNegativeAmounts(branchDailyTargets, "branch daily bonus");
  const ordinarySalesRows = salesRows.filter((sale) => !isExchangeReplacementSale(sale));
  const ordinarySalesTotal = roundMoney(ordinarySalesRows.reduce((sum, sale) => sum + Number(sale.total || 0), 0));
  const exchangeIds = new Set();
  let anonymousExchangeCount = 0;
  const countedExchangeIds = new Set();
  salesRows.forEach((sale) => {
    if (!isExchangeReplacementSale(sale)) return;
    const exchangeId = String(sale.exchangeId || sale.id || "").trim();
    if (exchangeId) {
      if (!countedExchangeIds.has(exchangeId)) {
        countedExchangeIds.add(exchangeId);
        exchangeIds.add(exchangeId);
      }
    } else {
      anonymousExchangeCount += 1;
    }
  });
  // sumSalesPayments validates the settlement fields and already applies the
  // same signed amount to the relevant tender. This value is display/audit only
  // and must not be added to expected balances a second time.
  const exchangeDifferenceIds = new Set();
  const exchangeDifference = roundMoney(salesRows.reduce((sum, sale) => {
    if (!isExchangeReplacementSale(sale)) return sum;
    const exchangeId = String(sale.exchangeId || sale.id || "").trim();
    if (exchangeId && exchangeDifferenceIds.has(exchangeId)) return sum;
    if (exchangeId) exchangeDifferenceIds.add(exchangeId);
    const settlement = getExchangeSettlement(sale);
    if (!settlement || typeof settlement !== "object" || Array.isArray(settlement)) return sum;
    const direction = String(settlement.cashDirection || "none").toLowerCase();
    const amount = Number(settlement.cashAmount ?? 0);
    return sum + (direction === "in" ? amount : direction === "out" ? -amount : 0);
  }, 0));
  const totalSales = roundMoney(ordinarySalesTotal + exchangeDifference);
  return {
    salesPayments,
    refunds: refundPayments,
    exchangeDifference,
    cancellationRefunds: cancellationRefundPayments,
    totalSales,
    invoices: ordinarySalesRows.length,
    exchangeCount: exchangeIds.size + anonymousExchangeCount,
    totalExpenses,
    totalLoans,
    totalBonuses,
    totalBranchDailyTargets,
    expectedCash: roundMoney(salesPayments.cash - refundPayments.cash - cancellationRefundPayments.cash - totalExpenses - totalLoans - totalBonuses - totalBranchDailyTargets),
    expectedVisa: roundMoney(salesPayments.visa - refundPayments.visa - cancellationRefundPayments.visa),
    expectedInstapay: roundMoney(salesPayments.instapay - refundPayments.instapay - cancellationRefundPayments.instapay),
  };
}

module.exports = {
  roundMoney,
  sumSalesPayments,
  sumRefundPayments,
  sumNonNegativeAmounts,
  filterSalesCancelledOnDate,
  isTransactionReversedInvoice,
  partitionRefundRowsForClosing,
  isInvoiceCancellationRecord,
  calculateClosingBalances,
};
