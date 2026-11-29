/*
 * Focused unit checks for invoice-discount authorization.
 * Run from the project root:
 *   node .\functions\test\discount-permission-check.cjs
 *
 * This test does not require Firebase emulators; it exercises the exact
 * server-side guard used by createSale.
 */
'use strict';

const assert = require('node:assert/strict');
const { _assertDiscountPermission: assertDiscountPermission } = require('../sales');

assert.doesNotThrow(() => assertDiscountPermission({ role: 'owner' }, 50));
assert.doesNotThrow(() => assertDiscountPermission({ role: 'branch_manager' }, 50));
assert.doesNotThrow(() => assertDiscountPermission({ role: 'sales' }, 0));

for (const role of ['sales', 'assistant_manager', 'supervisor']) {
  assert.throws(
    () => assertDiscountPermission({ role }, 50),
    (error) => error?.code === 'permission-denied',
    `${role} must not be allowed to apply an invoice discount`
  );
}

process.stdout.write('PASS  Owner can apply invoice discounts\n');
process.stdout.write('PASS  Branch Manager can apply invoice discounts\n');
process.stdout.write('PASS  Sales with no discount remains allowed\n');
process.stdout.write('PASS  Sales, Assistant Manager and Supervisor cannot apply discounts\n');
process.stdout.write('\nInvoice discount permission checks: 4 passed, 0 failed.\n');
