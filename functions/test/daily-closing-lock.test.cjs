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
  return { db, calls, closingRef, lockRef, closingQuery, shardRefs, shardVersions, initialMutationVersions };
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
