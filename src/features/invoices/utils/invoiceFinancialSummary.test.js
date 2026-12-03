import test from "node:test";
import assert from "node:assert/strict";
import { buildInvoiceFinancialSummary } from "./invoiceFinancialSummary.js";

test("consolidates sales, ordinary refunds and exchange settlement without double counting", () => {
  const summary = buildInvoiceFinancialSummary({
    salesTotal: 900,
    refundTotal: 700,
    netRevenue: 200,
    exchangeCount: 3,
    cashSales: 600,
    visaSales: 200,
    instapaySales: 100,
    refundCash: 700,
    refundVisa: 0,
    refundInstapay: 0,
    exchangeReturnCredit: 700,
    exchangeReplacementValue: 800,
    exchangeCashIn: 200,
    exchangeCashOut: 100,
    exchangeNetAmount: 100,
    exchangeCashInByMethod: { cash: 200, visa: 0, instapay: 0 },
    exchangeCashOutByMethod: { cash: 100, visa: 0, instapay: 0 },
  });

  assert.deepEqual(summary.paymentRows.map((row) => row.ordinarySales), [500, 200, 100]);
  assert.deepEqual(summary.paymentRows.map((row) => row.netMovement), [-100, 200, 100]);
  assert.equal(summary.paymentTotals.ordinarySales, 800);
  assert.equal(summary.paymentTotals.ordinaryRefunds, 700);
  assert.equal(summary.paymentTotals.exchangeCollected, 200);
  assert.equal(summary.paymentTotals.exchangeRefunded, 100);
  assert.equal(summary.paymentTotals.netMovement, 200);
  assert.equal(summary.highlights.netRevenue, 200);
});

test("handles legacy exchange summaries with no method breakdown as cash", () => {
  const summary = buildInvoiceFinancialSummary({
    salesTotal: 300,
    refundTotal: 0,
    netRevenue: 300,
    cashSales: 300,
    visaSales: 0,
    instapaySales: 0,
    exchangeCashIn: 50,
    exchangeCashOut: 0,
    exchangeCashInByMethod: { cash: 50 },
    exchangeCashOutByMethod: {},
  });

  assert.equal(summary.paymentRows[0].ordinarySales, 250);
  assert.equal(summary.paymentRows[0].exchangeCollected, 50);
  assert.equal(summary.paymentTotals.netMovement, 300);
});

test("supports non-cash collection and refund without changing other methods", () => {
  const summary = buildInvoiceFinancialSummary({
    cashSales: 100,
    visaSales: 250,
    instapaySales: 80,
    refundCash: 0,
    refundVisa: 0,
    refundInstapay: 0,
    exchangeCashInByMethod: { cash: 0, visa: 150, instapay: 0 },
    exchangeCashOutByMethod: { cash: 0, visa: 0, instapay: 80 },
  });

  assert.equal(summary.paymentRows[0].netMovement, 100);
  assert.equal(summary.paymentRows[1].ordinarySales, 100);
  assert.equal(summary.paymentRows[1].exchangeCollected, 150);
  assert.equal(summary.paymentRows[1].netMovement, 250);
  assert.equal(summary.paymentRows[2].ordinarySales, 160);
  assert.equal(summary.paymentRows[2].exchangeRefunded, 80);
  assert.equal(summary.paymentRows[2].netMovement, 80);
  assert.equal(summary.paymentTotals.netMovement, 430);
});
