import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTargetPerformance } from '../src/features/targets/utils/targetPerformance.js';

test('exchange merchandise credit reduces monthly branch and original seller target actuals', () => {
  const result = calculateTargetPerformance({
    month: '2026-12',
    branches: [{
      id: 'branch-1',
      name: 'Branch 1',
      employees: [
        { id: 'seller-original', name: 'Original Seller' },
        { id: 'seller-replacement', name: 'Replacement Seller' },
      ],
    }],
    sales: [
      {
        id: 'original-invoice',
        branchId: 'branch-1',
        branchName: 'Branch 1',
        employeeId: 'seller-original',
        employeeName: 'Original Seller',
        businessDate: '2026-12-01',
        total: 900,
        items: [{ qty: 1, containerType: 'ready' }],
      },
      {
        id: 'replacement-invoice',
        branchId: 'branch-1',
        branchName: 'Branch 1',
        employeeId: 'seller-replacement',
        employeeName: 'Replacement Seller',
        businessDate: '2026-12-02',
        total: 400,
        items: [{ qty: 1, containerType: 'ready' }],
        isExchangeReplacement: true,
      },
    ],
    returns: [{
      id: 'exchange-return',
      invoiceDocId: 'original-invoice',
      branchId: 'branch-1',
      branchName: 'Branch 1',
      employeeId: 'seller-original',
      employeeName: 'Original Seller',
      businessDate: '2026-12-02',
      type: 'exchange',
      isExchange: true,
      price: 270,
      amount: 270,
      priceBasis: 'line_total',
      quantity: 1,
      container: 'READY',
    }],
  });

  assert.equal(result.branchRows[0].actualAmount, 1030);
  assert.equal(result.employeeRows.find((row) => row.employeeId === 'seller-original').actualAmount, 630);
  assert.equal(result.employeeRows.find((row) => row.employeeId === 'seller-replacement').actualAmount, 400);
});

test('exchange return credits are excluded from target months other than their issue month', () => {
  const result = calculateTargetPerformance({
    month: '2026-11',
    branches: [{ id: 'branch-1', name: 'Branch 1', employees: [] }],
    sales: [{ id: 'invoice-1', branchId: 'branch-1', businessDate: '2026-11-15', total: 500, items: [] }],
    returns: [{
      invoiceDocId: 'invoice-1', branchId: 'branch-1', businessDate: '2026-12-01',
      type: 'exchange', amount: 100, price: 100, priceBasis: 'line_total', quantity: 1,
    }],
  });

  assert.equal(result.branchRows[0].actualAmount, 500);
});
