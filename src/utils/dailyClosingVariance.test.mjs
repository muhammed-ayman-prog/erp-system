import test from "node:test";
import assert from "node:assert/strict";
import { getClosingVarianceView, getDailyClosingHistoryStats } from "./dailyClosingVariance.mjs";

const base = {
  expectedCash: 500,
  actualCash: 500,
  difference: 0,
  expectedVisa: 4500,
  actualVisa: 4500,
  visaDifference: 0,
  expectedInstapay: 800,
  actualInstapay: 800,
  instapayDifference: 0,
};

test("matched closing is represented by the matched label", () => {
  assert.deepEqual(getClosingVarianceView(base), { status: "matched", amount: 0, breakdown: [] });
});

test("surplus across more than one payment method is summed and remains positive", () => {
  const view = getClosingVarianceView({
    ...base,
    actualCash: 550,
    difference: 50,
    actualVisa: 4550,
    visaDifference: 50,
  });
  assert.equal(view.status, "over");
  assert.equal(view.amount, 100);
  assert.equal(view.breakdown.length, 2);
});

test("shortage across payment methods is summed and remains negative", () => {
  const view = getClosingVarianceView({
    ...base,
    actualCash: 450,
    difference: -50,
    actualVisa: 4450,
    visaDifference: -50,
  });
  assert.equal(view.status, "short");
  assert.equal(view.amount, -100);
});

test("mixed tender differences are not netted even when their net is zero", () => {
  const view = getClosingVarianceView({
    ...base,
    actualCash: 600,
    difference: 100,
    actualVisa: 4400,
    visaDifference: -100,
  });
  assert.equal(view.status, "mixed");
  assert.equal(view.amount, null);
  assert.deepEqual(view.breakdown.map((tender) => tender.difference), [100, -100]);
});

test("reopened-only day has no current shortage or surplus value", () => {
  assert.deepEqual(getClosingVarianceView({ ...base, isReopenedOnly: true }), {
    status: "reopened",
    amount: null,
    breakdown: [],
  });
});

test("summary cards count active closings in mutually-exclusive buckets", () => {
  const stats = getDailyClosingHistoryStats([
    { ...base, id: "matched" },
    { ...base, id: "over", actualCash: 600, difference: 100 },
    { ...base, id: "short", actualCash: 400, difference: -100 },
    { ...base, id: "mixed", actualCash: 600, difference: 100, actualVisa: 4400, visaDifference: -100 },
    { ...base, id: "reopened", isReopenedOnly: true },
  ]);

  assert.deepEqual(stats, { total: 4, matched: 1, over: 1, shortage: 1, mixed: 1 });
  assert.equal(stats.matched + stats.over + stats.shortage + stats.mixed, stats.total);
});
