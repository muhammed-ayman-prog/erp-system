import test from 'node:test';
import assert from 'node:assert/strict';
import { getInvoiceTableDisplayTotal } from './invoiceChainValue.js';

test('invoice list shows current replacement value instead of zero after full exchange', () => {
  const original = { id: 'sale-1', total: 450, newTotal: 0, refundedAmount: 450 };
  const exchanges = [{ sourceInvoiceId: 'sale-1', replacementInvoiceId: 'replacement-1', replacementAmount: 600 }];
  const invoices = new Map([
    ['sale-1', original],
    ['replacement-1', { id: 'replacement-1', total: 600, refundedAmount: 0 }],
  ]);
  const exchangeIds = new Set(['sale-1', 'replacement-1']);

  assert.equal(getInvoiceTableDisplayTotal(original, exchanges, invoices, exchangeIds), 600);
});

test('invoice list follows a second exchange on the replacement invoice without double counting', () => {
  const original = { id: 'sale-1', total: 450, newTotal: 0, refundedAmount: 450 };
  const replacement1 = { id: 'replacement-1', total: 600, newTotal: 0, refundedAmount: 600 };
  const exchanges = [
    { sourceInvoiceId: 'sale-1', replacementInvoiceId: 'replacement-1', replacementAmount: 600 },
    { sourceInvoiceId: 'replacement-1', replacementInvoiceId: 'replacement-2', replacementAmount: 500 },
  ];
  const invoices = new Map([
    ['sale-1', original],
    ['replacement-1', replacement1],
    ['replacement-2', { id: 'replacement-2', total: 500, refundedAmount: 0 }],
  ]);
  const exchangeIds = new Set(['sale-1', 'replacement-1', 'replacement-2']);

  assert.equal(getInvoiceTableDisplayTotal(original, exchanges, invoices, exchangeIds), 500);
  assert.equal(getInvoiceTableDisplayTotal(replacement1, exchanges, invoices, exchangeIds), 500);
});

test('ordinary invoice rows keep their existing newTotal display', () => {
  const invoice = { id: 'sale-2', total: 500, newTotal: 300, refundedAmount: 200 };
  assert.equal(getInvoiceTableDisplayTotal(invoice, [], new Map(), new Set()), 300);
});

test('cancelled invoice rows always show zero', () => {
  const invoice = { id: 'sale-3', total: 500, status: 'cancelled' };
  assert.equal(getInvoiceTableDisplayTotal(invoice, [], new Map(), new Set()), 0);
});
