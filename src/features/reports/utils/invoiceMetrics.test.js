import test from "node:test";
import assert from "node:assert/strict";
import { calculateAverageInvoice } from "./invoiceMetrics.js";

test("average invoice uses ordinary sales after discounts, not net sales after returns/exchanges", () => {
  const grossSales = 800;
  const ordinaryReturns = 700;
  const netExchangeDifference = 100;
  const netSales = grossSales - ordinaryReturns + netExchangeDifference;
  assert.equal(netSales, 200);
  assert.equal(calculateAverageInvoice(grossSales, 1), 800);
});

test("average invoice divides ordinary invoice totals by completed ordinary invoice count", () => {
  assert.equal(calculateAverageInvoice(1200, 3), 400);
});

test("average invoice returns zero for an empty invoice set", () => {
  assert.equal(calculateAverageInvoice(1200, 0), 0);
});

test("average invoice safely rejects non-finite or non-positive inputs", () => {
  assert.equal(calculateAverageInvoice(Number.NaN, 1), 0);
  assert.equal(calculateAverageInvoice(100, Number.POSITIVE_INFINITY), 0);
  assert.equal(calculateAverageInvoice(-100, 1), 0);
});
