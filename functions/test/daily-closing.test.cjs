const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculateClosingBalances,
  sumRefundPayments,
  filterSalesCancelledOnDate,
  partitionRefundRowsForClosing,
  isInvoiceCancellationRecord,
} = require("../utils/dailyClosing");

test("daily closing calculates cash, Visa and Instapay separately", () => {
  const result = calculateClosingBalances({
    sales: [{ total: 1000, payments: [
      { method: "cash", amount: 500 },
      { method: "visa", amount: 300 },
      { method: "instapay", amount: 200 },
    ] }],
    refunds: [{ type: "refund", price: 100, quantity: 1, refundPaymentMethod: "visa" }],
    expenses: [{ amount: 50 }],
    loans: [{ amount: 25 }],
    bonuses: [{ amount: 10 }],
  });
  assert.equal(result.expectedCash, 415);
  assert.equal(result.expectedVisa, 200);
  assert.equal(result.expectedInstapay, 200);
  assert.equal(result.totalSales, 1000);
  assert.equal(result.refunds.total, 100);
});

test("branch daily targets are deducted separately from expected cash alongside employee bonuses", () => {
  const result = calculateClosingBalances({
    sales: [{ total: 1000, paymentMethod: "cash" }],
    expenses: [],
    loans: [],
    bonuses: [{ amount: 40, employeeId: "employee-1", employeeName: "Employee" }],
    branchDailyTargets: [{ amount: 125, branchId: "branch-1" }],
  });

  assert.equal(result.totalBonuses, 40);
  assert.equal(result.totalBranchDailyTargets, 125);
  assert.equal(result.expectedCash, 835);
});

test("legacy invoice cancellation refunds are attributed to their payment methods", () => {
  const result = sumRefundPayments([], [[
    { method: "cash", amount: 60 },
    { method: "visa", amount: 40 },
  ]]);
  assert.deepEqual(result, { total: 100, cash: 60, visa: 40, instapay: 0 });
});

test("invalid payment method and negative amounts fail closed", () => {
  assert.throws(() => calculateClosingBalances({ sales: [{ total: 10, paymentMethod: "bitcoin" }] }), /invalid payment data/i);
  assert.throws(() => calculateClosingBalances({ expenses: [{ amount: -1 }] }), /invalid expense data/i);
});


test("same-day cancelled invoices are excluded from sale revenue on the cancellation business day", () => {
  const sales = [
    { id: "same-day", total: 100, payments: [{ method: "cash", amount: 100 }] },
    { id: "later-cancel", total: 200, payments: [{ method: "visa", amount: 200 }] },
  ];
  const cancelled = [
    { id: "same-day", status: "cancelled", cancelledAt: new Date("2026-11-25T12:00:00.000Z") },
    { id: "later-cancel", status: "cancelled", cancelledAt: new Date("2026-11-26T12:00:00.000Z") },
  ];
  const kept = filterSalesCancelledOnDate(
    sales,
    cancelled,
    "2026-11-25",
    ({ createdAt }) => createdAt.toISOString().slice(0, 10)
  );
  assert.deepEqual(kept.map((sale) => sale.id), ["later-cancel"]);
  const totals = calculateClosingBalances({ sales: kept });
  assert.equal(totals.totalSales, 200);
  assert.equal(totals.expectedCash, 0);
  assert.equal(totals.expectedVisa, 200);
});

test("closing rejects invoice payment totals that do not reconcile", () => {
  assert.throws(
    () => calculateClosingBalances({ sales: [{ total: 100, payments: [{ method: "cash", amount: 90 }] }] }),
    /payment details do not match invoice total/i
  );
});


