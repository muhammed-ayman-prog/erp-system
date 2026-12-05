import test from "node:test";
import assert from "node:assert/strict";
import { buildPaymentMethodsSummary } from "./paymentMethodSummary.js";
import { buildReportsModel } from "./reportAnalytics.js";

test("payment report reconciles ordinary split payments and exchange collections/refunds by tender", () => {
  const result = buildPaymentMethodsSummary(
    [
      { id: "sale-1", total: 800, payments: [
        { method: "cash", amount: 500 },
        { method: "visa", amount: 200 },
        { method: "instapay", amount: 100 },
      ] },
      // A replacement invoice is operational/audit data, not a second ordinary sale.
      { id: "replacement-1", saleType: "EXCHANGE_REPLACEMENT", total: 300, paymentMethod: "exchange" },
    ],
    [
      { id: "return-1", price: 200, refundPaymentMethod: "cash" },
      // Exchange merchandise credit must not be treated as a payment refund.
      { id: "exchange-return-1", price: 300, isExchange: true, type: "exchange" },
    ],
    [
      { exchangeId: "ex-in", cashInByMethod: { cash: 0, visa: 100, instapay: 0 }, cashOutByMethod: { cash: 0, visa: 0, instapay: 0 } },
      { exchangeId: "ex-out", cashInByMethod: { cash: 0, visa: 0, instapay: 0 }, cashOutByMethod: { cash: 0, visa: 0, instapay: 50 } },
    ]
  );

  const byMethod = Object.fromEntries(result.rows.map((row) => [row.key, row]));
  assert.equal(byMethod.cash.ordinarySales, 500);
  assert.equal(byMethod.cash.ordinaryRefunds, 200);
  assert.equal(byMethod.visa.ordinarySales, 200);
  assert.equal(byMethod.visa.exchangeCollected, 100);
  assert.equal(byMethod.instapay.exchangeRefunded, 50);
  assert.equal(byMethod.cash.exchangeRefunded, 0);
  assert.equal(result.totalCollected, 900);
  assert.equal(result.totalRefunded, 250);
  assert.equal(result.net, 650);
});

test("legacy exchange settlement without a tender is reported as cash", () => {
  const result = buildPaymentMethodsSummary(
    [],
    [],
    [{ exchangeId: "legacy", settlement: { cashDirection: "in", cashAmount: 40 } }]
  );
  const byMethod = Object.fromEntries(result.rows.map((row) => [row.key, row]));
  assert.equal(byMethod.cash.exchangeCollected, 40);
  assert.equal(byMethod.visa.exchangeCollected, 0);
  assert.equal(byMethod.instapay.exchangeCollected, 0);
});


test("linked replacement sales keep their chosen exchange tender when canonical exchange data is unavailable", () => {
  const result = buildPaymentMethodsSummary(
    [
      { id: "ordinary", total: 200, paymentMethod: "cash" },
      {
        id: "replacement-sale",
        saleType: "EXCHANGE_REPLACEMENT",
        total: 100,
        paymentMethod: "exchange",
        exchangeSettlement: { cashDirection: "out", cashAmount: 50, returnAmount: 150, replacementAmount: 100, method: "visa" },
      },
    ],
    [],
    [
      {
        id: "replacement-sale",
        saleType: "EXCHANGE_REPLACEMENT",
        total: 100,
        paymentMethod: "exchange",
        exchangeSettlement: { cashDirection: "out", cashAmount: 50, returnAmount: 150, replacementAmount: 100, method: "visa" },
      },
      { exchangeId: "legacy-exchange", settlement: { cashDirection: "in", cashAmount: 75, method: "instapay" } },
    ]
  );
  const byMethod = Object.fromEntries(result.rows.map((row) => [row.key, row]));
  assert.equal(byMethod.cash.ordinarySales, 200);
  assert.equal(byMethod.visa.exchangeRefunded, 50);
  assert.equal(byMethod.instapay.exchangeCollected, 75);
});


