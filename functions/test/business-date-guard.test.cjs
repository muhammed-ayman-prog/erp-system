const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpsError } = require("firebase-functions/v2/https");
const {
  normalizeBusinessDateKey,
  getRecordBusinessDate,
  getBusinessDatesForMutation,
  assertBusinessDatesOpenInTransaction,
} = require("../utils/businessDateGuard");

test("business date keys match the existing daily-closing key format", () => {
  assert.equal(normalizeBusinessDateKey("2026-01-05"), "2026-1-5");
  assert.equal(normalizeBusinessDateKey("2026-11-25"), "2026-11-25");
});

test("legacy invoices use the Cairo 3 AM business-day boundary", () => {
  assert.equal(getRecordBusinessDate({ createdAt: new Date("2026-01-05T00:00:00.000Z") }), "2026-1-4");
  assert.equal(getRecordBusinessDate({ createdAt: new Date("2026-01-05T01:00:00.000Z") }), "2026-1-5");
});

test("legacy backdated invoices use saleDate before createdAt", () => {
  assert.equal(getRecordBusinessDate({
    saleDate: new Date("2026-01-05T12:00:00.000Z"),
    createdAt: new Date("2026-01-07T12:00:00.000Z"),
  }), "2026-1-5");
});

function createGuardHarness({ closingStatuses = {}, lockStatuses = {} } = {}) {
  const writes = [];
  const checkedDates = [];
  const firestore = {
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
  };
  const transaction = {
    async get(target) {
      if (target.kind === "lock") {
        const data = lockStatuses[target.id] || {};
        return { exists: Boolean(Object.keys(data).length), data: () => data };
      }
      const businessDate = target.filters.find(([field]) => field === "businessDate")?.[2];
      checkedDates.push(businessDate);
      return { docs: (closingStatuses[businessDate] || []).map((status) => ({ data: () => ({ status }) })) };
    },
    set(ref, data, options) { writes.push({ ref, data, options }); },
  };
  return { firestore, transaction, writes, checkedDates };
}

test("transaction guard rejects closed dates and increments a distributed mutation shard", async () => {
  const open = createGuardHarness();
  await assertBusinessDatesOpenInTransaction(open.transaction, open.firestore, "branch-1", ["2026-01-05"]);
  assert.deepEqual(open.checkedDates, ["2026-1-5"]);
  assert.equal(open.writes.length, 1);
  assert.equal(open.writes[0].ref.kind, "shard");
  assert.match(open.writes[0].ref.id, /^branch-1__2026-1-5__\d+$/);
  assert.equal(open.writes[0].data.mutationCount?.operand, 1);

  const lockId = "branch-1__2026-1-5";
  const locked = createGuardHarness({ lockStatuses: { [lockId]: { status: "closed", mutationVersion: 4 } } });
  await assert.rejects(
    () => assertBusinessDatesOpenInTransaction(locked.transaction, locked.firestore, "branch-1", ["2026-01-05"]),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
  assert.equal(locked.writes.length, 0);

  const legacyClosed = createGuardHarness({ closingStatuses: { "2026-1-5": ["closed"] } });
  await assert.rejects(
    () => assertBusinessDatesOpenInTransaction(legacyClosed.transaction, legacyClosed.firestore, "branch-1", ["2026-01-05"]),
    (error) => error instanceof HttpsError && error.code === "failed-precondition"
  );
});

test("partial refunds validate only the refund business day, not the original sale day", () => {
  const invoice = { businessDate: "2026-11-25", createdAt: new Date("2026-11-25T12:00:00.000Z") };
  const dates = getBusinessDatesForMutation({
    mutationType: "partialRefund",
    sourceRecord: invoice,
    operationBusinessDate: "2026-11-26",
  });

  // The original invoice day may be closed; a refund is a new transaction
  // and must be guarded against the date on which the refund is performed.
  assert.deepEqual(dates, ["2026-11-26"]);
});

test("exchange validates the exchange operation day, just like a refund", () => {
  const invoice = { businessDate: "2026-11-25", createdAt: new Date("2026-11-25T12:00:00.000Z") };
  const dates = getBusinessDatesForMutation({
    mutationType: "exchange",
    sourceRecord: invoice,
    operationBusinessDate: "2026-11-26",
  });

  assert.deepEqual(dates, ["2026-11-26"]);
});

test("invoice cancellation continues to validate both the original sale day and cancellation day", () => {
  const invoice = { businessDate: "2026-11-25", createdAt: new Date("2026-11-25T12:00:00.000Z") };
  const dates = getBusinessDatesForMutation({
    mutationType: "cancelInvoice",
    sourceRecord: invoice,
    operationBusinessDate: "2026-11-26",
  });

  assert.deepEqual(dates, ["2026-11-25", "2026-11-26"]);
});

test("partial refund succeeds when the original day is closed and the refund day is open", async () => {
  const harness = createGuardHarness({ closingStatuses: { "2026-11-25": ["closed"] } });
  const invoice = { businessDate: "2026-11-25" };
  const dates = getBusinessDatesForMutation({
    mutationType: "partialRefund",
    sourceRecord: invoice,
    operationBusinessDate: "2026-11-26",
  });

  await assertBusinessDatesOpenInTransaction(harness.transaction, harness.firestore, "branch-1", dates);
  assert.deepEqual(harness.checkedDates, ["2026-11-26"]);
  assert.equal(harness.writes.length, 1);
  assert.equal(harness.writes[0].data.businessDate, "2026-11-26");
});
