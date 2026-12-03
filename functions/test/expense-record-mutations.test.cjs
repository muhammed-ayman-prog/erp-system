const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpsError } = require("firebase-functions/v2/https");
const { cancelRecordOnOpenBusinessDay, updateRecordOnOpenBusinessDay, createRecordOnOpenBusinessDay } = require("../utils/expenseRecordMutations");

function createHarness({ record, closingStatuses }) {
  const calls = { updated: null, deleted: false, queriedDates: [], lockWrites: [], transactionCount: 0 };
  const recordRef = { id: "record-1" };
  let storedRecord = record ? { ...record } : null;
  const db = {
    collection(name) {
      if (name === "businessDayLocks") {
        return { doc(id) { return { kind: "lock", id }; } };
      }
      if (name === "businessDayLockShards") {
        return { doc(id) { return { kind: "shard", id }; } };
      }
      assert.equal(name, "dailyClosings");
      const filters = [];
      const query = {
        where(field, operator, value) {
          filters.push([field, operator, value]);
          return query;
        },
        filters,
      };
      return query;
    },
    async runTransaction(callback) {
      calls.transactionCount += 1;
      const transaction = {
        async get(target) {
          if (target === recordRef) {
            return { exists: Boolean(storedRecord), data: () => ({ ...storedRecord }) };
          }
          if (target.kind === "lock") {
            return { exists: false, data: () => ({}) };
          }
          const date = target.filters.find(([field]) => field === "businessDate")?.[2];
          calls.queriedDates.push(date);
          return { docs: (closingStatuses[date] || []).map((status) => ({ data: () => ({ status }) })) };
        },
        update(target, data) {
          assert.equal(target, recordRef);
          calls.updated = data;
          storedRecord = { ...storedRecord, ...data };
        },
        set(target, data) {
          calls.lockWrites.push({ target, data });
        },
        delete() { calls.deleted = true; },
      };
      return callback(transaction);
    },
  };
  return { db, recordRef, calls, get storedRecord() { return storedRecord; } };
}

const baseArgs = (harness, overrides = {}) => ({
  db: harness.db,
  recordRef: harness.recordRef,
  expectedBranchId: "branch-1",
  actorUid: "user-1",
  actorName: "Branch Manager",
  reason: "Wrong amount",
  ...overrides,
});

test("soft-cancels a record transactionally on an open business day and preserves it", async () => {
  const record = { branchId: "branch-1", businessDate: "2026-12-02", amount: 125, note: "Original expense" };
  const harness = createHarness({ record, closingStatuses: { "2026-12-2": [] } });
  const result = await cancelRecordOnOpenBusinessDay(baseArgs(harness));

  assert.equal(result.before.amount, 125);
  assert.equal(result.after.status, "cancelled");
  assert.equal(result.after.isCancelled, true);
  assert.equal(result.after.cancelledBy, "user-1");
  assert.equal(result.after.cancelledByName, "Branch Manager");
  assert.equal(result.after.cancellationReason, "Wrong amount");
  assert.equal(harness.calls.updated.status, "cancelled");
  assert.equal(harness.calls.deleted, false);
  assert.equal(harness.storedRecord.note, "Original expense");
  assert.deepEqual(harness.calls.queriedDates, ["2026-12-2"]);
  assert.equal(harness.calls.transactionCount, 1);
  assert.equal(harness.calls.lockWrites[0].target.kind, "shard");
  assert.match(harness.calls.lockWrites[0].target.id, /^branch-1__2026-12-2__\d+$/);
  assert.equal(harness.calls.lockWrites[0].data.mutationCount?.operand, 1);
});

test("refuses to cancel a record when its source business day is closed", async () => {
  const record = { branchId: "branch-1", businessDate: "2026-12-02", amount: 125 };
  const harness = createHarness({ record, closingStatuses: { "2026-12-2": ["closed"] } });
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(harness)),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
  assert.equal(harness.calls.updated, null);
  assert.equal(harness.calls.deleted, false);
});

