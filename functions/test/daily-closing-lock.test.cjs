const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpsError } = require("firebase-functions/v2/https");
const { commitDailyClosingWithLock } = require("../utils/dailyClosingLock");

function createHarness({ mutationVersion = 2, lockStatus = "open", existingStatuses = [] } = {}) {
  const calls = { created: [], set: [], transactionCount: 0 };
  const closingRef = { id: "closing-1" };
  const lockRef = { id: "branch-1__2026-12-3" };
  const shardRefs = Array.from({ length: 32 }, (_, index) => ({ id: `shard-${index}` }));
  const shardVersions = Array.from({ length: 32 }, () => mutationVersion ?? 0);
  const initialMutationVersions = shardVersions.slice();
  const closingQuery = { kind: "closing-query" };
  const treasurySummaryRef = { id: "rehab__2026-12" };
  const db = {
    async runTransaction(callback) {
      calls.transactionCount += 1;
      return callback({
        async get(target) {
          if (target === lockRef) {
            return {
              exists: mutationVersion !== null || lockStatus !== null,
              data: () => ({ status: lockStatus, gateVersion: 4 }),
            };
          }
          if (target === closingQuery) {
            return { docs: existingStatuses.map((status) => ({ data: () => ({ status }) })) };
          }
          if (target === treasurySummaryRef) {
            return { exists: false, data: () => ({}) };
          }
          const shardIndex = shardRefs.indexOf(target);
          assert.notEqual(shardIndex, -1);
          return {
            exists: shardVersions[shardIndex] !== 0,
            data: () => ({ mutationCount: shardVersions[shardIndex] }),
          };
        },
        create(ref, data) { calls.created.push({ ref, data }); },
        set(ref, data, options) { calls.set.push({ ref, data, options }); },
      });
    },
  };
  return { db, calls, closingRef, lockRef, closingQuery, treasurySummaryRef, shardRefs, shardVersions, initialMutationVersions };
}

const baseArgs = (harness, overrides = {}) => ({
  db: harness.db,
  closingRef: harness.closingRef,
  closingQuery: harness.closingQuery,
  lockRef: harness.lockRef,
  branchId: "branch-1",
  businessDate: "2026-12-3",
  shardRefs: harness.shardRefs,
  initialMutationVersions: harness.initialMutationVersions,
  closingData: { branchId: "branch-1", businessDate: "2026-12-3", expectedCash: 500 },
  ...overrides,
});

test("commits closing and closes its mutation gate when the version is unchanged", async () => {
  const harness = createHarness();
  await commitDailyClosingWithLock(baseArgs(harness));
  assert.equal(harness.calls.transactionCount, 1);
  assert.equal(harness.calls.created.length, 1);
  assert.equal(harness.calls.created[0].data.expectedCash, 500);
  assert.equal(harness.calls.set.length, 1);
  assert.equal(harness.calls.set[0].data.status, "closed");
  assert.equal(harness.calls.set[0].data.gateVersion, 5);
  assert.deepEqual(harness.calls.set[0].options, { merge: true });
});

test("aborts closing when a financial mutation changes the version during aggregation", async () => {
  const harness = createHarness();
  harness.shardVersions[17] = 3;
  await assert.rejects(
    () => commitDailyClosingWithLock(baseArgs(harness)),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
  assert.equal(harness.calls.created.length, 0);
  assert.equal(harness.calls.set.length, 0);
});

test("does not create duplicate active daily closings", async () => {
  const harness = createHarness({ existingStatuses: ["closed"] });
  await assert.rejects(
    () => commitDailyClosingWithLock(baseArgs(harness)),
    (error) => error instanceof HttpsError && error.code === "already-exists"
  );
  assert.equal(harness.calls.created.length, 0);
  assert.equal(harness.calls.set.length, 0);
});


test("refuses to create a closing when the gate is already closed", async () => {
  const harness = createHarness({ lockStatus: "closed" });
  await assert.rejects(
    () => commitDailyClosingWithLock(baseArgs(harness)),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
  assert.equal(harness.calls.created.length, 0);
  assert.equal(harness.calls.set.length, 0);
});

test("permits a replacement closing after the previous closing was reopened", async () => {
  const harness = createHarness({ existingStatuses: ["reopened"] });
  await commitDailyClosingWithLock(baseArgs(harness));
  assert.equal(harness.calls.created.length, 1);
  assert.equal(harness.calls.set[0].data.status, "closed");
});


test("commits the treasury movement atomically with the daily closing", async () => {
  const harness = createHarness();
  const treasuryMovementRef = { id: "daily_closing_closing-1" };
  const treasuryMovementData = { sourceType: "daily_closing", cashDelta: 1000, visaDelta: 200, instapayDelta: 50 };
  await commitDailyClosingWithLock(baseArgs(harness, { treasuryMovementRef, treasuryMovementData }));
  assert.equal(harness.calls.created.length, 2);
  assert.equal(harness.calls.created[0].ref, harness.closingRef);
  assert.equal(harness.calls.created[1].ref, treasuryMovementRef);
  assert.deepEqual(harness.calls.created[1].data, treasuryMovementData);
});


test("creates mismatch notifications atomically with the committed daily closing", async () => {
  const harness = createHarness();
  const notificationRef = { id: "daily_closing_mismatch_closing-1_owner-1" };
  const notificationData = {
    userId: "owner-1",
    kind: "daily_closing",
    type: "DAILY_CLOSING_MISMATCH",
    branchId: "branch-1",
    businessDate: "2026-12-3",
    closingId: "closing-1",
  };

  await commitDailyClosingWithLock(baseArgs(harness, {
    notificationWrites: [{ ref: notificationRef, data: notificationData }],
  }));

  assert.equal(harness.calls.created.length, 2);
  assert.equal(harness.calls.created[0].ref, harness.closingRef);
  assert.equal(harness.calls.created[1].ref, notificationRef);
  assert.deepEqual(harness.calls.created[1].data, notificationData);
});

test("updates the branch monthly summary atomically with the daily closing", async () => {
  const harness = createHarness();
  const treasuryMovementRef = { id: "daily_closing_closing-2" };
  const treasuryMovementData = { sourceType: "daily_closing", cashDelta: 1250, visaDelta: 500, instapayDelta: 250 };
  const treasurySummaryRef = harness.treasurySummaryRef;
  const treasurySummaryData = { branchId: "rehab", branchName: "El Rehab", businessMonth: "2026-12" };
  await commitDailyClosingWithLock(baseArgs(harness, {
    treasuryMovementRef,
    treasuryMovementData,
    treasurySummaryRef,
    treasurySummaryData,
  }));
  assert.equal(harness.calls.created.length, 2);
  const summaryWrite = harness.calls.set.find((entry) => entry.ref === treasurySummaryRef);
  assert.ok(summaryWrite);
  assert.equal(summaryWrite.data.cashDelta, 1250);
  assert.equal(summaryWrite.data.visaDelta, 500);
  assert.equal(summaryWrite.data.instapayDelta, 250);
});
