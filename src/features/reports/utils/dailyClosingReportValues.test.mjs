import test from "node:test";
import assert from "node:assert/strict";
import { getDailyClosingReportPaymentAmounts } from "./dailyClosingReportValues.mjs";

test("reads the actual cash, Visa and InstaPay values saved by createDailyClosing", () => {
  const values = getDailyClosingReportPaymentAmounts({
    actualCash: 1250,
    actualVisa: 2400,
    actualInstapay: 875,
    // Expected and sales totals are deliberately different: they must not be displayed.
    expectedCash: 1100,
    expectedVisa: 2300,
    expectedInstapay: 800,
    cashSales: 1050,
    visaSales: 2200,
    instapaySales: 750,
  });

  assert.deepEqual(values, { cash: 1250, visa: 2400, instapay: 875 });
});

test("supports legacy payment field names", () => {
  assert.deepEqual(
    getDailyClosingReportPaymentAmounts({ cashTotal: 100, visa: 200, instapayTotal: 300 }),
    { cash: 100, visa: 200, instapay: 300 }
  );
});

test("preserves real zero values and defaults only missing values to zero", () => {
  assert.deepEqual(
    getDailyClosingReportPaymentAmounts({ actualCash: 0, actualVisa: null }),
    { cash: 0, visa: 0, instapay: 0 }
  );
});
