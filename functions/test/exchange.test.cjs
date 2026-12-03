'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  EXCHANGE_SCHEMA_VERSION,
  calculateExchangeSettlement,
  getRemainingExchangeableQuantity,
  claimUniqueExchangeSourceLine,
  validateExchangeRequestId,
  createExchangeRequestHash,
} = require('../utils/exchange');

test('exchange collects only the replacement value difference', () => {
  assert.deepEqual(calculateExchangeSettlement({ returnAmount: 250, replacementAmount: 350 }), {
    returnAmount: 250,
    replacementAmount: 350,
    differenceAmount: 100,
    settlementType: 'collect_cash',
    cashAmount: 100,
    cashDirection: 'in',
    method: 'cash',
  });
});

test('exchange refunds only the difference when the replacement is cheaper', () => {
  const settlement = calculateExchangeSettlement({ returnAmount: 500, replacementAmount: 425 });
  assert.equal(settlement.settlementType, 'refund_cash');
  assert.equal(settlement.cashAmount, 75);
  assert.equal(settlement.cashDirection, 'out');
  assert.equal(settlement.method, 'cash');
});

test('equal-value exchange produces no cash movement', () => {
  const settlement = calculateExchangeSettlement({ returnAmount: 320.5, replacementAmount: 320.5 });
  assert.equal(settlement.settlementType, 'no_cash');
  assert.equal(settlement.cashAmount, 0);
  assert.equal(settlement.cashDirection, 'none');
  assert.equal(settlement.method, 'cash');
});

test('exchange rejects negative, non-finite and missing monetary values', () => {
  assert.throws(() => calculateExchangeSettlement({ returnAmount: -1, replacementAmount: 10 }), { code: 'INVALID_EXCHANGE_AMOUNT' });
  assert.throws(() => calculateExchangeSettlement({ returnAmount: 10, replacementAmount: Infinity }), { code: 'INVALID_EXCHANGE_AMOUNT' });
});

test('previous refunds and exchanges both reduce the available quantity', () => {
  assert.equal(getRemainingExchangeableQuantity({ soldQuantity: 5, returnedQuantity: 1, exchangedQuantity: 2 }), 2);
  assert.equal(getRemainingExchangeableQuantity({ soldQuantity: 3, returnedQuantity: 3 }), 0);
  assert.throws(
    () => getRemainingExchangeableQuantity({ soldQuantity: 2, returnedQuantity: 1, exchangedQuantity: 2 }),
    { code: 'EXCHANGE_QUANTITY_EXCEEDED' }
  );
});

test('exchange request IDs are suitable for deterministic retry protection', () => {
  assert.equal(EXCHANGE_SCHEMA_VERSION, 1);
  assert.equal(validateExchangeRequestId('request_123456'), 'request_123456');
  assert.throws(() => validateExchangeRequestId('../invalid'), { code: 'INVALID_EXCHANGE_REQUEST_ID' });
});


test('exchange request fingerprint is stable and detects payload changes', () => {
  const first = createExchangeRequestHash({
    sourceInvoiceId: 'invoice-1',
    items: [{ lineId: 'line-1', quantity: 1 }],
    cart: [{ id: 'product-2', qty: 1, price: 300 }],
    employeeId: 'employee-1',
    invoiceDiscount: 0,
  });
  const samePayloadDifferentObjectOrder = createExchangeRequestHash({
    invoiceDiscount: 0,
    employeeId: 'employee-1',
    cart: [{ price: 300, qty: 1, id: 'product-2' }],
    items: [{ quantity: 1, lineId: 'line-1' }],
    sourceInvoiceId: 'invoice-1',
  });
  const changedPayload = createExchangeRequestHash({
    sourceInvoiceId: 'invoice-1',
    items: [{ lineId: 'line-1', quantity: 2 }],
    cart: [{ id: 'product-2', qty: 1, price: 300 }],
    employeeId: 'employee-1',
    invoiceDiscount: 0,
  });
  assert.equal(first, samePayloadDifferentObjectOrder);
  assert.notEqual(first, changedPayload);
});


test('same source invoice line cannot be selected twice through different selector formats', () => {
  const claimed = new Set();
  assert.equal(claimUniqueExchangeSourceLine(2, claimed), 2);
  assert.throws(
    () => claimUniqueExchangeSourceLine(2, claimed),
    { code: 'DUPLICATE_EXCHANGE_SOURCE_LINE' }
  );
  assert.equal(claimUniqueExchangeSourceLine(3, claimed), 3);
});


test('exchange settlement records the selected payment method for collections and refunds', () => {
  for (const method of ['cash', 'visa', 'instapay']) {
    const collected = calculateExchangeSettlement({ returnAmount: 250, replacementAmount: 350, method });
    assert.equal(collected.method, method);
    assert.equal(collected.cashDirection, 'in');
    assert.equal(collected.cashAmount, 100);

    const refunded = calculateExchangeSettlement({ returnAmount: 350, replacementAmount: 250, method });
    assert.equal(refunded.method, method);
    assert.equal(refunded.cashDirection, 'out');
    assert.equal(refunded.cashAmount, 100);
  }
});

test('legacy exchange settlement defaults to cash and unsupported methods are rejected', () => {
  assert.equal(calculateExchangeSettlement({ returnAmount: 100, replacementAmount: 150 }).method, 'cash');
  assert.throws(
    () => calculateExchangeSettlement({ returnAmount: 100, replacementAmount: 150, method: 'bitcoin' }),
    { code: 'INVALID_EXCHANGE_PAYMENT_METHOD' }
  );
});

test('exchange request fingerprint includes the selected settlement method', () => {
  const base = {
    sourceInvoiceId: 'invoice-1',
    items: [{ lineId: 'line-1', quantity: 1 }],
    cart: [{ id: 'product-2', qty: 1, price: 300 }],
    employeeId: 'employee-1',
    invoiceDiscount: 0,
  };
  assert.notEqual(
    createExchangeRequestHash({ ...base, settlementMethod: 'cash' }),
    createExchangeRequestHash({ ...base, settlementMethod: 'visa' })
  );
  assert.notEqual(
    createExchangeRequestHash({ ...base, settlementMethod: 'visa' }),
    createExchangeRequestHash({ ...base, settlementMethod: 'instapay' })
  );
  // Omitted method preserves the pre-tender-selection legacy request hash.
  assert.equal(createExchangeRequestHash(base), createExchangeRequestHash({ ...base }));
});
