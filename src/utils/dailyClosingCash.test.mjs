import test from "node:test";
import assert from "node:assert/strict";
import { sumDailyClosingActualCash } from "./dailyClosingCash.mjs";

test("sums only actual cash from final closings", () => {
  const rows = [
    { id: "a1", branchId: "branch-a", businessDate: "2026-12-01", status: "closed", actualCash: 120.5 },
    { id: "a2", branchId: "branch-a", businessDate: "2026-12-02", status: "closed", actualCash: 80 },
    { id: "b1", branchId: "branch-b", businessDate: "2026-12-01", status: "closed", actualCash: 50 },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 250.5);
});

test("excludes reopened and non-final closing records", () => {
  const rows = [
    { id: "closed", branchId: "a", businessDate: "2026-12-01", status: "closed", actualCash: 100 },
    { id: "reopened", branchId: "a", businessDate: "2026-12-02", status: "reopened", actualCash: 500 },
    { id: "pending", branchId: "a", businessDate: "2026-12-03", status: "pending", actualCash: 700 },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 100);
});

test("keeps only latest final record for a branch and business date", () => {
  const rows = [
    { id: "old", branchId: "a", businessDate: "2026-12-01", status: "closed", actualCash: 100, createdAt: "2026-12-01T18:00:00Z" },
    { id: "new", branchId: "a", businessDate: "2026-12-01", status: "closed", actualCash: 125, createdAt: "2026-12-01T21:00:00Z" },
    { id: "other", branchId: "b", businessDate: "2026-12-01", status: "closed", actualCash: 75, createdAt: "2026-12-01T20:00:00Z" },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 200);
});

test("uses actualCash only and does not infer from expected cash or other tenders", () => {
  const rows = [
    { id: "a", branchId: "a", businessDate: "2026-12-01", status: "closed", actualCash: 100, expectedCash: 80, actualVisa: 900, actualInstapay: 600 },
    { id: "b", branchId: "a", businessDate: "2026-12-02", status: "closed", actualCash: 50, expectedCash: 1000, actualVisa: 1000, actualInstapay: 1000 },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 150);
});

test("ignores missing, invalid, and negative actual cash, while allowing zero", () => {
  const rows = [
    { id: "zero", branchId: "a", businessDate: "2026-12-01", status: "closed", actualCash: 0 },
    { id: "missing", branchId: "a", businessDate: "2026-12-02", status: "closed" },
    { id: "invalid", branchId: "a", businessDate: "2026-12-03", status: "closed", actualCash: "bad" },
    { id: "negative", branchId: "a", businessDate: "2026-12-04", status: "closed", actualCash: -2 },
    { id: "valid", branchId: "a", businessDate: "2026-12-05", status: "closed", actualCash: 12.34 },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 12.34);
});

test("does not merge records with no business date", () => {
  const rows = [
    { id: "one", branchId: "a", status: "closed", actualCash: 10 },
    { id: "two", branchId: "a", status: "closed", actualCash: 20 },
  ];
  assert.equal(sumDailyClosingActualCash(rows), 30);
});
