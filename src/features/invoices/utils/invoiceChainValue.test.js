import test from 'node:test';
import assert from 'node:assert/strict';
import { getCurrentInvoiceChainValue } from './invoiceChainValue.js';

test('fully exchanged invoice shows the replacement invoice value, not zero', () => {
  const original = { id: 'sale-1', total: 450, refundedAmount: 450 };
  const exchanges = [{
    sourceInvoiceId: 'sale-1',
    replacementInvoiceId: 'replacement-1',
    replacementAmount: 600,
  }];
  const linkedInvoices = {
    'replacement-1': { id: 'replacement-1', total: 600, refundedAmount: 0 },
  };

  assert.equal(getCurrentInvoiceChainValue(original, exchanges, linkedInvoices), 600);
});

test('partial exchange adds the replacement value to the remaining original items', () => {
  const original = { id: 'sale-1', total: 1000, refundedAmount: 400 };
  const exchanges = [{
    sourceInvoiceId: 'sale-1',
    replacementInvoiceId: 'replacement-1',
    replacementAmount: 500,
  }];
  const linkedInvoices = {
    'replacement-1': { id: 'replacement-1', total: 500, refundedAmount: 0 },
  };

  assert.equal(getCurrentInvoiceChainValue(original, exchanges, linkedInvoices), 1100);
});

test('repeated exchange follows the latest replacement instead of double-counting old items', () => {
  const original = { id: 'sale-1', total: 450, refundedAmount: 450 };
  const exchanges = [
    { sourceInvoiceId: 'sale-1', replacementInvoiceId: 'replacement-1', replacementAmount: 600 },
    { sourceInvoiceId: 'replacement-1', replacementInvoiceId: 'replacement-2', replacementAmount: 500 },
  ];
  const linkedInvoices = {
    'replacement-1': { id: 'replacement-1', total: 600, refundedAmount: 600 },
    'replacement-2': { id: 'replacement-2', total: 500, refundedAmount: 0 },
  };

  assert.equal(getCurrentInvoiceChainValue(original, exchanges, linkedInvoices), 500);
});

test('partial cash refund on a replacement invoice reduces the chain value', () => {
  const original = { id: 'sale-1', total: 450, refundedAmount: 450 };
  const exchanges = [{
    sourceInvoiceId: 'sale-1',
    replacementInvoiceId: 'replacement-1',
    replacementAmount: 600,
  }];
  const linkedInvoices = {
    'replacement-1': { id: 'replacement-1', total: 600, refundedAmount: 100 },
  };

  assert.equal(getCurrentInvoiceChainValue(original, exchanges, linkedInvoices), 500);
});

test('invoice without exchanges keeps its ordinary net value', () => {
  assert.equal(getCurrentInvoiceChainValue({ id: 'sale-1', total: 500, refundedAmount: 100 }), 400);
});

test('missing linked replacement document falls back to the canonical exchange amount', () => {
  const original = { id: 'sale-1', total: 450, refundedAmount: 450 };
  const exchanges = [{
    sourceInvoiceId: 'sale-1',
    replacementInvoiceId: 'replacement-1',
    replacementAmount: 600,
  }];

  assert.equal(getCurrentInvoiceChainValue(original, exchanges, {}), 600);
});
