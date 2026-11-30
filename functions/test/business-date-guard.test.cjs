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

test("transaction guard rejects closed dates and permits explicitly reopened dates", async () => {
  const firestore = {
    collection(name) {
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

  const openTransaction = {
    async get(query) {
      assert.deepEqual(query.filters, [
        ["branchId", "==", "branch-1"],
        ["businessDate", "==", "2026-1-5"],
      ]);
      return { docs: [{ data: () => ({ status: "reopened" }) }] };
    },
  };
  await assertBusinessDatesOpenInTransaction(openTransaction, firestore, "branch-1", ["2026-01-05"]);

  const closedTransaction = {
    async get() {
      return { docs: [{ data: () => ({ status: "closed" }) }] };
    },
  };
  await assert.rejects(
    () => assertBusinessDatesOpenInTransaction(closedTransaction, firestore, "branch-1", ["2026-01-05"]),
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
  const firestore = {
    collection(name) {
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

  const checkedDates = [];
  const transaction = {
    async get(query) {
      const businessDate = query.filters.find(([field]) => field === "businessDate")?.[2];
      checkedDates.push(businessDate);
      if (businessDate === "2026-11-25") {
        return { docs: [{ data: () => ({ status: "closed" }) }] };
      }
      return { docs: [{ data: () => ({ status: "reopened" }) }] };
    },
  };

  const invoice = { businessDate: "2026-11-25" };
  const dates = getBusinessDatesForMutation({
    mutationType: "partialRefund",
    sourceRecord: invoice,
    operationBusinessDate: "2026-11-26",
  });

  await assertBusinessDatesOpenInTransaction(transaction, firestore, "branch-1", dates);
  assert.deepEqual(checkedDates, ["2026-11-26"]);
});
