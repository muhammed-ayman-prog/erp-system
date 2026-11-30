/*
 * Focused tests for the per-piece EGP 50 cap, invoice discount ceiling, and
 * partial-refund allocation. No Firebase emulator is required.
 * Run from the project root:
 *   node .\functions\test\sale-discount-policy-check.cjs
 */
'use strict';

const assert = require('node:assert/strict');
const {
  MAX_ITEM_DISCOUNT,
  calculateItemDiscountTotal,
  calculateInvoiceTotal,
  calculateRefundLineBreakdown,
} = require('../utils/saleDiscounts');

assert.equal(MAX_ITEM_DISCOUNT, 50);

const cart = [
  { containerType: 'bottle', price: 200, qty: 2, unitDiscount: 50 },
  { containerType: 'box', price: 100, qty: 1, unitDiscount: 25 },
];
assert.equal(calculateItemDiscountTotal(cart), 125);
assert.equal(calculateItemDiscountTotal([{ containerType: 'bottle', price: 80, qty: 1 }]), 0);
assert.throws(
  () => calculateItemDiscountTotal([{ containerType: 'bottle', price: 200, qty: 1, unitDiscount: 50.01 }]),
  (error) => error?.code === 'ITEM_DISCOUNT_LIMIT_EXCEEDED'
);
assert.throws(
  () => calculateItemDiscountTotal([{ containerType: 'bottle', price: 40, qty: 1, unitDiscount: 45 }]),
  (error) => error?.code === 'ITEM_DISCOUNT_EXCEEDS_PRICE'
);
assert.throws(
  () => calculateItemDiscountTotal([{ containerType: 'bottle', price: 100, qty: 1, unitDiscount: -1 }]),
  (error) => error?.code === 'INVALID_ITEM_DISCOUNT'
);

assert.equal(calculateInvoiceTotal(500, 125, 375), 0);
assert.throws(
  () => calculateInvoiceTotal(500, 125, 375.01),
  (error) => error?.code === 'INVOICE_DISCOUNT_EXCEEDS_REMAINING'
);

const refund = calculateRefundLineBreakdown([
  {
    refundQty: 1,
    originalItem: { containerType: 'bottle', price: 100, qty: 2, unitDiscount: 25 },
    grossAmount: 100,
  },
], {
  invoiceSubtotal: 200,
  itemDiscountTotal: 50,
  invoiceDiscount: 20,
});
assert.equal(refund.itemDiscountShareTotal, 25);
assert.equal(refund.invoiceDiscountShareTotal, 10);
assert.equal(refund.proportionalRefundAmount, 65);
assert.equal(refund.lines[0].amount, 65);

const oilRefund = calculateRefundLineBreakdown([
  {
    refundQty: 5,
    isOil: true,
    originalItem: { containerType: 'oil', price: 100, qty: 1, selectedMl: 10, unitDiscount: 20 },
    grossAmount: 50,
  },
], {
  invoiceSubtotal: 100,
  itemDiscountTotal: 20,
  invoiceDiscount: 0,
});
assert.equal(oilRefund.itemDiscountShareTotal, 10);
assert.equal(oilRefund.proportionalRefundAmount, 40);

process.stdout.write('PASS  Optional item discounts are calculated per piece\n');
process.stdout.write('PASS  Item discounts above EGP 50 are rejected\n');
process.stdout.write('PASS  Item discounts above the unit price are rejected\n');
process.stdout.write('PASS  Invoice discount cannot make the invoice total negative\n');
process.stdout.write('PASS  Partial refunds allocate item and invoice discounts correctly\n');
process.stdout.write('PASS  Partial oil refunds prorate the per-line discount by refunded ml\n');
process.stdout.write('\nSale discount policy checks: 6 passed, 0 failed.\n');
