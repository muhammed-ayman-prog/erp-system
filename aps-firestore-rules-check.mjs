import fs from 'node:fs';
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-erp-operations';
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [HOST, PORT_TEXT] = EMULATOR_HOST.split(':');
const PORT = Number(PORT_TEXT || 8080);
const RULES = fs.readFileSync('firestore.rules', 'utf8');

const ids = {
  owner: 'qa-rules-owner',
  supervisor: 'qa-rules-supervisor',
  manager: 'qa-rules-manager',
  assistant: 'qa-rules-assistant',
  sales: 'qa-rules-sales',
  branchA: 'qa-rules-branch-a',
  branchB: 'qa-rules-branch-b',
  employeeA: 'qa-rules-employee-a',
  employeeB: 'qa-rules-employee-b',
};

const fixtures = [
  ['users', ids.owner], ['users', ids.supervisor], ['users', ids.manager],
  ['users', ids.assistant], ['users', ids.sales],
  ['branches', ids.branchA], ['branches', ids.branchB],
  ['inventory', 'qa-rules-inventory-a'], ['inventory', 'qa-rules-inventory-b'],
  ['products', 'qa-rules-product-a'], ['pricing', 'qa-rules-pricing-a'],
  ['stock', 'qa-rules-stock-a'], ['stock', 'qa-rules-stock-b'], ['stockFinancials', 'qa-rules-stock-cost-a'],
  ['sales', 'qa-rules-sale-a'], ['sales', 'qa-rules-sale-other-employee'],
  ['saleFinancials', 'qa-rules-sale-financial-a'],
  ['monthlyTargets', 'qa-rules-monthly-target-a'],
  ['monthlyEmployeeTargets', 'qa-rules-employee-target-a'],
  ['monthlyEmployeeTargets', 'qa-rules-employee-target-b'],
  ['customers', 'qa-rules-customer-a'], ['logs', 'qa-rules-log-a'],
  ['expenses', 'qa-rules-expense-a'], ['expenses', 'qa-rules-expense-b'],
  ['dailyClosings', 'qa-rules-closing-a'], ['dailyClosings', 'qa-rules-closing-b'],
  ['purchases', 'qa-rules-purchase-a'], ['purchases', 'qa-rules-purchase-b'],
  ['counters', ids.branchA], ['counters', ids.branchB],
  ['returned_items', 'qa-rules-returned-item-a'],
];

let env;
let passed = 0;

async function allow(label, operation) {
  await assertSucceeds(operation);
  passed += 1;
  console.log(`PASS  ALLOW  ${label}`);
}

async function deny(label, operation) {
  await assertFails(operation);
  passed += 1;
  console.log(`PASS  DENY   ${label}`);
}

