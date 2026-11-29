/*
 * APS Cloud Functions authorization/integration checks.
 * Runs ONLY against the local Firebase Emulator project demo-erp-operations.
 * Requires the Functions emulator, Auth emulator and Firestore emulator to be running.
 * No third-party package is required; uses firebase-admin already installed in functions/.
 */
'use strict';

const { randomUUID } = require('node:crypto');

const PROJECT_ID = 'demo-erp-operations';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1:8080';
const FUNCTIONS_HOST = '127.0.0.1:5001';
const REGION = 'us-central1';
const RUN_ID = randomUUID().replace(/-/g, '').slice(0, 12);
const PASSWORD = `APS-QA-${randomUUID().slice(0, 8)}!`;
const PREFIX = `qa-fn-${RUN_ID}`;

process.env.GCLOUD_PROJECT = PROJECT_ID;
process.env.GOOGLE_CLOUD_PROJECT = PROJECT_ID;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: PROJECT_ID });
process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_HOST;

const admin = require('firebase-admin');
const app = admin.apps.length ? admin.app() : admin.initializeApp({ projectId: PROJECT_ID });
const db = admin.firestore(app);
const auth = admin.auth(app);

const authUsers = [];
const userDocs = [];
const branchIds = [];
const counterIds = [];
const cleanupDocs = new Map();
const testResults = [];

const branchA = `${PREFIX}-branch-a`;
const branchB = `${PREFIX}-branch-b`;
const branchEmployeeA = `${PREFIX}-employee-a`;
const branchEmployeeB = `${PREFIX}-employee-b`;
const productId = `${PREFIX}-product`;
const customerId = `${PREFIX}-customer`;
let createdPurchaseId = null;
let wasteOperationId = null;
let transferRequestId = null;

function dateInCairo() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function normalizeStatus(status) {
  return String(status || '').replace(/-/g, '_').toUpperCase();
}

async function createAuthUser(role, branchIdsForUser = [], options = {}) {
  const email = `${role}-${randomUUID().slice(0, 8)}@aps.local`;
  const record = await auth.createUser({
    email,
    password: PASSWORD,
    displayName: `QA ${role}`,
    disabled: false,
  });
  authUsers.push(record.uid);

  const assignments = options.employeeAssignments || [];
  const employeeIds = assignments.map((entry) => entry.employeeId);
  const employeeIdsByBranch = Object.fromEntries(assignments.map((entry) => [entry.branchId, [entry.employeeId]]));
  if (!options.omitProfile) {
    const userData = {
      name: `QA ${role}`,
      email,
      role,
      branchIds: branchIdsForUser,
      employeeAssignments: assignments,
      employeeIds,
      employeeIdsByBranch,
      status: options.status || 'active',
    };
    await db.collection('users').doc(record.uid).set(userData);
    userDocs.push(record.uid);
  }

  const token = options.omitProfile
    ? await signIn(email)
    : await signIn(email);
  return { uid: record.uid, email, token, role, branchIds: branchIdsForUser };
}

async function signIn(email) {
  const response = await fetch(
    `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
    }
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.idToken) {
    throw new Error(`Auth Emulator sign-in failed for ${email}: ${JSON.stringify(body)}`);
  }
  return body.idToken;
}

async function callable(name, token, data = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(
    `http://${FUNCTIONS_HOST}/${PROJECT_ID}/${REGION}/${name}`,
    { method: 'POST', headers, body: JSON.stringify({ data }) }
  );
  const body = await response.json().catch(async () => ({ raw: await response.text().catch(() => '') }));
  if (body.error) {
    return { ok: false, status: normalizeStatus(body.error.status || body.error.code), message: body.error.message || '', body };
  }
  if (!response.ok) {
    return { ok: false, status: `HTTP_${response.status}`, message: body.message || JSON.stringify(body), body };
  }
  return { ok: true, result: body.result, body };
}

