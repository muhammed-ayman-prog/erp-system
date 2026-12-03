import test from "node:test";
import assert from "node:assert/strict";
import { summarizeSalesKpis } from "./exchangeRecords.js";

test("sales KPIs count ordinary invoices once and add only the signed exchange difference", () => {
  const summary = summarizeSalesKpis([
    { id: "sale-400", total: 400, paymentMethod: "cash" },
    {
      id: "replacement-600",
      exchangeId: "exchange-1",
      isExchangeReplacement: true,
      total: 600,
      paymentMethod: "exchange",
      exchangeSettlement: {
        returnAmount: 400,
        replacementAmount: 600,
        cashDirection: "in",
        cashAmount: 200,
        method: "cash",
      },
    },
    { id: "sale-800", total: 800, paymentMethod: "cash" },
  ]);

  assert.deepEqual(summary, {
    ordinarySales: 1200,
    exchangeDifference: 200,
    totalSales: 1400,
    invoices: 2,
    exchangeCount: 1,
  });
});

test("a cheaper replacement subtracts the refunded exchange difference without counting the replacement invoice", () => {
  const summary = summarizeSalesKpis([
    { id: "sale-400", total: 400 },
    {
      id: "replacement-300",
      exchangeId: "exchange-2",
      saleType: "EXCHANGE_REPLACEMENT",
      total: 300,
      exchangeSettlement: {
        returnAmount: 400,
        replacementAmount: 300,
        cashDirection: "out",
        cashAmount: 100,
        method: "cash",
      },
    },
  ]);

  assert.equal(summary.ordinarySales, 400);
  assert.equal(summary.exchangeDifference, -100);
  assert.equal(summary.totalSales, 300);
  assert.equal(summary.invoices, 1);
  assert.equal(summary.exchangeCount, 1);
});

test("multiple replacement documents for one exchange count as one exchange operation", () => {
  const summary = summarizeSalesKpis([
    { id: "ordinary", total: 100 },
    { id: "replacement-a", exchangeId: "exchange-3", saleType: "EXCHANGE_REPLACEMENT", exchangeSettlement: { returnAmount: 50, replacementAmount: 75, cashDirection: "in", cashAmount: 25 } },
    { id: "replacement-b", exchangeId: "exchange-3", saleType: "EXCHANGE_REPLACEMENT", exchangeSettlement: { returnAmount: 50, replacementAmount: 75, cashDirection: "in", cashAmount: 25 } },
  ]);

  assert.equal(summary.invoices, 1);
  assert.equal(summary.exchangeCount, 1);
});