async function seed() {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const users = [
      [ids.owner, { role: 'owner', status: 'active', branchIds: [] }],
      [ids.supervisor, { role: 'supervisor', status: 'active', branchIds: [ids.branchA] }],
      [ids.manager, { role: 'branch_manager', status: 'active', branchIds: [ids.branchA] }],
      [ids.assistant, { role: 'assistant_manager', status: 'active', branchIds: [ids.branchA] }],
      [ids.sales, {
        role: 'sales', status: 'active', branchIds: [ids.branchA], branchId: ids.branchA,
        employeeIdsByBranch: { [ids.branchA]: [ids.employeeA] },
        employeeIds: [ids.employeeA],
      }],
    ];
    for (const [id, data] of users) await setDoc(doc(db, 'users', id), data);

    const docs = [
      ['branches', ids.branchA, { name: 'QA Rules Branch A', code: 'QA-RULE-A' }],
      ['branches', ids.branchB, { name: 'QA Rules Branch B', code: 'QA-RULE-B' }],
      ['inventory', 'qa-rules-inventory-a', { branchId: ids.branchA, quantity: 5 }],
      ['inventory', 'qa-rules-inventory-b', { branchId: ids.branchB, quantity: 9 }],
      ['products', 'qa-rules-product-a', { name: 'QA Product' }],
      ['pricing', 'qa-rules-pricing-a', { price: 100 }],
      ['stock', 'qa-rules-stock-a', { branchId: ids.branchA, quantity: 5 }],
      ['stock', 'qa-rules-stock-b', { branchId: ids.branchB, quantity: 8 }],
      ['stockFinancials', 'qa-rules-stock-cost-a', { branchId: ids.branchA, totalCost: 100 }],
      ['sales', 'qa-rules-sale-a', { branchId: ids.branchA, employeeId: ids.employeeA, total: 100 }],
      ['sales', 'qa-rules-sale-other-employee', { branchId: ids.branchA, employeeId: ids.employeeB, total: 200 }],
      ['saleFinancials', 'qa-rules-sale-financial-a', { branchId: ids.branchA, profit: 70 }],
      ['monthlyTargets', 'qa-rules-monthly-target-a', { branchId: ids.branchA, month: '2099-01', branchTarget: { amount: 1000 } }],
      ['monthlyEmployeeTargets', 'qa-rules-employee-target-a', { branchId: ids.branchA, month: '2099-01', employeeId: ids.employeeA, amount: 100 }],
      ['monthlyEmployeeTargets', 'qa-rules-employee-target-b', { branchId: ids.branchA, month: '2099-01', employeeId: ids.employeeB, amount: 200 }],
      ['customers', 'qa-rules-customer-a', { name: 'QA Customer' }],
      ['logs', 'qa-rules-log-a', { action: 'QA_TEST' }],
      ['expenses', 'qa-rules-expense-a', { branchId: ids.branchA, amount: 20 }],
      ['expenses', 'qa-rules-expense-b', { branchId: ids.branchB, amount: 30 }],
      ['dailyClosings', 'qa-rules-closing-a', { branchId: ids.branchA, date: '2099-01-01' }],
      ['dailyClosings', 'qa-rules-closing-b', { branchId: ids.branchB, date: '2099-01-01' }],
      ['purchases', 'qa-rules-purchase-a', { branchId: ids.branchA, quantity: 2 }],
      ['purchases', 'qa-rules-purchase-b', { branchId: ids.branchB, quantity: 3 }],
      ['counters', ids.branchA, { lastNumber: 0 }],
      ['counters', ids.branchB, { lastNumber: 0 }],
      ['returned_items', 'qa-rules-returned-item-a', { branchId: ids.branchA, quantity: 1 }],
    ];
    for (const [collection, id, data] of docs) await setDoc(doc(db, collection, id), data);
  });
}

async function cleanup() {
  if (!env) return;
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const { deleteDoc } = await import('firebase/firestore');
    for (const [collection, id] of fixtures) {
      await deleteDoc(doc(db, collection, id));
    }
  });
}

