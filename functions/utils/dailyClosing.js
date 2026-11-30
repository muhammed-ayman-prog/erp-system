const { HttpsError } = require("firebase-functions/v2/https");

const PAYMENT_METHODS = new Set(["cash", "visa", "instapay"]);
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function sumSalesPayments(sales) {
  const totals = { cash: 0, visa: 0, instapay: 0 };
  for (const sale of sales || []) {
    const total = Number(sale.total ?? 0);
    if (!Number.isFinite(total) || total < 0) {
      throw new HttpsError("failed-precondition", "Invalid invoice total found while closing the day");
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
    const price = Number(refund.price || 0);
    const quantity = Number(refund.quantity || 1);
    const amount = String(refund.type || "").toLowerCase() === "refund" ? price : price * quantity;
    if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("failed-precondition", "Invalid refund data found");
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
  return roundMoney((rows || []).reduce((sum, row) => {
    const amount = Number(row.amount || 0);
    if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("failed-precondition", `Invalid ${label} data found`);
    return sum + amount;
  }, 0));
}

function filterSalesCancelledOnDate(sales, cancelledSales, targetDate, getDateKey) {
  const cancelledOnTargetDate = new Set();
  for (const sale of cancelledSales || []) {
    const status = String(sale.status || "").toLowerCase();
    if (!sale.id || !["cancelled", "canceled"].includes(status) || !sale.cancelledAt) continue;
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
  const salesPayments = sumSalesPayments(sales);
  const refundPayments = sumRefundPayments(refunds);
  const cancellationRefundPayments = sumRefundPayments(cancellationRefunds);
  const totalExpenses = sumNonNegativeAmounts(expenses, "expense");
  const totalLoans = sumNonNegativeAmounts(loans, "loan");
  const totalBonuses = sumNonNegativeAmounts(bonuses, "bonus");
  const totalBranchDailyTargets = sumNonNegativeAmounts(branchDailyTargets, "branch daily target");
  const totalSales = roundMoney((sales || []).reduce((sum, sale) => sum + Number(sale.total || 0), 0));
  return {
    salesPayments,
    refunds: refundPayments,
    cancellationRefunds: cancellationRefundPayments,
    totalSales,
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
  partitionRefundRowsForClosing,
  isInvoiceCancellationRecord,
  calculateClosingBalances,
};