test("only an explicitly reopened daily closing leaves a record cancellable", async () => {
  const record = { branchId: "branch-1", businessDate: "2026-12-02", amount: 125 };
  const harness = createHarness({ record, closingStatuses: { "2026-12-2": ["reopened"] } });
  await cancelRecordOnOpenBusinessDay(baseArgs(harness));
  assert.equal(harness.calls.updated.status, "cancelled");
  assert.equal(harness.calls.deleted, false);
});

test("refuses a second cancellation", async () => {
  const record = { branchId: "branch-1", businessDate: "2026-12-02", status: "cancelled", isCancelled: true };
  const harness = createHarness({ record, closingStatuses: {} });
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(harness)),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
  assert.equal(harness.calls.updated, null);
});

test("fails safely when the record no longer exists or its branch changed", async () => {
  const missing = createHarness({ record: null, closingStatuses: {} });
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(missing)),
    (error) => error instanceof HttpsError && error.code === "not-found"
  );
  const moved = createHarness({ record: { branchId: "branch-2", businessDate: "2026-12-02" }, closingStatuses: {} });
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(moved)),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
});

test("requires a valid actor and bounds the cancellation reason", async () => {
  const harness = createHarness({ record: { branchId: "branch-1", businessDate: "2026-12-02" }, closingStatuses: { "2026-12-2": [] } });
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(harness, { actorUid: "" })),
    (error) => error instanceof HttpsError && error.code === "unauthenticated"
  );
  await assert.rejects(
    () => cancelRecordOnOpenBusinessDay(baseArgs(harness, { reason: "x".repeat(501) })),
    (error) => error instanceof HttpsError && error.code === "invalid-argument"
  );
});


test("updates a financial record atomically and guards both original and destination days", async () => {
  const record = { branchId: "branch-1", businessDate: "2026-12-02", amount: 100, note: "Before" };
  const harness = createHarness({ record, closingStatuses: {} });
  const result = await updateRecordOnOpenBusinessDay({
    db: harness.db,
    recordRef: harness.recordRef,
    expectedBranchId: "branch-1",
    updateData: { amount: 150, businessDate: "2026-12-03" },
  });

  assert.equal(result.before.amount, 100);
  assert.equal(result.after.amount, 150);
  assert.deepEqual(harness.calls.queriedDates, ["2026-12-2", "2026-12-3"]);
  assert.equal(harness.calls.lockWrites.length, 2);
  assert.ok(harness.calls.lockWrites.every(({ target }) => target.kind === "shard"));
  assert.equal(harness.calls.updated.amount, 150);
});

test("creates a financial record and updates its business-day lock in one transaction", async () => {
  const createdRef = { id: "expense-1" };
  const calls = { created: null, lock: null, transactionCount: 0 };
  const db = {
    collection(name) {
      if (name === "expenses") return { doc: () => createdRef };
      if (name === "businessDayLocks") return { doc: (id) => ({ kind: "lock", id }) };
      if (name === "businessDayLockShards") return { doc: (id) => ({ kind: "shard", id }) };
      if (name === "dailyClosings") {
        const filters = [];
        const query = { where(field, operator, value) { filters.push([field, operator, value]); return query; }, filters };
        return query;
      }
      throw new Error(`Unexpected collection ${name}`);
    },
    async runTransaction(callback) {
      calls.transactionCount += 1;
      return callback({
        async get(target) {
          if (target.kind === "lock") return { exists: false, data: () => ({}) };
          return { docs: [] };
        },
        set(target, data) { calls.lock = { target, data }; },
        create(target, data) { calls.created = { target, data }; },
      });
    },
  };

  const result = await createRecordOnOpenBusinessDay({
    db,
    collectionName: "expenses",
    branchId: "branch-1",
    businessDate: "2026-12-03",
    recordData: { branchId: "branch-1", businessDate: "2026-12-03", amount: 75 },
  });

  assert.equal(result, createdRef);
  assert.equal(calls.transactionCount, 1);
  assert.equal(calls.created.target, createdRef);
  assert.equal(calls.created.data.amount, 75);
  assert.equal(calls.lock.target.kind, "shard");
  assert.match(calls.lock.target.id, /^branch-1__2026-12-3__\d+$/);
  assert.equal(calls.lock.data.mutationCount?.operand, 1);
});