try {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: HOST, port: PORT, rules: RULES },
  });
  await seed();

  const ownerDb = env.authenticatedContext(ids.owner).firestore();
  const supervisorDb = env.authenticatedContext(ids.supervisor).firestore();
  const managerDb = env.authenticatedContext(ids.manager).firestore();
  const assistantDb = env.authenticatedContext(ids.assistant).firestore();
  const salesDb = env.authenticatedContext(ids.sales).firestore();
  const anonymousDb = env.unauthenticatedContext().firestore();

  // Owner access to protected branch and private financial records.
  await allow('Owner reads any branch', getDoc(doc(ownerDb, 'branches', ids.branchB)));
  await allow('Owner reads customer records', getDoc(doc(ownerDb, 'customers', 'qa-rules-customer-a')));
  await allow('Owner reads sale financials', getDoc(doc(ownerDb, 'saleFinancials', 'qa-rules-sale-financial-a')));
  await allow('Owner reads stock financials', getDoc(doc(ownerDb, 'stockFinancials', 'qa-rules-stock-cost-a')));
  await allow('Owner reads audit logs', getDoc(doc(ownerDb, 'logs', 'qa-rules-log-a')));

  // Sales user: branch-scoped operational access and own employee records only.
  await allow('Sales reads assigned branch', getDoc(doc(salesDb, 'branches', ids.branchA)));
  await deny('Sales cannot read another branch', getDoc(doc(salesDb, 'branches', ids.branchB)));
  await allow('Sales reads assigned-branch inventory', getDoc(doc(salesDb, 'inventory', 'qa-rules-inventory-a')));
  await deny('Sales cannot read other-branch inventory', getDoc(doc(salesDb, 'inventory', 'qa-rules-inventory-b')));
  await allow('Sales reads own linked invoice', getDoc(doc(salesDb, 'sales', 'qa-rules-sale-a')));
  await deny('Sales cannot read another employee invoice', getDoc(doc(salesDb, 'sales', 'qa-rules-sale-other-employee')));
  await allow('Sales reads own employee target', getDoc(doc(salesDb, 'monthlyEmployeeTargets', 'qa-rules-employee-target-a')));
  await deny('Sales cannot read another employee target', getDoc(doc(salesDb, 'monthlyEmployeeTargets', 'qa-rules-employee-target-b')));
  await deny('Sales cannot read branch targets', getDoc(doc(salesDb, 'monthlyTargets', 'qa-rules-monthly-target-a')));
  await allow('Sales can read catalogue products', getDoc(doc(salesDb, 'products', 'qa-rules-product-a')));
  await allow('Sales can read product pricing', getDoc(doc(salesDb, 'pricing', 'qa-rules-pricing-a')));
  await deny('Sales cannot read stock ledger', getDoc(doc(salesDb, 'stock', 'qa-rules-stock-a')));
  await deny('Sales cannot read customer PII', getDoc(doc(salesDb, 'customers', 'qa-rules-customer-a')));
  await deny('Sales cannot read sale financials', getDoc(doc(salesDb, 'saleFinancials', 'qa-rules-sale-financial-a')));
  await deny('Sales cannot read stock cost ledger', getDoc(doc(salesDb, 'stockFinancials', 'qa-rules-stock-cost-a')));
  await deny('Sales cannot read audit logs', getDoc(doc(salesDb, 'logs', 'qa-rules-log-a')));
  await deny('Sales cannot read expenses', getDoc(doc(salesDb, 'expenses', 'qa-rules-expense-a')));
  await deny('Sales cannot read purchases', getDoc(doc(salesDb, 'purchases', 'qa-rules-purchase-a')));
  await allow('Sales reads assigned branch invoice counter', getDoc(doc(salesDb, 'counters', ids.branchA)));
  await deny('Sales cannot read another branch counter', getDoc(doc(salesDb, 'counters', ids.branchB)));
  await allow('Sales reads operational returned item in own branch', getDoc(doc(salesDb, 'returned_items', 'qa-rules-returned-item-a')));
  await deny('Sales cannot create invoice directly in Firestore', setDoc(doc(salesDb, 'sales', 'qa-rules-sales-write-attempt'), { branchId: ids.branchA, employeeId: ids.employeeA }));
  await deny('Sales cannot read another user profile', getDoc(doc(salesDb, 'users', ids.owner)));
  await allow('Sales can read own user profile', getDoc(doc(salesDb, 'users', ids.sales)));

  // Manager roles are restricted to assigned branch data.
  await allow('Supervisor reads assigned-branch stock ledger', getDoc(doc(supervisorDb, 'stock', 'qa-rules-stock-a')));
  await deny('Supervisor cannot read other-branch stock ledger', getDoc(doc(supervisorDb, 'stock', 'qa-rules-stock-b')));
  await allow('Supervisor reads assigned-branch monthly target', getDoc(doc(supervisorDb, 'monthlyTargets', 'qa-rules-monthly-target-a')));
  await allow('Supervisor reads assigned-branch expenses', getDoc(doc(supervisorDb, 'expenses', 'qa-rules-expense-a')));
  await deny('Supervisor cannot read other-branch expenses', getDoc(doc(supervisorDb, 'expenses', 'qa-rules-expense-b')));
  await allow('Supervisor reads assigned-branch daily closing', getDoc(doc(supervisorDb, 'dailyClosings', 'qa-rules-closing-a')));
  await deny('Supervisor cannot read other-branch daily closing', getDoc(doc(supervisorDb, 'dailyClosings', 'qa-rules-closing-b')));
  await allow('Branch Manager reads assigned-branch expenses', getDoc(doc(managerDb, 'expenses', 'qa-rules-expense-a')));
  await deny('Branch Manager cannot read other-branch expenses', getDoc(doc(managerDb, 'expenses', 'qa-rules-expense-b')));
  await allow('Branch Manager reads assigned-branch daily closing', getDoc(doc(managerDb, 'dailyClosings', 'qa-rules-closing-a')));
  await deny('Assistant Manager cannot read daily closing', getDoc(doc(assistantDb, 'dailyClosings', 'qa-rules-closing-a')));
  await allow('Assistant Manager reads assigned-branch expenses', getDoc(doc(assistantDb, 'expenses', 'qa-rules-expense-a')));
  await deny('Assistant Manager cannot read branch target document', getDoc(doc(assistantDb, 'monthlyTargets', 'qa-rules-monthly-target-a')));

  // Unauthenticated requests must be denied.
  await deny('Unauthenticated user cannot read products', getDoc(doc(anonymousDb, 'products', 'qa-rules-any-product')));

  console.log(`\nFirestore Rules Emulator checks passed: ${passed}`);
  console.log('These are Rules-level checks against the local emulator, not production.');
} catch (error) {
  console.error('\nFIRESTORE RULES CHECK FAILED');
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  try { await cleanup(); } catch (cleanupError) { console.error('Fixture cleanup warning:', cleanupError?.message || cleanupError); }
  if (env) await env.cleanup();
}
