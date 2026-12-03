import test from "node:test";
import assert from "node:assert/strict";
import { combineBonusRecords, summarizeBonusRecords } from "./bonusAnalytics.mjs";

test("branch shift bonus is included in the total incentive amount and transaction count", () => {
  const result = summarizeBonusRecords(
    [{ employeeId: "e1", employeeName: "Ali", amount: 50 }, { employeeId: "e2", employeeName: "Mona", amount: 75 }],
    [{ branchId: "b1", amount: 100 }],
  );
  assert.equal(result.amount, 225);
  assert.equal(result.count, 3);
  assert.equal(result.employeeAmount, 125);
  assert.equal(result.employees, 2);
  assert.equal(result.branchDailyAmount, 100);
  assert.equal(result.branchDailyCount, 1);
});

test("branch shift bonus is not allocated to employee counts or employee rankings", () => {
  const rows = combineBonusRecords(
    [{ id: "employee-bonus", employeeId: "e1", employeeName: "Ali", amount: 50 }],
    [{ id: "branch-bonus", branchId: "b1", branchName: "Branch 1", amount: 100 }],
  );
  assert.equal(rows.length, 2);
  assert.equal(rows.find((row) => row.id === "employee-bonus").bonusType, "employee");
  const branchRow = rows.find((row) => row.id === "branch-bonus");
  assert.equal(branchRow.bonusType, "branch_daily");
  assert.equal(branchRow.employeeId, null);
  assert.equal(branchRow.employeeName, null);
});

test("invalid and negative bonus amounts do not increase totals", () => {
  const result = summarizeBonusRecords([{ amount: -20 }, { amount: "bad" }, { amount: 0 }], [{ amount: 30 }]);
  assert.equal(result.amount, 30);
});

test("cancelled employee and branch incentives remain excluded from active totals", () => {
  const result = summarizeBonusRecords(
    [
      { employeeId: "e1", amount: 100 },
      { employeeId: "e2", amount: 50, status: "cancelled", isCancelled: true },
    ],
    [
      { branchId: "b1", amount: 75 },
      { branchId: "b2", amount: 200, cancelledAt: { seconds: 1 } },
    ],
  );
  assert.equal(result.amount, 175);
  assert.equal(result.count, 2);
  assert.equal(result.employeeCount, 1);
  assert.equal(result.branchDailyCount, 1);
});
