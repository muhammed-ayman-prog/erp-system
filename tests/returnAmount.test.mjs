import test from 'node:test';
import assert from 'node:assert/strict';
import { getReturnAmount } from '../src/utils/returnAmount.js';

test('new line-total refund records are not multiplied by quantity', () => {
  assert.equal(getReturnAmount({ amount: 450, price: 450, priceBasis: 'line_total', quantity: 2 }), 450);
});

test('existing APS type=refund records keep their stored line-total semantics', () => {
  assert.equal(getReturnAmount({ type: 'refund', price: 450, quantity: 2 }), 450);
});

test('legacy per-unit records without a line-total marker retain quantity multiplication', () => {
  assert.equal(getReturnAmount({ price: 225, quantity: 2 }), 450);
});

test('explicit monetary amount takes precedence over compatibility price fields', () => {
  assert.equal(getReturnAmount({ amount: 100, price: 125, priceBasis: 'line_total', quantity: 3 }), 100);
});

test('invalid and negative values fail closed at zero', () => {
  assert.equal(getReturnAmount({ amount: -5, price: 20, quantity: 2 }), 0);
  assert.equal(getReturnAmount({ price: 'not-a-number', quantity: 2 }), 0);
  assert.equal(getReturnAmount(null), 0);
});
