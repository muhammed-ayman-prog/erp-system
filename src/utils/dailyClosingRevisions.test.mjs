import test from "node:test";
import assert from "node:assert/strict";
import { groupDailyClosingRevisions } from "./dailyClosingRevisions.mjs";

const stamp = (seconds) => ({ seconds });

const closing = (id, overrides = {}) => ({
  id,
  branchId: "rehab",
  branchName: "El Rehab",
  businessDate: "2026-12-16",
  status: "closed",
  difference: 0,
  differenceStatus: "matched",
  createdAt: stamp(100),
  ...overrides,
});

test("shows only the latest active closing and retains reopened attempts as audit history", () => {
  const rows = groupDailyClosingRevisions([
    closing("old", {
      status: "reopened",
      difference: -500,
      differenceStatus: "short",
      createdAt: stamp(100),
      reopenedByName: "Owner",
      reopenedAt: stamp(150),
    }),
    closing("current", {
      difference: 0,
      differenceStatus: "matched",
      createdAt: stamp(200),
    }),
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "current");
  assert.equal(rows[0].isReopenedOnly, false);
  assert.equal(rows[0].revisionCount, 1);
  assert.equal(rows[0].revisions[0].id, "old");
  assert.equal(rows[0].revisions[0].difference, -500);
});

test("does not present a reopened-only day as a current shortage", () => {
  const rows = groupDailyClosingRevisions([
    closing("reopened", {
      status: "reopened",
      difference: -750,
      differenceStatus: "short",
      createdAt: stamp(200),
    }),
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].isReopenedOnly, true);
  assert.equal(rows[0].revisionCount, 1);
  assert.equal(rows[0].differenceStatus, "short");
});

test("groups padded and unpadded legacy dates into the same business day", () => {
  const rows = groupDailyClosingRevisions([
    closing("legacy", { businessDate: "2026-12-6", createdAt: stamp(100) }),
    closing("canonical", { businessDate: "2026-12-06", createdAt: stamp(200) }),
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "canonical");
  assert.equal(rows[0].revisionCount, 1);
});

test("does not group different branches that closed on the same date", () => {
  const rows = groupDailyClosingRevisions([
    closing("rehab"),
    closing("obour", { branchId: "obour", branchName: "El Obour" }),
  ]);

  assert.equal(rows.length, 2);
});
