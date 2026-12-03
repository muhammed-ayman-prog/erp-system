const PAYMENT_METHODS = ["cash", "visa", "instapay"];

const readAmount = (value) => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

/**
 * Builds a display-only invoice financial summary.
 *
 * `cashSales` / `visaSales` / `instapaySales` already include the net effect
 * of exchange settlements. Reverse that net effect to expose ordinary sales
 * separately, then show exchange collection/refund as their own columns.
 * This keeps the table reconcilable without counting exchange cash twice.
 */
export function buildInvoiceFinancialSummary(totals = {}) {
  const collectedByMethod = totals.exchangeCashInByMethod || {};
  const refundedByMethod = totals.exchangeCashOutByMethod || {};
  const salesByMethod = {
    cash: readAmount(totals.cashSales),
    visa: readAmount(totals.visaSales),
    instapay: readAmount(totals.instapaySales),
  };
  const refundsByMethod = {
    cash: readAmount(totals.refundCash),
    visa: readAmount(totals.refundVisa),
    instapay: readAmount(totals.refundInstapay),
  };

  const paymentRows = PAYMENT_METHODS.map((method) => {
    const exchangeCollected = readAmount(collectedByMethod[method]);
    const exchangeRefunded = readAmount(refundedByMethod[method]);
    const ordinarySales =
      salesByMethod[method] - exchangeCollected + exchangeRefunded;
    const ordinaryRefunds = refundsByMethod[method];

    return {
      method,
      ordinarySales,
      ordinaryRefunds,
      exchangeCollected,
      exchangeRefunded,
      netMovement:
        ordinarySales - ordinaryRefunds + exchangeCollected - exchangeRefunded,
    };
  });

  const paymentTotals = paymentRows.reduce(
    (sum, row) => ({
      ordinarySales: sum.ordinarySales + row.ordinarySales,
      ordinaryRefunds: sum.ordinaryRefunds + row.ordinaryRefunds,
      exchangeCollected: sum.exchangeCollected + row.exchangeCollected,
      exchangeRefunded: sum.exchangeRefunded + row.exchangeRefunded,
      netMovement: sum.netMovement + row.netMovement,
    }),
    {
      ordinarySales: 0,
      ordinaryRefunds: 0,
      exchangeCollected: 0,
      exchangeRefunded: 0,
      netMovement: 0,
    }
  );

  return {
    highlights: {
      salesTotal: readAmount(totals.salesTotal),
      refundTotal: readAmount(totals.refundTotal),
      netRevenue: readAmount(totals.netRevenue),
      exchangeCount: readAmount(totals.exchangeCount),
    },
    exchange: {
      returnCredit: readAmount(totals.exchangeReturnCredit),
      replacementValue: readAmount(totals.exchangeReplacementValue),
      collected: readAmount(totals.exchangeCashIn),
      refunded: readAmount(totals.exchangeCashOut),
      netDifference: readAmount(totals.exchangeNetAmount),
    },
    paymentRows,
    paymentTotals,
  };
}

export const INVOICE_PAYMENT_METHODS = PAYMENT_METHODS;
