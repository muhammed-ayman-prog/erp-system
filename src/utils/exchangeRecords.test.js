import test from "node:test";
import assert from "node:assert/strict";
import {
  getExchangeSettlementAmounts,
  summarizeExchangeRecords,
} from "./exchangeRecords.js";

test("exchange settlement is attributed to the selected tender on collection", () => {
  for (const method of ["cash", "visa", "instapay"]) {
    const result = getExchangeSettlementAmounts({
      settlement: { cashDirection: "in", cashAmount: 125, method },
    });
    assert.equal(result.method, method);
    assert.equal(result.cashIn, 125);
    assert.equal(result.cashOut, 0);
    assert.equal(result.cashInByMethod[method], 125);
    assert.equal(Object.values(result.cashInByMethod).reduce((sum, amount) => sum + amount, 0), 125);
  }
});

test("exchange settlement is attributed to the selected tender on refund", () => {
  for (const method of ["cash", "visa", "instapay"]) {
    const result = getExchangeSettlementAmounts({
      exchangeSettlement: { cashDirection: "out", cashAmount: 75, method },
    });
    assert.equal(result.method, method);
    assert.equal(result.cashIn, 0);
    assert.equal(result.cashOut, 75);
    assert.equal(result.cashOutByMethod[method], 75);
    assert.equal(Object.values(result.cashOutByMethod).reduce((sum, amount) => sum + amount, 0), 75);
  }
});

test("legacy exchange records without an explicit tender remain cash", () => {
  const result = getExchangeSettlementAmounts({
    settlement: { cashDirection: "in", cashAmount: 50 },
  });
  assert.equal(result.method, "cash");
  assert.deepEqual(result.cashInByMethod, { cash: 50, visa: 0, instapay: 0 });
});

test("canonical exchange summary totals each exchange once and separates collection from refund by tender", () => {
  const summary = summarizeExchangeRecords([
    { exchangeId: "ex-1", returnAmount: 200, replacementAmount: 300, settlement: { cashDirection: "in", cashAmount: 100, method: "visa" } },
    { exchangeId: "ex-2", returnAmount: 300, replacementAmount: 200, settlement: { cashDirection: "out", cashAmount: 100, method: "instapay" } },
  ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.returnCredit, 500);
  assert.equal(summary.replacementValue, 500);
  assert.equal(summary.cashInByMethod.visa, 100);
  assert.equal(summary.cashOutByMethod.instapay, 100);
  assert.equal(summary.cashInByMethod.cash, 0);
});