async function check(name, callback) {
  try {
    await callback();
    testResults.push({ name, ok: true });
    process.stdout.write(`PASS  ${name}\n`);
  } catch (error) {
    testResults.push({ name, ok: false, error: error.message || String(error) });
    process.stdout.write(`FAIL  ${name}\n      ${error.message || error}\n`);
  }
}

async function expectStatus(label, functionName, actor, data, expectedStatus) {
  const response = await callable(functionName, actor?.token, data);
  if (response.ok) throw new Error(`${label}: expected ${expectedStatus}, but function succeeded`);
  if (response.status !== expectedStatus) {
    throw new Error(`${label}: expected ${expectedStatus}, received ${response.status}: ${response.message}`);
  }
}

async function expectSuccess(label, functionName, actor, data) {
  const response = await callable(functionName, actor?.token, data);
  if (!response.ok) throw new Error(`${label}: expected success, received ${response.status}: ${response.message}`);
  return response.result;
}

async function seedBranch(id, name, employees) {
  await db.collection('branches').doc(id).set({
    name,
    code: id.slice(-12).toUpperCase(),
    phone: '',
    address: '',
    manager: '',
    employees,
    status: 'active',
    isArchived: false,
    archived: false,
  });
  branchIds.push(id);
  await db.collection('counters').doc(id).set({ lastNumber: 0 });
  counterIds.push(id);
}

async function cleanupCollectionDocs(collectionName, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  for (let offset = 0; offset < unique.length; offset += 400) {
    const batch = db.batch();
    unique.slice(offset, offset + 400).forEach((id) => batch.delete(db.collection(collectionName).doc(id)));
    await batch.commit();
  }
}