test("report summary uses the same total sales, net sales and ordinary invoice count as invoice and closing summaries", () => {
  const model = buildReportsModel({
    branches: [{ id: "TEST", name: "TEST" }],
    products: [],
    sales: [
      { id: "sale-400", branchId: "TEST", branchName: "TEST", businessDate: "2026-12-03", createdAt: "2026-12-03T06:00:00.000Z", total: 400, paymentMethod: "cash", payments: [{ method: "cash", amount: 400 }] },
      {
        id: "replacement-600",
        exchangeId: "exchange-1",
        isExchangeReplacement: true,
        saleType: "EXCHANGE_REPLACEMENT",
        branchId: "TEST",
        branchName: "TEST",
        businessDate: "2026-12-03",
        createdAt: "2026-12-03T07:00:00.000Z",
        total: 600,
        paymentMethod: "exchange",
        payments: [],
        exchangeSettlement: { returnAmount: 400, replacementAmount: 600, cashDirection: "in", cashAmount: 200, method: "cash" },
      },
      { id: "sale-800", branchId: "TEST", branchName: "TEST", businessDate: "2026-12-03", createdAt: "2026-12-03T08:00:00.000Z", total: 800, paymentMethod: "cash", payments: [{ method: "cash", amount: 800 }] },
    ],
    returns: [{ id: "refund-400", branchId: "TEST", branchName: "TEST", businessDate: "2026-12-03", refundDate: "2026-12-03", createdAt: "2026-12-03T09:00:00.000Z", amount: 400, priceBasis: "line_total", quantity: 1, refundPaymentMethod: "cash", invoiceDocId: "sale-800" }],
    exchanges: [{ id: "exchange-1", exchangeId: "exchange-1", branchId: "TEST", branchName: "TEST", businessDate: "2026-12-03", createdAt: "2026-12-03T07:00:00.000Z", returnAmount: 400, replacementAmount: 600, settlement: { cashDirection: "in", cashAmount: 200, method: "cash" } }],
    expenses: [], loans: [], bonuses: [], branchDailyTargets: [], purchases: [], stock: [], inventory: [], adjustments: [], dailyClosings: [], monthlyTargets: [], monthlyEmployeeTargets: [], logs: [],
  }, { from: "2026-12-03", to: "2026-12-03" });

  assert.equal(model.summary.grossSales, 1200);
  assert.equal(model.summary.totalSales, 1400);
  assert.equal(model.summary.returns, 400);
  assert.equal(model.summary.exchangeNetSales, 200);
  assert.equal(model.summary.netSales, 1000);
  assert.equal(model.summary.invoices, 2);
  assert.equal(model.summary.exchangeCount, 1);
  assert.equal(model.summary.averageInvoice, 600);
});

test("reports exclude reversed sale and refund records from financial totals", () => {
  const model = buildReportsModel({
    branches: [{ id: "REHAB", name: "El Rehab" }],
    products: [],
    sales: [
      { id: "wrong-sale", branchId: "REHAB", branchName: "El Rehab", status: "cancelled", transactionReversed: true, businessDate: "2026-12-05", total: 1250, payments: [{ method: "visa", amount: 1250 }] },
      { id: "valid-sale", branchId: "REHAB", branchName: "El Rehab", status: "completed", businessDate: "2026-12-05", total: 800, payments: [{ method: "cash", amount: 800 }] },
    ],
    returns: [
      { id: "wrong-refund", branchId: "REHAB", status: "reversed", isReversed: true, businessDate: "2026-12-05", amount: 1250, refundPaymentMethod: "visa" },
    ],
    exchanges: [], expenses: [], loans: [], bonuses: [], branchDailyTargets: [], purchases: [],
    stock: [], inventory: [], adjustments: [], dailyClosings: [], monthlyTargets: [], monthlyEmployeeTargets: [], logs: [],
  }, { from: "2026-12-05", to: "2026-12-05" });

  assert.equal(model.summary.grossSales, 800);
  assert.equal(model.summary.returns, 0);
  assert.equal(model.summary.netSales, 800);
  assert.equal(model.summary.invoices, 1);
  assert.equal(model.records.returns.length, 0);
});
