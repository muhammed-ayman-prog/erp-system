const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculateClosingBalances,
  sumRefundPayments,
  filterSalesCancelledOnDate,
  isTransactionReversedInvoice,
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

test("a multi-quantity refund document is counted by its stored line total once", () => {
  const result = sumRefundPayments([{
    type: "refund",
    price: 450,
    quantity: 2,
    refundPaymentMethod: "cash",
  }]);

  assert.equal(result.total, 450);
  assert.equal(result.cash, 450);
});

test("new explicit return amount takes precedence over compatibility price fields", () => {
  const result = sumRefundPayments([{
    type: "refund",
    amount: 225,
    price: 250,
    priceBasis: "line_total",
    quantity: 3,
    refundPaymentMethod: "cash",
  }]);

  assert.equal(result.total, 225);
});

test("branch daily shift bonus is deducted separately from expected cash alongside employee bonuses", () => {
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



test("daily closing sales total and invoice count reconcile ordinary sales, exchange difference and ordinary refund once", () => {
  const result = calculateClosingBalances({
    sales: [
      { id: "sale-400", total: 400, payments: [{ method: "cash", amount: 400 }] },
      {
        id: "replacement-600",
        exchangeId: "exchange-1",
        isExchangeReplacement: true,
        total: 600,
        paymentMethod: "exchange",
        payments: [],
        exchangeSettlement: {
          returnAmount: 400,
          replacementAmount: 600,
          cashDirection: "in",
          cashAmount: 200,
          method: "cash",
        },
      },
      { id: "sale-800", total: 800, payments: [{ method: "cash", amount: 800 }] },
    ],
    refunds: [{
      id: "ordinary-refund-400",
      type: "refund",
      amount: 400,
      priceBasis: "line_total",
      quantity: 1,
      refundPaymentMethod: "cash",
    }],
  });

  assert.equal(result.totalSales, 1400);
  assert.equal(result.invoices, 2);
  assert.equal(result.exchangeCount, 1);
  assert.equal(result.exchangeDifference, 200);
  assert.equal(result.refunds.total, 400);
  assert.equal(result.salesPayments.cash, 1400);
  assert.equal(result.expectedCash, 1000);
});

test("exchange replacement invoice contributes only its cash difference to daily cash", () => {
  const collect = calculateClosingBalances({
    sales: [{
      total: 350,
      paymentMethod: "exchange",
      payments: [],
      exchangeSettlement: { returnAmount: 250, replacementAmount: 350, cashDirection: "in", cashAmount: 100, method: "cash" },
    }],
  });
  assert.equal(collect.totalSales, 100);
  assert.equal(collect.salesPayments.cash, 100);
  assert.equal(collect.expectedCash, 100);

  const refund = calculateClosingBalances({
    sales: [{
      total: 200,
      paymentMethod: "exchange",
      payments: [],
      exchangeSettlement: { returnAmount: 250, replacementAmount: 200, cashDirection: "out", cashAmount: 50, method: "cash" },
    }],
  });
  assert.equal(refund.salesPayments.cash, -50);
  assert.equal(refund.expectedCash, -50);
});

test("exchange merchandise credit is excluded from ordinary refunds and shown as a signed exchange difference", () => {
  const result = calculateClosingBalances({
    sales: [{
      total: 350,
      paymentMethod: "exchange",
      payments: [],
      exchangeSettlement: { returnAmount: 250, replacementAmount: 350, cashDirection: "in", cashAmount: 100, method: "cash" },
    }],
    refunds: [{
      type: "exchange",
      isExchange: true,
      amount: 250,
      price: 250,
      priceBasis: "line_total",
      quantity: 1,
      refundPaymentMethod: "exchange",
    }],
  });
  assert.equal(result.refunds.total, 0);
  assert.equal(result.refunds.cash, 0);
  assert.equal(result.exchangeDifference, 100);
  assert.equal(result.expectedCash, 100);
});

test("exchange credit is excluded from ordinary returns while a positive difference is recorded once", () => {
  const result = calculateClosingBalances({
    sales: [
      { total: 450, paymentMethod: "cash", payments: [{ method: "cash", amount: 450 }] },
      {
        total: 600,
        paymentMethod: "exchange",
        payments: [],
        exchangeSettlement: {
          returnAmount: 450,
          replacementAmount: 600,
          cashDirection: "in",
          cashAmount: 150,
          method: "cash",
        },
      },
    ],
    refunds: [{
      isExchange: true,
      type: "exchange",
      amount: 450,
      price: 450,
      priceBasis: "line_total",
      quantity: 1,
      refundPaymentMethod: "exchange",
    }],
  });

  assert.equal(result.totalSales, 600);
  assert.equal(result.refunds.total, 0);
  assert.equal(result.refunds.cash, 0);
  assert.equal(result.exchangeDifference, 150);
  assert.equal(result.invoices, 1);
  assert.equal(result.exchangeCount, 1);
  assert.equal(result.salesPayments.cash, 600);
  assert.equal(result.expectedCash, 600);
});

test("negative exchange difference is displayed as a refund to the customer without double-counting cash", () => {
  const result = calculateClosingBalances({
    sales: [{
      total: 200,
      paymentMethod: "exchange",
      payments: [],
      exchangeSettlement: {
        returnAmount: 250,
        replacementAmount: 200,
        cashDirection: "out",
        cashAmount: 50,
        method: "visa",
      },
    }],
    refunds: [{
      isExchange: true,
      type: "exchange",
      amount: 250,
      price: 250,
      priceBasis: "line_total",
      quantity: 1,
      refundPaymentMethod: "exchange",
    }],
  });

  assert.equal(result.refunds.total, 0);
  assert.equal(result.exchangeDifference, -50);
  assert.equal(result.totalSales, -50);
  assert.equal(result.invoices, 0);
  assert.equal(result.exchangeCount, 1);
  assert.equal(result.expectedVisa, -50);
});


test('exchange settlement collection and refund are attributed to cash, Visa, or InstaPay', () => {
  const methods = ['cash', 'visa', 'instapay'];
  for (const method of methods) {
    const collected = calculateClosingBalances({
      sales: [{
        total: 350,
        paymentMethod: 'exchange',
        payments: [],
        exchangeSettlement: {
          returnAmount: 250,
          replacementAmount: 350,
          cashDirection: 'in',
          cashAmount: 100,
          method,
        },
      }],
    });
    assert.equal(collected.salesPayments[method], 100, `${method} collection`);
    assert.equal(collected.expectedCash, method === 'cash' ? 100 : 0);
    assert.equal(collected.expectedVisa, method === 'visa' ? 100 : 0);
    assert.equal(collected.expectedInstapay, method === 'instapay' ? 100 : 0);

    const refunded = calculateClosingBalances({
      sales: [{
        total: 250,
        paymentMethod: 'exchange',
        payments: [],
        exchangeSettlement: {
          returnAmount: 350,
          replacementAmount: 250,
          cashDirection: 'out',
          cashAmount: 100,
          method,
        },
      }],
    });
    assert.equal(refunded.salesPayments[method], -100, `${method} refund`);
    assert.equal(refunded.expectedCash, method === 'cash' ? -100 : 0);
    assert.equal(refunded.expectedVisa, method === 'visa' ? -100 : 0);
    assert.equal(refunded.expectedInstapay, method === 'instapay' ? -100 : 0);
  }
});

test('legacy exchange settlement without a method remains attributed to cash', () => {
  const result = calculateClosingBalances({
    sales: [{
      total: 350,
      paymentMethod: 'exchange',
      payments: [],
      exchangeSettlement: {
        returnAmount: 250,
        replacementAmount: 350,
        cashDirection: 'in',
        cashAmount: 100,
      },
    }],
  });
  assert.equal(result.expectedCash, 100);
  assert.equal(result.expectedVisa, 0);
  assert.equal(result.expectedInstapay, 0);
});

test('daily closing rejects an unsupported exchange settlement payment method', () => {
  assert.throws(() => calculateClosingBalances({
    sales: [{
      total: 350,
      paymentMethod: 'exchange',
      payments: [],
      exchangeSettlement: {
        returnAmount: 250,
        replacementAmount: 350,
        cashDirection: 'in',
        cashAmount: 100,
        method: 'bitcoin',
      },
    }],
  }), /invalid payment method/i);
});


test('exchange merchandise credit identified by exchangeId is excluded from payment refunds', () => {
  const result = calculateClosingBalances({
    sales: [{ total: 300, paymentMethod: 'cash' }],
    refunds: [{ exchangeId: 'exchange-without-legacy-flags', price: 250, refundPaymentMethod: 'cash' }],
  });
  assert.equal(result.refunds.total, 0);
  assert.equal(result.refunds.cash, 0);
  assert.equal(result.exchangeDifference, 0);
  assert.equal(result.expectedCash, 300);
});


test("one daily closing reconciles exchange collections and refunds across all three tenders", () => {
  const result = calculateClosingBalances({
    sales: [
      { total: 800, payments: [
        { method: "cash", amount: 500 },
        { method: "visa", amount: 200 },
        { method: "instapay", amount: 100 },
      ] },
      ...[
        { method: "cash", direction: "in", amount: 50 },
        { method: "visa", direction: "in", amount: 60 },
        { method: "instapay", direction: "out", amount: 20 },
        { method: "cash", direction: "out", amount: 10 },
      ].map((entry, index) => ({
        total: entry.direction === "in" ? 100 + entry.amount : 100,
        paymentMethod: "exchange",
        payments: [],
        exchangeSettlement: {
          returnAmount: entry.direction === "in" ? 100 : 100 + entry.amount,
          replacementAmount: entry.direction === "in" ? 100 + entry.amount : 100,
          cashDirection: entry.direction,
          cashAmount: entry.amount,
          method: entry.method,
        },
      })),
    ],
  });

  assert.equal(result.expectedCash, 540);
  assert.equal(result.expectedVisa, 260);
  assert.equal(result.expectedInstapay, 80);
  assert.equal(result.exchangeDifference, 80);
});


test("daily closing rejects duplicate exchange replacement invoices before counting settlement twice", () => {
  const replacement = (id, method) => ({
    id,
    exchangeId: "duplicate-exchange-1",
    saleType: "EXCHANGE_REPLACEMENT",
    isExchangeReplacement: true,
    total: 350,
    paymentMethod: "exchange",
    payments: [],
    exchangeSettlement: {
      returnAmount: 250,
      replacementAmount: 350,
      cashDirection: "in",
      cashAmount: 100,
      method,
    },
  });

  assert.throws(
    () => calculateClosingBalances({
      sales: [replacement("replacement-a", "cash"), replacement("replacement-b", "visa")],
    }),
    /multiple replacement invoices reference the same exchange ID/i
  );
});

test("ordinary invoice settlement metadata is not mistaken for an exchange", () => {
  const result = calculateClosingBalances({
    sales: [{
      id: "ordinary-sale-with-settlement-metadata",
      total: 120,
      settlement: { method: "visa", reference: "terminal-transaction-123" },
      payments: [{ method: "visa", amount: 120 }],
    }],
  });

  assert.equal(result.totalSales, 120);
  assert.equal(result.invoices, 1);
  assert.equal(result.exchangeCount, 0);
  assert.equal(result.exchangeDifference, 0);
  assert.equal(result.salesPayments.visa, 120);
});

test("legacy settlement-shaped exchange records remain supported", () => {
  const result = calculateClosingBalances({
    sales: [{
      id: "legacy-replacement-sale",
      total: 350,
      paymentMethod: "exchange",
      payments: [],
      settlement: {
        returnAmount: 250,
        replacementAmount: 350,
        cashDirection: "in",
        cashAmount: 100,
        method: "instapay",
      },
    }],
  });

  assert.equal(result.totalSales, 100);
  assert.equal(result.invoices, 0);
  assert.equal(result.exchangeCount, 1);
  assert.equal(result.exchangeDifference, 100);
  assert.equal(result.expectedCash, 0);
  assert.equal(result.expectedInstapay, 100);
});

test("explicit exchange replacement markers fail closed when settlement data is missing", () => {
  assert.throws(
    () => calculateClosingBalances({
      sales: [{
        id: "incomplete-replacement-sale",
        saleType: "EXCHANGE_REPLACEMENT",
        total: 350,
        paymentMethod: "cash",
      }],
    }),
    /missing a valid payment settlement/i
  );
});

test("soft-cancelled expenses, loans and incentives do not affect daily closing", () => {
  const result = calculateClosingBalances({
    sales: [{ total: 1000, paymentMethod: "cash" }],
    expenses: [{ amount: 100 }, { amount: 900, status: "cancelled", isCancelled: true }],
    loans: [{ amount: 50 }, { amount: 700, cancelledAt: new Date() }],
    bonuses: [{ amount: 25 }, { amount: 300, status: "canceled" }],
    branchDailyTargets: [{ amount: 75 }, { amount: 500, isCancelled: true }],
  });
  assert.equal(result.totalExpenses, 100);
  assert.equal(result.totalLoans, 50);
  assert.equal(result.totalBonuses, 25);
  assert.equal(result.totalBranchDailyTargets, 75);
  assert.equal(result.expectedCash, 750);
});


test("transaction-reversed invoices are excluded from their original business date even when reversed later", () => {
  const sales = [
    { id: "mistaken-sale", status: "cancelled", transactionReversed: true, businessDate: "2026-12-05", cancelledAt: new Date("2026-12-06T08:00:00.000Z"), total: 1250 },
    { id: "valid-sale", status: "completed", businessDate: "2026-12-05", total: 900 },
  ];
  const kept = filterSalesCancelledOnDate(
    sales,
    [sales[0]],
    "2026-12-05",
    (record) => record.businessDate || record.createdAt.toISOString().slice(0, 10)
  );
  assert.deepEqual(kept.map((sale) => sale.id), ["valid-sale"]);
  assert.equal(isTransactionReversedInvoice(sales[0]), true);
  assert.equal(isTransactionReversedInvoice(sales[1]), false);
});

test("reversed return rows are excluded from daily closing refunds and Visa totals", () => {
  const result = sumRefundPayments([
    { id: "reversed-refund", status: "reversed", amount: 1250, refundPaymentMethod: "visa" },
    { id: "real-refund", status: "returned", amount: 100, refundPaymentMethod: "cash" },
  ]);
  assert.deepEqual(result, { total: 100, cash: 100, visa: 0, instapay: 0 });
  const partitioned = partitionRefundRowsForClosing([
    { id: "reversed", status: "reversed", amount: 1250, refundPaymentMethod: "visa" },
  ], [], "2026-12-05", () => "2026-12-05");
  assert.equal(partitioned.merchandiseRefunds.length, 0);
  assert.equal(partitioned.cancellationRefunds.length, 0);
});
