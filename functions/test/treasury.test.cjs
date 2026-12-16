const test = require("node:test");
const assert = require("node:assert/strict");
const {
  canonicalTreasuryDate,
  buildDailyClosingMovement,
  buildDailyClosingReversal,
  buildExpenseDeltas,
  buildTransferDeltas,
  reverseMovementDeltas,
  treasuryMonthKey,
  mergeTreasuryMonthlySummary,
  sumMovementDeltas,
} = require("../utils/treasury");

test("canonicalizes legacy unpadded daily-closing dates for chronological queries", () => {
  assert.equal(canonicalTreasuryDate("2026-12-1"), "2026-12-01");
  assert.equal(canonicalTreasuryDate("2026-12-31"), "2026-12-31");
  assert.throws(() => canonicalTreasuryDate("2026-02-30"), /valid calendar date/);
});

test("daily closing movement uses only the final actual amounts", () => {
  const movement = buildDailyClosingMovement({
    closingId: "closing-1",
    closingData: {
      branchId: "rehab",
      branchName: "El Rehab",
      businessDate: "2026-12-1",
      actualCash: 2000,
      actualVisa: 1000,
      actualInstapay: 750.5,
      createdBy: "Owner",
    },
  });
  assert.equal(movement.businessDate, "2026-12-01");
  assert.equal(movement.cashDelta, 2000);
  assert.equal(movement.visaDelta, 1000);
  assert.equal(movement.instapayDelta, 750.5);
  assert.equal(movement.amount, 3750.5);
  assert.equal(movement.sourceType, "daily_closing");
});

test("general expenses deduct from only the selected account", () => {
  assert.deepEqual(buildExpenseDeltas("cash", 125), {
    cashDelta: -125,
    visaDelta: 0,
    instapayDelta: 0,
  });
  assert.deepEqual(buildExpenseDeltas("instapay", 90), {
    cashDelta: 0,
    visaDelta: 0,
    instapayDelta: -90,
  });
  assert.throws(() => buildExpenseDeltas("bank", 100), /Unsupported treasury account/);
});

test("transfers debit one account and credit another without changing total balance", () => {
  const deltas = buildTransferDeltas("visa", "cash", 5000);
  assert.deepEqual(deltas, { cashDelta: 5000, visaDelta: -5000, instapayDelta: 0 });
  const total = deltas.cashDelta + deltas.visaDelta + deltas.instapayDelta;
  assert.equal(total, 0);
  assert.throws(() => buildTransferDeltas("cash", "cash", 10), /different/);
});

test("reversal restores the original movement balances", () => {
  const movement = { cashDelta: -450, visaDelta: 0, instapayDelta: 0 };
  const reversal = reverseMovementDeltas(movement);
  assert.deepEqual(reversal, { cashDelta: 450, visaDelta: -0, instapayDelta: -0 });
  assert.deepEqual(sumMovementDeltas([movement, reversal]), { cash: 0, visa: 0, instapay: 0 });
});


test("reopening a closed day creates an equal and opposite ledger movement", () => {
  const original = {
    id: "daily_closing_closing-1",
    ...buildDailyClosingMovement({
      closingId: "closing-1",
      closingData: {
        branchId: "rehab",
        businessDate: "2026-12-1",
        actualCash: 2000,
        actualVisa: 1000,
        actualInstapay: 500,
      },
    }),
  };
  const reversal = buildDailyClosingReversal({
    originalMovement: original,
    closingId: "closing-1",
    actor: { uid: "owner-1", name: "Owner" },
    serverTimestamp: "SERVER_TIMESTAMP",
  });
  assert.equal(reversal.cashDelta, -2000);
  assert.equal(reversal.visaDelta, -1000);
  assert.equal(reversal.instapayDelta, -500);
  assert.deepEqual(sumMovementDeltas([original, reversal]), { cash: 0, visa: 0, instapay: 0 });
});


test("monthly summary deltas aggregate by branch and business month", () => {
  assert.equal(treasuryMonthKey("2026-12-1"), "2026-12");
  const merged = mergeTreasuryMonthlySummary(
    { cashDelta: 2000, visaDelta: 1000, instapayDelta: 500 },
    { branchId: "rehab", branchName: "El Rehab", businessMonth: "2026-12" },
    { cashDelta: -250, visaDelta: 0, instapayDelta: 100 }
  );
  assert.deepEqual(merged, {
    branchId: "rehab",
    branchName: "El Rehab",
    businessMonth: "2026-12",
    cashDelta: 1750,
    visaDelta: 1000,
    instapayDelta: 600,
  });
});
