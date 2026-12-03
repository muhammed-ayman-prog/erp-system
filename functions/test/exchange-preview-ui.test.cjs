const test = require('node:test');
const assert = require('node:assert/strict');

let exchangePreview;
test.before(async () => {
  exchangePreview = await import('../../src/features/invoices/utils/exchangePreview.js');
});

test('replacement piece discounts remain optional and are calculated only for selected lines', () => {
  const result = exchangePreview.calculateReplacementTotals([
    { containerType: 'bottle', price: 300, qty: 1, unitDiscount: 50 },
    { containerType: 'Ready', price: 400, qty: 1, unitDiscount: 0 },
    { containerType: 'box', price: 250, qty: 2, unitDiscount: 25 },
  ]);

  assert.equal(result.subtotal, 1200);
  assert.equal(result.itemDiscountTotal, 100);
  assert.equal(result.total, 1100);
});

test('replacement piece discount is capped at the lower of EGP 50 or item unit price', () => {
  const result = exchangePreview.calculateReplacementTotals([
    { containerType: 'bottle', price: 20, qty: 2, unitDiscount: 50 },
  ]);

  assert.equal(result.subtotal, 40);
  assert.equal(result.itemDiscountTotal, 40);
  assert.equal(result.total, 0);
});

test('pure-oil discount is capped against the selected oil line value, not millilitres', () => {
  const result = exchangePreview.calculateReplacementTotals([
    { containerType: 'oil', pricePerMl: 0.5, selectedMl: 40, unitDiscount: 50 },
  ]);

  assert.equal(result.subtotal, 20);
  assert.equal(result.itemDiscountTotal, 20);
  assert.equal(result.total, 0);
});

test('invoice-level replacement discount is available only to the owner', () => {
  const cart = [{ containerType: 'bottle', price: 300, qty: 1, unitDiscount: 25 }];
  const owner = exchangePreview.calculateReplacementTotals(cart, 100, true);
  const supervisor = exchangePreview.calculateReplacementTotals(cart, 100, false);

  assert.equal(owner.invoiceDiscount, 100);
  assert.equal(owner.total, 175);
  assert.equal(supervisor.invoiceDiscount, 0);
  assert.equal(supervisor.total, 275);
});

test('returned quantities from both refunds and previous exchanges reduce what can be exchanged', () => {
  const invoice = {
    items: [{ saleLineId: 'line-1', qty: 3, price: 300, containerType: 'bottle' }],
  };
  const history = [
    { sourceLineId: 'line-1', quantity: 1, type: 'refund' },
    { sourceLineId: 'line-1', quantity: 1, type: 'exchange', exchangeId: 'ex-1' },
  ];
  const [line] = exchangePreview.getInvoiceAvailableReturnLines(invoice, history);

  assert.equal(line.soldQuantity, 3);
  assert.equal(line.alreadyReturned, 2);
  assert.equal(line.availableQuantity, 1);
});

test('exchange preview matches the backend refund calculation when both discount levels apply', () => {
  const { calculateRefundLineBreakdown } = require('../utils/saleDiscounts');
  const invoice = {
    subtotal: 1000,
    itemDiscountTotal: 80,
    invoiceDiscount: 100,
    total: 820,
    items: [
      { saleLineId: 'line-french', qty: 1, price: 300, unitDiscount: 50, containerType: 'bottle' },
      { saleLineId: 'line-oriental', qty: 1, price: 400, unitDiscount: 0, containerType: 'bottle' },
      { saleLineId: 'line-musk', qty: 1, price: 300, unitDiscount: 30, containerType: 'bottle' },
    ],
  };

  const preview = exchangePreview.calculateExchangeReturnPreview(invoice, { 0: 1 });
  const backend = calculateRefundLineBreakdown([
    { refundQty: 1, originalItem: invoice.items[0], grossAmount: 300 },
  ], {
    invoiceSubtotal: 1000,
    itemDiscountTotal: 80,
    invoiceDiscount: 100,
  });

  assert.equal(preview.returnAmount, backend.proportionalRefundAmount);
  assert.equal(preview.returnAmount, 222.83);
});

test('exchanging every remaining invoice line reconciles to the exact remaining net invoice amount', () => {
  const invoice = {
    subtotal: 1000,
    itemDiscountTotal: 80,
    invoiceDiscount: 100,
    total: 820,
    items: [
      { saleLineId: 'line-french', qty: 1, price: 300, unitDiscount: 50, containerType: 'bottle' },
      { saleLineId: 'line-oriental', qty: 1, price: 400, unitDiscount: 0, containerType: 'bottle' },
      { saleLineId: 'line-musk', qty: 1, price: 300, unitDiscount: 30, containerType: 'bottle' },
    ],
  };

  const preview = exchangePreview.calculateExchangeReturnPreview(invoice, { 0: 1, 1: 1, 2: 1 });
  assert.equal(preview.returnAmount, 820);
});