test("same-day invoice cancellation is excluded from both sales and merchandise-refund settlement", () => {
  const targetDate = "2026-11-26";
  const cancelledSales = [
    {
      id: "same-day-cancelled",
      status: "cancelled",
      businessDate: targetDate,
      cancelledAt: new Date("2026-11-26T11:45:00.000Z"),
    },
  ];
  const refundRows = [
    {
      id: "invoice-cancel-refund",
      isInvoiceCancellation: true,
      invoiceDocId: "same-day-cancelled",
      type: "refund",
      price: 50,
      quantity: 1,
      refundPaymentMethod: "cash",
    },
    {
      id: "actual-merchandise-return",
      type: "refund",
      price: 100,
      quantity: 1,
      refundPaymentMethod: "cash",
    },
  ];
  const getDateKey = (record) => {
    if (record.businessDate) return record.businessDate;
    const date = record.createdAt instanceof Date ? record.createdAt : new Date(record.createdAt);
    return date.toISOString().slice(0, 10);
  };

  const { merchandiseRefunds, cancellationRefunds } = partitionRefundRowsForClosing(
    refundRows,
    cancelledSales,
    targetDate,
    getDateKey
  );

  assert.deepEqual(merchandiseRefunds.map((row) => row.id), ["actual-merchandise-return"]);
  assert.equal(cancellationRefunds.length, 0);

  const result = calculateClosingBalances({
    sales: [{ total: 100, payments: [{ method: "cash", amount: 100 }] }],
    refunds: merchandiseRefunds,
    cancellationRefunds,
  });
  assert.equal(result.totalSales, 100);
  assert.equal(result.refunds.total, 100);
  assert.equal(result.cancellationRefunds.total, 0);
  assert.equal(result.expectedCash, 0);
});

test("later-day invoice cancellation remains a separate cash outflow, not a merchandise return", () => {
  const targetDate = "2026-11-27";
  const cancelledSales = [
    {
      id: "prior-day-cancelled",
      status: "cancelled",
      businessDate: "2026-11-26",
      cancelledAt: new Date("2026-11-27T08:00:00.000Z"),
    },
  ];
  const refundRows = [{
    id: "later-cancellation-refund",
    isInvoiceCancellation: true,
    invoiceDocId: "prior-day-cancelled",
    type: "refund",
    price: 50,
    quantity: 1,
    refundPaymentMethod: "cash",
  }];
  const getDateKey = (record) => {
    if (record.businessDate) return record.businessDate;
    const date = record.createdAt instanceof Date ? record.createdAt : new Date(record.createdAt);
    return date.toISOString().slice(0, 10);
  };

  const { merchandiseRefunds, cancellationRefunds } = partitionRefundRowsForClosing(
    refundRows,
    cancelledSales,
    targetDate,
    getDateKey
  );

  assert.equal(merchandiseRefunds.length, 0);
  assert.equal(cancellationRefunds.length, 1);

  const result = calculateClosingBalances({
    sales: [],
    refunds: merchandiseRefunds,
    cancellationRefunds,
  });
  assert.equal(result.refunds.total, 0);
  assert.equal(result.cancellationRefunds.total, 50);
  assert.equal(result.expectedCash, -50);
});

test("split-payment cancellation refunds remain separated by payment method", () => {
  const result = calculateClosingBalances({
    sales: [],
    refunds: [],
    cancellationRefunds: [
      { type: "refund", price: 30, quantity: 1, refundPaymentMethod: "cash" },
      { type: "refund", price: 20, quantity: 1, refundPaymentMethod: "visa" },
    ],
  });
  assert.equal(result.expectedCash, -30);
  assert.equal(result.expectedVisa, -20);
  assert.equal(result.cancellationRefunds.total, 50);
});


test("legacy cancellation markers are kept out of merchandise returns", () => {
  assert.equal(isInvoiceCancellationRecord({ category: "cancellation" }), true);
  assert.equal(isInvoiceCancellationRecord({ productId: "INVOICE_CANCELLATION" }), true);
  assert.equal(isInvoiceCancellationRecord({ isInvoiceCancellation: true }), true);
  assert.equal(isInvoiceCancellationRecord({ productId: "qa_test_perfume", category: "Original" }), false);
});
