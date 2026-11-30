const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isPhoneFieldName,
  isPrivateFieldName,
  maskPhoneNumber,
  sanitizeAuditValue,
} = require('../utils/auditSanitizer');

test('removes cost, profit and margin fields recursively', () => {
  const input = {
    amount: 1200,
    details: {
      unitCost: 80,
      oilCostPerMl: 1.5,
      totalProfit: 450,
      marginPercent: 35,
      item: { sellingPrice: 250, costPrice: 90 },
    },
  };

  assert.deepEqual(sanitizeAuditValue(input), {
    amount: 1200,
    details: {
      item: { sellingPrice: 250 },
    },
  });
});

test('removes credentials and secret fields with normalized key names', () => {
  const input = {
    password: 'pw',
    access_token: 'token-value',
    apiKey: 'key-value',
    serviceAccountKey: 'service-account',
    nested: { private_key: 'private', note: 'safe' },
  };

  assert.deepEqual(sanitizeAuditValue(input), {
    nested: { note: 'safe' },
  });
});

test('masks phone fields and preserves only the last four digits', () => {
  const input = {
    customerPhone: '+20 10 1234 5678',
    mobileNumber: '01123456789',
    contact: { telephone: '0223456789' },
    note: 'Customer asked to call after 5',
  };

  assert.deepEqual(sanitizeAuditValue(input), {
    customerPhone: '••••5678',
    mobileNumber: '••••6789',
    contact: { telephone: '••••6789' },
    note: 'Customer asked to call after 5',
  });
});

test('masks numeric phone values and fully masks values with four or fewer digits', () => {
  assert.equal(maskPhoneNumber(1012345678), '••••5678');
  assert.equal(maskPhoneNumber('1234'), '[masked]');
  assert.equal(maskPhoneNumber(''), '');
});

test('preserves operational and accounting fields needed by the owner', () => {
  const input = {
    total: 1500,
    subtotal: 1600,
    discount: 100,
    paymentMethod: 'cash',
    payments: [
      { method: 'cash', amount: 1000 },
      { method: 'visa', amount: 500 },
    ],
    actualCash: 2000,
    expectedVisa: 500,
    quantity: 3,
    businessDate: '2026-11-30',
  };

  assert.deepEqual(sanitizeAuditValue(input), input);
});

test('handles arrays of records and removes secrets inside each record', () => {
  const input = {
    items: [
      { productId: 'p1', quantity: 2, unitCost: 15 },
      { productId: 'p2', quantity: 1, totalProfit: 20 },
    ],
  };

  assert.deepEqual(sanitizeAuditValue(input), {
    items: [
      { productId: 'p1', quantity: 2 },
      { productId: 'p2', quantity: 1 },
    ],
  });
});

test('bounds long strings, arrays, objects and recursion depth', () => {
  const longText = 'x'.repeat(2500);
  const manyItems = Array.from({ length: 60 }, (_, index) => index);
  let deeplyNested = { value: 'end' };
  for (let index = 0; index < 8; index += 1) {
    deeplyNested = { child: deeplyNested };
  }

  const result = sanitizeAuditValue({ longText, manyItems, deeplyNested });
  assert.equal(result.longText.length, 2000);
  assert.equal(result.manyItems.length, 50);
  assert.equal(result.deeplyNested.child.child.child.child.child, '[truncated]');
});

test('converts Date and Firestore-like Timestamp values to ISO strings', () => {
  const date = new Date('2026-11-30T08:00:00.000Z');
  const timestamp = { toDate: () => date };

  assert.deepEqual(sanitizeAuditValue({ date, timestamp }), {
    date: '2026-11-30T08:00:00.000Z',
    timestamp: '2026-11-30T08:00:00.000Z',
  });
});

test('handles circular references without throwing', () => {
  const input = { note: 'safe' };
  input.self = input;

  assert.deepEqual(sanitizeAuditValue(input), {
    note: 'safe',
    self: '[circular]',
  });
});

test('recognizes phone and private field names after normalization', () => {
  assert.equal(isPhoneFieldName('customer_phone'), true);
  assert.equal(isPhoneFieldName('mobileNumber'), true);
  assert.equal(isPhoneFieldName('telephone'), true);
  assert.equal(isPrivateFieldName('gross_profit'), true);
  assert.equal(isPrivateFieldName('refreshToken'), true);
  assert.equal(isPrivateFieldName('paymentMethod'), false);
});
