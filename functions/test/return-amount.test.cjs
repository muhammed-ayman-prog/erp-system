'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getReturnAmount } = require('../utils/returnAmount');

test('new explicit return amount is authoritative', () => {
  assert.equal(getReturnAmount({ amount: 225, price: 250, priceBasis: 'line_total', quantity: 3 }), 225);
});

test('existing APS refund records use price as the full line total', () => {
  assert.equal(getReturnAmount({ type: 'refund', price: 450, quantity: 2 }), 450);
});

test('unmarked legacy unit-price records still multiply by quantity', () => {
  assert.equal(getReturnAmount({ price: 225, quantity: 2 }), 450);
});

test('invalid and negative amounts remain invalid for server-side closing validation', () => {
  assert.equal(getReturnAmount({ amount: -1, price: 225, quantity: 2 }), -1);
  assert.equal(Number.isNaN(getReturnAmount({ price: 'invalid', quantity: 2 })), true);
  assert.equal(getReturnAmount(null), 0);
});
