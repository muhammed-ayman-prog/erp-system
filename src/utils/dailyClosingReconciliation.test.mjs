import test from "node:test";
import assert from "node:assert/strict";
import { getDailyClosingReconciliation } from "./dailyClosingReconciliation.mjs";

test("sums actual and expected balances across all recorded payment methods", () => {
  const result = getDailyClosingReconciliation({
    expectedCash: 600,
    actualCash: 600,
    difference: 0,
    expectedVisa: 5650,
    actualVisa: 5650,
    visaDifference: 0,
    expectedInstapay: 1200,
    actualInstapay: 1200,
    instapayDifference: 0,
  });

  assert.equal(result.expectedTotal, 7450);
  assert.equal(result.actualTotal, 7450);
  assert.equal(result.grossDifference, 0);
  assert.equal(result.status, "matched");
});

test("does not mark the full closing matched when Visa or InstaPay differs", () => {
  const result = getDailyClosingReconciliation({
    expectedCash: 600,
    actualCash: 600,
    difference: 0,
    expectedVisa: 5650,
    actualVisa: 5550,
    visaDifference: -100,
    expectedInstapay: 1200,
    actualInstapay: 1200,
    instapayDifference: 0,
  });

  assert.equal(result.status, "short");
  assert.equal(result.allMatched, false);
  assert.equal(result.grossDifference, 100);
});

test("reports a mixed discrepancy when one tender is over and another is short", () => {
  const result = getDailyClosingReconciliation({
    expectedCash: 600,
    actualCash: 650,
    difference: 50,
    expectedVisa: 5650,
    actualVisa: 5550,
    visaDifference: -100,
  });

  assert.equal(result.status, "mixed");
  assert.equal(result.netDifference, -50);
  assert.equal(result.grossDifference, 150);
});

test("supports legacy cash-only daily closings", () => {
  const result = getDailyClosingReconciliation({
    expectedCash: 800,
    actualCash: 750,
    difference: -50,
  });

  assert.equal(result.tenders.length, 1);
  assert.equal(result.actualTotal, 750);
  assert.equal(result.status, "short");
});

test("falls back to expected/actual subtraction when a stored tender difference is absent", () => {
  const result = getDailyClosingReconciliation({
    expectedCash: 100,
    actualCash: 100,
    expectedVisa: 400,
    actualVisa: 450,
  });

  assert.equal(result.tenders[1].difference, 50);
  assert.equal(result.status, "over");
});
