import test from "node:test";
import assert from "node:assert/strict";
import { mergeBonusTableRows, filterBonusTableRows } from "./bonusTableRows.mjs";

test("merges employee and branch shift bonuses into one display list without changing source records", () => {
  const employee = { id: "e1", employeeName: "Sara", branchId: "b1", amount: 50, businessDate: "2026-12-02" };
  const branch = { id: "b2", branchId: "b1", amount: 100, businessDate: "2026-12-02" };
  const rows = mergeBonusTableRows([employee], [branch]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].recordType, "employee");
  assert.equal(rows[0].employeeName, "Sara");
  assert.equal(rows[0].record, employee);
  assert.equal(rows[1].recordType, "branch");
  assert.equal(rows[1].employeeName, "");
  assert.equal(rows[1].record, branch);
  assert.notEqual(rows[0].id, rows[1].id);
});

test("filters the same combined list by employee or branch bonus", () => {
  const rows = mergeBonusTableRows(
    [{ id: "e1", employeeName: "Sara", amount: 50 }],
    [{ id: "b1", amount: 100 }]
  );

  assert.equal(filterBonusTableRows(rows, "all").length, 2);
  assert.equal(filterBonusTableRows(rows, "employee").length, 1);
  assert.equal(filterBonusTableRows(rows, "employee")[0].recordType, "employee");
  assert.equal(filterBonusTableRows(rows, "branch").length, 1);
  assert.equal(filterBonusTableRows(rows, "branch")[0].recordType, "branch");
});

test("handles missing collections as empty lists", () => {
  assert.deepEqual(mergeBonusTableRows(), []);
  assert.deepEqual(filterBonusTableRows([], "branch"), []);
});
