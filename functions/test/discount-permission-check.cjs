/*
 * Owner-only invoice discount authorization checks.
 * Run from the project root:
 *   node .\functions\test\discount-permission-check.cjs
 */
'use strict';

const assert = require('node:assert/strict');
const { canApplyInvoiceDiscount } = require('../utils/saleDiscounts');

assert.equal(canApplyInvoiceDiscount('owner', 50000), true);
assert.equal(canApplyInvoiceDiscount('owner', 0), true);
assert.equal(canApplyInvoiceDiscount('sales', 0), true);
assert.equal(canApplyInvoiceDiscount('branch_manager', 0), true);

for (const role of ['branch_manager', 'sales', 'assistant_manager', 'supervisor']) {
  assert.equal(
    canApplyInvoiceDiscount(role, 0.01),
    false,
    `${role} must not be allowed to apply an invoice-level discount`
  );
}

process.stdout.write('PASS  Owner can apply an unrestricted invoice discount\n');
process.stdout.write('PASS  Zero invoice discount remains allowed for POS roles\n');
process.stdout.write('PASS  Branch Manager, Sales, Assistant Manager and Supervisor cannot apply invoice discounts\n');
process.stdout.write('\nInvoice discount permission checks: 3 passed, 0 failed.\n');