async function cleanupByQuery(collectionName, field, value) {
  const snapshot = await db.collection(collectionName).where(field, '==', value).get();
  if (!snapshot.empty) {
    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}

async function cleanup() {
  const warnings = [];
  try {
    for (const [collection, ids] of cleanupDocs.entries()) await cleanupCollectionDocs(collection, ids);
    await cleanupCollectionDocs('branches', branchIds);
    await cleanupCollectionDocs('counters', counterIds);
    await cleanupCollectionDocs('users', userDocs);
    await cleanupCollectionDocs('products', [productId]);
    await cleanupCollectionDocs('customers', [customerId]);
    await cleanupCollectionDocs('inventory', [`${branchA}_${productId}`, `${branchB}_${productId}`]);
    await cleanupByQuery('stock', 'referenceId', createdPurchaseId || '__qa_none__');
    await cleanupByQuery('stock', 'wasteOperationId', wasteOperationId || '__qa_none__');
    if (transferRequestId) await cleanupByQuery('notifications', 'relatedId', transferRequestId);

    for (const uid of authUsers) {
      try { await cleanupByQuery('logs', 'performedBy', uid); }
      catch (error) { warnings.push(`Could not clean logs for ${uid}: ${error.message}`); }
    }
    try { await cleanupByQuery('notifications', 'relatedId', PREFIX); }
    catch (error) { warnings.push(`Notification cleanup warning: ${error.message}`); }

    for (const uid of authUsers) {
      try { await auth.deleteUser(uid); }
      catch (error) { warnings.push(`Could not delete Auth test user ${uid}: ${error.message}`); }
    }
  } catch (error) {
    warnings.push(`Cleanup warning: ${error.message || error}`);
  }
  for (const warning of warnings) process.stdout.write(`CLEANUP WARNING  ${warning}\n`);
}

async function main() {
  process.stdout.write(`APS Functions Emulator Security Check\nProject: ${PROJECT_ID}\nRun: ${RUN_ID}\n\n`);

  // Fail fast before creating any fixtures unless all three local emulators are reachable.
  const authProbe = await fetch(`http://${AUTH_HOST}/`).catch(() => null);
  if (!authProbe) throw new Error(`Auth Emulator is not reachable at ${AUTH_HOST}`);
  const firestoreProbe = await fetch(`http://${FIRESTORE_HOST}/`).catch(() => null);
  if (!firestoreProbe) throw new Error(`Firestore Emulator is not reachable at ${FIRESTORE_HOST}`);
  const functionsProbe = await fetch(`http://${FUNCTIONS_HOST}/`).catch(() => null);
  if (!functionsProbe) throw new Error(`Functions Emulator is not reachable at ${FUNCTIONS_HOST}`);

  await seedBranch(branchA, 'QA Functions Branch A', [
    { id: branchEmployeeA, name: 'QA Function Employee A', role: 'seller' },
    { id: branchEmployeeB, name: 'QA Function Employee B', role: 'seller' },
  ]);
  await seedBranch(branchB, 'QA Functions Branch B', [
    { id: `${PREFIX}-employee-b2`, name: 'QA Function Employee B2', role: 'seller' },
  ]);

  await db.collection('products').doc(productId).set({
    name: 'QA Functions Product',
    category: 'QA',
    isArchived: false,
    status: 'active',
  });
  await db.collection('inventory').doc(`${branchA}_${productId}`).set({ branchId: branchA, productId, quantity: 20 });
  await db.collection('inventory').doc(`${branchB}_${productId}`).set({ branchId: branchB, productId, quantity: 5 });
  await db.collection('customers').doc(customerId).set({
    name: 'QA Customer', phone: '01098765432', totalSpent: 275, ordersCount: 3,
    notes: 'DO NOT EXPOSE THIS PRIVATE NOTE', tags: ['private-qa'], purchaseHistory: ['private-order'],
  });

  const owner = await createAuthUser('owner', []);
  const supervisorA = await createAuthUser('supervisor', [branchA]);
  const supervisorB = await createAuthUser('supervisor', [branchB]);
  const managerA = await createAuthUser('branch_manager', [branchA]);
  const assistantA = await createAuthUser('assistant_manager', [branchA]);
  const sales = await createAuthUser('sales', [branchA], {
    employeeAssignments: [{ branchId: branchA, employeeId: branchEmployeeA, employeeName: 'QA Function Employee A' }],
  });
  const inactive = await createAuthUser('owner', [], { status: 'disabled' });
  const unprofiled = await createAuthUser('unprofiled', [], { omitProfile: true });
  const today = dateInCairo();

  // Authentication and canonical role source.
  await check('Unauthenticated caller cannot create a branch', async () => {
    await expectStatus('Unauthenticated createBranch', 'createBranch', null, { name: 'nope', code: 'NOPE', employees: [] }, 'UNAUTHENTICATED');
  });
  await check('Missing Firestore profile is rejected', async () => {
    await expectStatus('Missing profile', 'createBranch', unprofiled, { name: 'nope', code: 'NOPE', employees: [] }, 'PERMISSION_DENIED');
  });
  await check('Disabled account is rejected', async () => {
    await expectStatus('Disabled profile', 'createBranch', inactive, { name: 'nope', code: 'NOPE', employees: [] }, 'PERMISSION_DENIED');
  });
  await check('JWT custom role claim cannot override Firestore Sales role', async () => {
    await auth.setCustomUserClaims(sales.uid, { role: 'owner' });
    sales.token = await signIn(sales.email);
    await expectStatus('Forged owner claim', 'createBranch', sales, { name: 'nope', code: 'NOPE', employees: [] }, 'PERMISSION_DENIED');
  });

  // Owner-only user/branch administration.
  await check('Sales cannot create users', async () => {
    await expectStatus('Sales createUser', 'createUser', sales, { email: `${PREFIX}-bad@aps.local`, password: PASSWORD, name: 'Bad', role: 'owner' }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot update users', async () => {
    await expectStatus('Sales updateUser', 'updateUser', sales, { uid: owner.uid, name: 'Tamper', role: 'owner', branchIds: [] }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot toggle user status', async () => {
    await expectStatus('Sales toggleUserStatus', 'toggleUserStatus', sales, { uid: owner.uid }, 'PERMISSION_DENIED');
  });
  await check('Owner cannot demote their own account', async () => {
    await expectStatus('Owner self-demotion', 'updateUser', owner, { uid: owner.uid, name: 'QA owner', role: 'sales', branchIds: [] }, 'FAILED_PRECONDITION');
  });
  await check('Owner cannot disable their own account', async () => {
    await expectStatus('Owner self-disable', 'toggleUserStatus', owner, { uid: owner.uid }, 'PERMISSION_DENIED');
  });
  let callableCreatedBranchId = null;
  await check('Owner can create a branch and its counter atomically', async () => {
    const result = await expectSuccess('Owner createBranch', 'createBranch', owner, {
      name: `QA Function Created ${RUN_ID}`,
      code: `QAF-${RUN_ID.slice(0, 6)}`,
      phone: '', address: '', manager: '', employees: [],
    });
    callableCreatedBranchId = result.branchId;
    if (!callableCreatedBranchId) throw new Error('createBranch did not return branchId');
    branchIds.push(callableCreatedBranchId);
    counterIds.push(callableCreatedBranchId);
    const [branchSnap, counterSnap] = await Promise.all([
      db.collection('branches').doc(callableCreatedBranchId).get(),
      db.collection('counters').doc(callableCreatedBranchId).get(),
    ]);
    if (!branchSnap.exists || !counterSnap.exists || counterSnap.data()?.lastNumber !== 0) {
      throw new Error('Branch/counter pair was not created as expected');
    }
  });

  let functionCreatedUserId = null;
  let functionCreatedUserEmail = null;
  await check('Owner can create a Sales login with a validated employee assignment', async () => {
    functionCreatedUserEmail = `${PREFIX}-created-sales@aps.local`;
    const result = await expectSuccess('Owner createUser', 'createUser', owner, {
      email: functionCreatedUserEmail,
      password: PASSWORD,
      name: 'QA Created Sales',
      role: 'sales',
      branchIds: [branchA],
      employeeAssignments: [{ branchId: branchA, employeeId: branchEmployeeA }],
    });
    functionCreatedUserId = result.targetId;
    if (!functionCreatedUserId) throw new Error('createUser did not return targetId');
    const userSnap = await db.collection('users').doc(functionCreatedUserId).get();
    const userData = userSnap.data() || {};
    if (!userSnap.exists || userData.role !== 'sales' || userData.status !== 'active' ||
        userData.employeeIdsByBranch?.[branchA]?.[0] !== branchEmployeeA) {
      throw new Error('Created Sales profile or employee mapping is invalid');
    }
  });
  if (functionCreatedUserId) userDocs.push(functionCreatedUserId);
  if (functionCreatedUserEmail) {
    try { authUsers.push((await auth.getUserByEmail(functionCreatedUserEmail)).uid); } catch { /* already cleaned/not created */ }
  }

  if (functionCreatedUserId) {
    await check('Owner can disable and re-enable another user', async () => {
      await expectSuccess('Owner disable user', 'toggleUserStatus', owner, { uid: functionCreatedUserId });
      let snap = await db.collection('users').doc(functionCreatedUserId).get();
      if (snap.data()?.status !== 'disabled') throw new Error('User was not disabled');
      await expectSuccess('Owner re-enable user', 'toggleUserStatus', owner, { uid: functionCreatedUserId });
      snap = await db.collection('users').doc(functionCreatedUserId).get();
      if (snap.data()?.status !== 'active') throw new Error('User was not re-enabled');
    });
  }

  // Branch-scoped expense, loan and bonus operations.
  await check('Assistant Manager cannot create expenses under backend role policy', async () => {
    await expectStatus('Assistant createExpense', 'createExpense', assistantA, { branchId: branchA, amount: 10, category: 'QA', businessDate: today }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot create expenses', async () => {
    await expectStatus('Sales createExpense', 'createExpense', sales, { branchId: branchA, amount: 10, category: 'QA', businessDate: today }, 'PERMISSION_DENIED');
  });
  await check('Supervisor cannot create an expense in an unassigned branch', async () => {
    await expectStatus('Supervisor cross-branch expense', 'createExpense', supervisorA, { branchId: branchB, amount: 10, category: 'QA', businessDate: today }, 'PERMISSION_DENIED');
  });
  await check('Supervisor rejects invalid expense amounts', async () => {
    await expectStatus('Supervisor invalid amount', 'createExpense', supervisorA, { branchId: branchA, amount: -1, category: 'QA', businessDate: today }, 'INVALID_ARGUMENT');
  });
  let createdExpenseId = null;
  await check('Supervisor can create a valid expense in their assigned branch', async () => {
    const result = await expectSuccess('Supervisor createExpense', 'createExpense', supervisorA, {
      branchId: branchA, amount: 17.5, category: 'QA Emulator', note: PREFIX, businessDate: today,
    });
    createdExpenseId = result.targetId;
    const snap = await db.collection('expenses').doc(createdExpenseId).get();
    if (!snap.exists || snap.data()?.branchId !== branchA || snap.data()?.amount !== 17.5) {
      throw new Error('Expense record was not persisted correctly');
    }
    cleanupDocs.set('expenses', [...(cleanupDocs.get('expenses') || []), createdExpenseId]);
  });
  await check('Sales cannot delete expenses', async () => {
    await expectStatus('Sales deleteExpense', 'deleteExpense', sales, { id: createdExpenseId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot create loans', async () => {
    await expectStatus('Sales createLoan', 'createLoan', sales, {}, 'PERMISSION_DENIED');
  });
  await check('Branch Manager cannot create a loan in another branch', async () => {
    await expectStatus('Manager cross-branch loan', 'createLoan', managerA, { branchId: branchB, employeeId: `${PREFIX}-employee-b2`, amount: 10, businessDate: today }, 'PERMISSION_DENIED');
  });
  let createdLoanId = null;
  await check('Branch Manager can create a loan for an employee in their branch', async () => {
    const result = await expectSuccess('Manager createLoan', 'createLoan', managerA, {
      branchId: branchA, employeeId: branchEmployeeA, amount: 25, note: PREFIX, businessDate: today,
    });
    createdLoanId = result.targetId;
    if (!createdLoanId) throw new Error('createLoan did not return targetId');
    cleanupDocs.set('loans', [...(cleanupDocs.get('loans') || []), createdLoanId]);
  });
  await check('Sales cannot create bonuses', async () => {
    await expectStatus('Sales createBonus', 'createBonus', sales, {}, 'PERMISSION_DENIED');
  });

  // Purchases and waste.
  await check('Sales cannot create purchases', async () => {
    await expectStatus('Sales createPurchase', 'createPurchase', sales, { branchId: branchA, items: [{ productId, quantity: 1 }] }, 'PERMISSION_DENIED');
  });
  await check('Branch Manager cannot create purchases', async () => {
    await expectStatus('Branch Manager createPurchase', 'createPurchase', managerA, { branchId: branchA, items: [{ productId, quantity: 1 }] }, 'PERMISSION_DENIED');
  });
  await check('Assistant Manager can create a purchase in their assigned branch', async () => {
    const result = await expectSuccess('Assistant createPurchase', 'createPurchase', assistantA, {
      branchId: branchA, items: [{ productId, quantity: 2 }],
    });
    createdPurchaseId = result.purchaseId;
    if (!createdPurchaseId) throw new Error('createPurchase did not return purchaseId');
    cleanupDocs.set('purchases', [...(cleanupDocs.get('purchases') || []), createdPurchaseId]);
  });
  await check('Branch Manager cannot undo purchases', async () => {
    await expectStatus('Branch Manager undoPurchase', 'undoPurchase', managerA, { purchaseId: createdPurchaseId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  await check('Assistant Manager cannot undo purchases (backend role policy)', async () => {
    await expectStatus('Assistant undoPurchase', 'undoPurchase', assistantA, { purchaseId: createdPurchaseId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  await check('Supervisor cannot create waste under backend role policy', async () => {
    await expectStatus('Supervisor createWaste', 'createWaste', supervisorA, { branchId: branchA, businessDate: today, items: [{ productId, quantity: 1, wasteType: 'damage' }] }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot create waste operations', async () => {
    await expectStatus('Sales createWaste', 'createWaste', sales, {}, 'PERMISSION_DENIED');
  });
  await check('Branch Manager can record waste against their branch inventory', async () => {
    const result = await expectSuccess('Manager createWaste', 'createWaste', managerA, {
      branchId: branchA,
      businessDate: today,
      items: [{ productId, quantity: 1, wasteType: 'damage', note: '' }],
    });
    wasteOperationId = result.wasteOperationId;
    if (!wasteOperationId) throw new Error('createWaste did not return wasteOperationId');
  });
  await check('Branch Manager cannot edit waste (backend role policy)', async () => {
    await expectStatus('Manager updateWaste', 'updateWaste', managerA, { wasteOperationId: wasteOperationId || 'qa-nonexistent', items: [], businessDate: today }, 'PERMISSION_DENIED');
  });

  // Transfers: unauthorized roles, branch scoping and an approved happy path.
  await check('Sales cannot list transfer branches', async () => {
    await expectStatus('Sales getTransferBranches', 'getTransferBranches', sales, {}, 'PERMISSION_DENIED');
  });
  await check('Branch Manager can list branches for transfer selection', async () => {
    const result = await expectSuccess('Manager getTransferBranches', 'getTransferBranches', managerA, {});
    if (!Array.isArray(result) || !result.some((branch) => branch.id === branchA)) {
      throw new Error('Transfer branch list did not include the assigned source branch');
    }
  });
  await check('Sales cannot create transfer requests', async () => {
    await expectStatus('Sales createTransferRequest', 'createTransferRequest', sales, {}, 'PERMISSION_DENIED');
  });
  await check('Branch Manager can request a transfer from their branch', async () => {
    const result = await expectSuccess('Manager createTransferRequest', 'createTransferRequest', managerA, {
      fromBranch: branchA, toBranch: branchB, productId, qty: 2, transferDate: today,
    });
    transferRequestId = result.targetId;
    if (!transferRequestId) throw new Error('createTransferRequest did not return targetId');
    cleanupDocs.set('transferRequests', [...(cleanupDocs.get('transferRequests') || []), transferRequestId]);
  });
  await check('Branch Manager cannot approve or reject transfer requests', async () => {
    await expectStatus('Manager approveTransferRequest', 'approveTransferRequest', managerA, { requestId: transferRequestId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
    await expectStatus('Manager rejectTransferRequest', 'rejectTransferRequest', managerA, { requestId: transferRequestId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  await check('Supervisor assigned to another branch cannot approve this transfer', async () => {
    await expectStatus('Supervisor wrong-branch approval', 'approveTransferRequest', supervisorB, { requestId: transferRequestId || 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  let createdTransferId = null;
  await check('Supervisor assigned to source branch can approve the transfer', async () => {
    if (!transferRequestId) throw new Error('Transfer request was not created by previous check');
    const result = await expectSuccess('Supervisor approveTransferRequest', 'approveTransferRequest', supervisorA, { requestId: transferRequestId });
    createdTransferId = result.targetId;
    const snap = await db.collection('transferRequests').doc(transferRequestId).get();
    if (snap.data()?.status !== 'approved' || !snap.data()?.transferId) {
      throw new Error('Transfer request was not marked approved with a transfer ID');
    }
    if (createdTransferId) cleanupDocs.set('transfers', [...(cleanupDocs.get('transfers') || []), createdTransferId]);
  });
  await check('Non-owner cannot execute an immediate transfer', async () => {
    await expectStatus('Manager executeOwnerTransfer', 'executeOwnerTransfer', managerA, { fromBranch: branchA, toBranch: branchB, productId, qty: 1, transferDate: today }, 'PERMISSION_DENIED');
  });

  // POS, refunds and customer lookup.
  await check('Sales cannot sell from an unassigned branch', async () => {
    await expectStatus('Sales cross-branch createSale', 'createSale', sales, { branchToUse: branchB }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot submit another employee ID in their assigned branch', async () => {
    await expectStatus('Sales unassigned employee createSale', 'createSale', sales, {
      branchToUse: branchA,
      customerName: 'QA', customerPhone: '01000000000', employeeId: branchEmployeeB,
    }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot cancel invoices', async () => {
    await expectStatus('Sales cancelInvoice', 'cancelInvoice', sales, { invoiceId: 'qa-nonexistent' }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot issue partial refunds', async () => {
    await expectStatus('Sales partialRefund', 'partialRefund', sales, { invoiceId: 'qa-nonexistent', items: [{ key: 'x', refundQty: 1 }] }, 'PERMISSION_DENIED');
  });
  await check('Sales cannot look up customers in another branch', async () => {
    await expectStatus('Sales customer lookup cross-branch', 'lookupCustomerForSale', sales, { branchId: branchB, phone: '01098765432' }, 'PERMISSION_DENIED');
  });
  await check('Sales customer lookup returns only minimum non-sensitive fields', async () => {
    const result = await expectSuccess('Sales customer lookup', 'lookupCustomerForSale', sales, { branchId: branchA, phone: '01098765432' });
    const customer = result.customer;
    if (!customer || customer.name !== 'QA Customer' || customer.totalSpent !== 275 || customer.ordersCount !== 3) {
      throw new Error('Customer lookup did not return expected safe fields');
    }
    const forbidden = ['phone', 'notes', 'tags', 'purchaseHistory'];
    if (forbidden.some((field) => Object.prototype.hasOwnProperty.call(customer, field))) {
      throw new Error('Customer lookup exposed PII or private customer fields');
    }
  });

  // Client-reported audit event is explicitly unverified and sanitized.
  await check('Sales cannot submit a privileged client audit action', async () => {
    await expectStatus('Sales privileged audit action', 'createClientAuditLog', sales, {
      action: 'PRICE_UPDATE', module: 'Pricing', targetId: PREFIX,
    }, 'PERMISSION_DENIED');
  });
  await check('Owner client audit event is stored as unverified and private fields are stripped', async () => {
    await expectSuccess('Owner client audit event', 'createClientAuditLog', owner, {
      action: 'PRICE_UPDATE', module: 'Pricing', targetId: PREFIX, targetName: 'QA Audit',
      details: { visible: 'keep', unitCost: 123, profit: 50, nested: { margin: 20, note: 'safe' } },
      after: { status: 'client-claimed', totalCost: 99, safeValue: 1 },
    });
    const snapshot = await db.collection('logs').where('performedBy', '==', owner.uid).get();
    const log = snapshot.docs.map((doc) => doc.data()).find((entry) => entry.targetId === PREFIX && entry.source === 'client-reported-unverified');
    if (!log || log.status !== 'unverified' || log.verification !== 'NOT_VERIFIED_BY_BUSINESS_OPERATION') {
      throw new Error('Client audit event was not clearly marked unverified');
    }
    if (log.details?.unitCost !== undefined || log.details?.profit !== undefined ||
        log.details?.nested?.margin !== undefined || log.after?.totalCost !== undefined) {
      throw new Error('Sensitive financial fields were not stripped from audit payload');
    }
  });

  // Final count and cleanup.
  const passed = testResults.filter((entry) => entry.ok).length;
  const failed = testResults.length - passed;
  process.stdout.write(`\nCloud Functions Emulator checks: ${passed} passed, ${failed} failed, ${testResults.length} total.\n`);
  if (failed) {
    process.stdout.write('Failed checks:\n');
    testResults.filter((entry) => !entry.ok).forEach((entry) => process.stdout.write(`- ${entry.name}: ${entry.error}\n`));
  }

  // Clean test-only docs, auth accounts and logs even if assertions failed.
  await cleanup();
  await app.delete();
  if (failed) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(`FATAL: ${error.stack || error.message || error}`);
  try { await cleanup(); } catch { /* best effort */ }
  try { await app.delete(); } catch { /* best effort */ }
  process.exitCode = 1;
});
