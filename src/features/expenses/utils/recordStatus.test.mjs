import test from "node:test";
import assert from "node:assert/strict";
import { getCancellationDetails, isActiveFinancialRecord, isCancelledFinancialRecord } from "./recordStatus.mjs";

test("ordinary financial records remain active", () => {
  assert.equal(isActiveFinancialRecord({ amount: 100, businessDate: "2026-12-02" }), true);
});

test("soft-cancelled records are identified by canonical status and metadata", () => {
  for (const row of [
    { status: "cancelled" },
    { status: "canceled" },
    { isCancelled: true },
    { cancelled: true },
    { cancelledAt: { seconds: 1 } },
  ]) {
    assert.equal(isCancelledFinancialRecord(row), true);
    assert.equal(isActiveFinancialRecord(row), false);
  }
});


test("cancellation details include actor and reason for the retained history row", () => {
  const details = getCancellationDetails({
    status: "cancelled",
    cancelledByName: "Branch Manager",
    cancellationReason: "Wrong amount",
  }, "en");
  assert.match(details, /By: Branch Manager/);
  assert.match(details, /Reason: Wrong amount/);
});
