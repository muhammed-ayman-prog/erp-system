'use strict';

/**
 * APS Emulator Seeder
 *
 * Seeds only the local Firebase Auth + Firestore emulators.
 * It refuses to run unless both expected emulator ports are listening.
 * It never imports production data and never connects to a cloud project.
 * Re-running is safe: all seeded document IDs are deterministic and overwritten.
 */

const net = require('node:net');

const PROJECT_ID = 'demo-aps-staging';
const AUTH_HOST = '127.0.0.1';
const AUTH_PORT = 9099;
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const TEST_PASSWORD = process.env.APS_EMULATOR_PASSWORD || 'APS-Local-Only-2026!';
const BRANCH_PREFIX = 'aps_test_';
const DEFAULT_HISTORY_DAYS = 30;

// Force the Admin SDK to use local emulators. These are set before loading firebase-admin.
process.env.GCLOUD_PROJECT = PROJECT_ID;
process.env.GOOGLE_CLOUD_PROJECT = PROJECT_ID;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: PROJECT_ID });
process.env.FIREBASE_AUTH_EMULATOR_HOST = `${AUTH_HOST}:${AUTH_PORT}`;
process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

function checkPort(host, port, label) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error(`${label} Emulator is not reachable at ${host}:${port}`));
    }, 2500);
    socket.once('connect', () => {
      clearTimeout(timeout);
      socket.end();
      resolve();
    });
    socket.once('error', (error) => {
      clearTimeout(timeout);
      reject(new Error(`${label} Emulator is not reachable at ${host}:${port}: ${error.message}`));
    });
  });
}

function getCairoBusinessDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  let year = Number(values.year);
  let month = Number(values.month);
  let day = Number(values.day);

  // APS business day rolls over at 03:00 Cairo, not midnight.
  if (Number(values.hour) < 3) {
    const previous = new Date(Date.UTC(year, month - 1, day) - 24 * 60 * 60 * 1000);
    year = previous.getUTCFullYear();
    month = previous.getUTCMonth() + 1;
    day = previous.getUTCDate();
  }

  return { year, month, day };
}

function getBusinessDateOffset(baseDate, dayOffset) {
  const value = new Date(Date.UTC(baseDate.year, baseDate.month - 1, baseDate.day) - dayOffset * 24 * 60 * 60 * 1000);
  const year = value.getUTCFullYear();
  const month = value.getUTCMonth() + 1;
  const day = value.getUTCDate();
  return {
    padded: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    stored: `${year}-${month}-${day}`,
    timestamp: new Date(Date.UTC(year, month - 1, day, 12, 0, 0)),
  };
}

function makeFixture(businessDate, branch, employeeId, saleId, dateToken, Timestamp) {
  const timestamp = Timestamp.fromDate(businessDate.timestamp);
  return {
    sales: {
      id: saleId,
      branchId: branch.id,
      employeeId,
      employee: 'موظف اختبار',
      invoiceNumber: `EMU-${branch.code}-${dateToken}`,
      status: 'completed',
      businessDate: businessDate.stored,
      saleDate: timestamp,
      createdAt: timestamp,
      subtotal: 1200,
      discount: 0,
      total: 1200,
      paymentMethod: 'split',
      payments: [
        { method: 'cash', amount: 600 },
        { method: 'visa', amount: 400 },
        { method: 'instapay', amount: 200 },
      ],
      items: [{
        id: 'emu_original_100ml',
        productId: 'emu_original_100ml',
        name: 'TEST - Original Perfume 100ml',
        category: 'original',
        type: 'original',
        size: '100ml',
        qty: 1,
        quantity: 1,
        price: 1200,
        unitPrice: 1200,
        total: 1200,
        discount: 0,
      }],
      emulatorSeed: true,
    },
    returns: {
      id: `emu_return_${branch.id}_${dateToken}`,
      branchId: branch.id,
      employeeId,
      invoiceDocId: saleId,
      invoiceNumber: `EMU-${branch.code}-${dateToken}`,
      productId: 'emu_original_100ml',
      productName: 'TEST - Original Perfume 100ml',
      type: 'refund',
      priceBasis: 'line_total',
      quantity: 1,
      amount: 100,
      price: 100,
      refundPaymentMethod: 'cash',
      businessDate: businessDate.stored,
      refundDate: timestamp,
      createdAt: timestamp,
      status: 'active',
      emulatorSeed: true,
    },
    expenses: {
      id: `emu_expense_${branch.id}_${dateToken}`,
      branchId: branch.id,
      businessDate: businessDate.stored,
      createdAt: timestamp,
      amount: 50,
      category: 'other',
      title: 'TEST - مصروف تشغيلي',
      note: 'سجل تجريبي محلي فقط',
      paymentMethod: 'cash',
      status: 'active',
      createdBy: 'emulator-seed',
      emulatorSeed: true,
    },
    loans: {
      id: `emu_loan_${branch.id}_${dateToken}`,
      branchId: branch.id,
      businessDate: businessDate.stored,
      createdAt: timestamp,
      amount: 20,
      employeeId,
      employeeName: 'موظف اختبار',
      note: 'TEST - سلفة موظف تجريبية',
      status: 'active',
      createdBy: 'emulator-seed',
      emulatorSeed: true,
    },
    bonuses: {
      id: `emu_bonus_${branch.id}_${dateToken}`,
      branchId: branch.id,
      businessDate: businessDate.stored,
      createdAt: timestamp,
      amount: 30,
      employeeId,
      employeeName: 'موظف اختبار',
      type: 'employee',
      note: 'TEST - حافز موظف تجريبي',
      status: 'active',
      createdBy: 'emulator-seed',
      emulatorSeed: true,
    },
    branchDailyTargets: {
      id: `emu_branch_bonus_${branch.id}_${dateToken}`,
      branchId: branch.id,
      businessDate: businessDate.stored,
      createdAt: timestamp,
      amount: 25,
      type: 'branch_bonus',
      note: 'TEST - حافز فرع تجريبي (ليس هدف مبيعات)',
      status: 'active',
      createdBy: 'emulator-seed',
      emulatorSeed: true,
    },
  };
}

async function ensureAuthUser(auth, email, displayName) {
  try {
    const existing = await auth.getUserByEmail(email);
    return await auth.updateUser(existing.uid, {
      password: TEST_PASSWORD,
      displayName,
      disabled: false,
      emailVerified: true,
    });
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    return auth.createUser({
      email,
      password: TEST_PASSWORD,
      displayName,
      emailVerified: true,
      disabled: false,
    });
  }
}

async function main() {
  if (process.argv.includes('--help')) {
    console.log('Run: node scripts/seed-emulator.cjs');
    console.log('Optional: set APS_EMULATOR_PASSWORD and APS_EMULATOR_HISTORY_DAYS (1-180).');
    console.log('This seeds only demo-aps-staging Auth/Firestore emulators.');
    return;
  }

  await Promise.all([
    checkPort(AUTH_HOST, AUTH_PORT, 'Authentication'),
    checkPort(FIRESTORE_HOST, FIRESTORE_PORT, 'Firestore'),
  ]);

  // Load Admin SDK only after the emulator hosts and demo project are forced.
  const admin = require('firebase-admin');
  admin.initializeApp({ projectId: PROJECT_ID });
  const auth = admin.auth();
  const db = admin.firestore();
  const { Timestamp } = require('firebase-admin/firestore');

  const authUsers = {
    owner: await ensureAuthUser(auth, 'aps-test-owner@example.test', 'APS Test Owner'),
    supervisor: await ensureAuthUser(auth, 'aps-test-supervisor@example.test', 'APS Test Supervisor'),
    branchManager: await ensureAuthUser(auth, 'aps-test-manager@example.test', 'APS Test Branch Manager'),
    sales: await ensureAuthUser(auth, 'aps-test-sales@example.test', 'APS Test Sales'),
  };
  console.log('Ensured four emulator-only Auth users.');

  const now = new Date();
  const baseBusinessDate = getCairoBusinessDate(now);
  const historyDaysRaw = Number(process.env.APS_EMULATOR_HISTORY_DAYS || DEFAULT_HISTORY_DAYS);
  const historyDays = Number.isInteger(historyDaysRaw) && historyDaysRaw >= 1 && historyDaysRaw <= 180
    ? historyDaysRaw
    : DEFAULT_HISTORY_DAYS;
  const businessDates = Array.from({ length: historyDays }, (_, index) => getBusinessDateOffset(baseBusinessDate, index));
  const businessDate = businessDates[0];
  const stamp = Timestamp.fromDate(now);

  const branches = [
    { id: `${BRANCH_PREFIX}abbas_akkad_1`, name: 'TEST - عباس العقاد 1', code: 'T-AA1' },
    { id: `${BRANCH_PREFIX}abbas_akkad_2`, name: 'TEST - عباس العقاد 2', code: 'T-AA2' },
    { id: `${BRANCH_PREFIX}abbas_akkad_3`, name: 'TEST - عباس العقاد 3', code: 'T-AA3' },
    { id: `${BRANCH_PREFIX}el_rehab`, name: 'TEST - الرحاب', code: 'T-RHB' },
    { id: `${BRANCH_PREFIX}madinty`, name: 'TEST - مدينتي', code: 'T-MAD' },
    { id: `${BRANCH_PREFIX}el_obour`, name: 'TEST - العبور', code: 'T-OBR' },
    { id: `${BRANCH_PREFIX}city_stars_1`, name: 'TEST - سيتي ستارز 1', code: 'T-CS1' },
    { id: `${BRANCH_PREFIX}city_stars_2`, name: 'TEST - سيتي ستارز 2', code: 'T-CS2' },
  ].map((branch) => ({
    ...branch,
    employeeId: `emu_employee_${branch.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
  }));

  const products = [
    {
      id: 'emu_french_rose', name: 'TEST - French Oil Rose', category: 'french',
      type: 'oil', subCategory: 'french', pricingTier: 'french', unit: 'ml', status: 'active', isArchived: false,
    },
    {
      id: 'emu_oriental_a', name: 'TEST - Oriental Oil A', category: 'oriental',
      type: 'oil', subCategory: 'oriental', pricingTier: 'A', unit: 'ml', status: 'active', isArchived: false,
    },
    {
      id: 'emu_oriental_b', name: 'TEST - Oriental Oil B', category: 'oriental',
      type: 'oil', subCategory: 'oriental', pricingTier: 'B', unit: 'ml', status: 'active', isArchived: false,
    },
    {
      id: 'emu_musk_b', name: 'TEST - Musk Basic B', category: 'musk',
      type: 'oil', subCategory: 'musk', pricingTier: 'B', muskType: 'basic', unit: 'ml', status: 'active', isArchived: false,
    },
    {
      id: 'emu_original_100ml', name: 'TEST - Original Perfume 100ml', category: 'original',
      type: 'original', subCategory: 'ready', size: '100ml', price: 1200, sellingPrice: 1200, status: 'active', isArchived: false,
    },
    {
      id: 'emu_box_30ml', name: 'TEST - Bottle Box 30ml', category: 'packaging',
      type: 'packaging', subCategory: 'box', size: '30ml', price: 25, sellingPrice: 25, status: 'active', isArchived: false,
    },
  ];

  const pricing = [];
  const addPricing = (id, data) => pricing.push({ id, ...data, emulatorSeed: true });
  addPricing('emu_price_french_oil', { category: 'french_oil', price: 1.5 });
  for (const [grade, price, extra] of [['A', 1.8, 20], ['B', 1.4, 15], ['C', 1.0, 10]]) {
    addPricing(`emu_price_oriental_oil_${grade}`, { category: 'oriental_oil', grade, price });
    addPricing(`emu_price_box_extra_${grade}`, { category: 'box_extra', grade, price: extra });
  }
  for (const [size, price] of [['30ml', 180], ['40ml', 220], ['50ml', 260], ['80ml', 390], ['100ml', 480]]) {
    addPricing(`emu_price_french_bottle_${size}`, { category: 'french', container: 'bottle', size, price });
    addPricing(`emu_price_french_sample_${size}`, { category: 'french', container: 'sample', size, price: Math.max(15, Math.round(price / 10)) });
    for (const [grade, factor] of [['A', 1.25], ['B', 1.0], ['C', 0.8]]) {
      addPricing(`emu_price_oriental_${grade}_bottle_${size}`, {
        category: 'oriental', grade, container: 'bottle', size, price: Math.round(price * factor),
      });
      addPricing(`emu_price_oriental_${grade}_sample_${size}`, {
        category: 'oriental', grade, container: 'sample', size, price: Math.max(15, Math.round(price * factor / 10)),
      });
    }
  }

  const writes = [];
  const put = (collectionName, documentId, data) => {
    writes.push({ ref: db.collection(collectionName).doc(documentId), data });
  };

  const ownerProfile = {
    uid: authUsers.owner.uid,
    email: authUsers.owner.email,
    name: 'APS Test Owner',
    role: 'owner',
    branchIds: [],
    branchId: '',
    employeeAssignments: [],
    employeeIds: [],
    employeeIdsByBranch: {},
  };
  const supervisorBranchIds = [branches[0].id, branches[3].id, branches[4].id];
  const managerBranchIds = [branches[4].id];
  const salesBranch = branches[5];
  const salesAssignment = [{ branchId: salesBranch.id, employeeId: salesBranch.employeeId }];
  const profiles = [
    ownerProfile,
    {
      uid: authUsers.supervisor.uid, email: authUsers.supervisor.email,
      name: 'APS Test Supervisor', role: 'supervisor',
      branchIds: supervisorBranchIds, branchId: supervisorBranchIds[0],
      employeeAssignments: [], employeeIds: [], employeeIdsByBranch: {},
    },
    {
      uid: authUsers.branchManager.uid, email: authUsers.branchManager.email,
      name: 'APS Test Branch Manager', role: 'branch_manager',
      branchIds: managerBranchIds, branchId: managerBranchIds[0],
      employeeAssignments: [], employeeIds: [], employeeIdsByBranch: {},
    },
    {
      uid: authUsers.sales.uid, email: authUsers.sales.email,
      name: 'APS Test Sales', role: 'sales',
      branchIds: [salesBranch.id], branchId: salesBranch.id,
      employeeAssignments: salesAssignment,
      employeeIds: [salesBranch.employeeId],
      employeeIdsByBranch: { [salesBranch.id]: [salesBranch.employeeId] },
    },
  ];
  for (const profile of profiles) {
    put('users', profile.uid, {
      ...profile,
      status: 'active',
      passwordChangeRequired: false,
      passwordResetInProgress: false,
      createdAt: stamp,
      updatedAt: stamp,
      emulatorSeed: true,
    });
  }

  for (const branch of branches) {
    const employee = { id: branch.employeeId, name: 'موظف اختبار', role: 'sales' };
    put('branches', branch.id, {
      name: branch.name,
      code: branch.code,
      phone: '',
      address: 'Emulator local test data',
      manager: 'مدير اختبار',
      employees: [employee],
      status: 'active',
      isArchived: false,
      createdAt: stamp,
      emulatorSeed: true,
    });
    put('counters', branch.id, { lastNumber: 0, emulatorSeed: true });
    const monthKey = businessDate.padded.slice(0, 7);
    put('monthlyTargets', `${branch.id}_${monthKey}`, {
      branchId: branch.id,
      month: monthKey,
      branchTarget: { amount: 50000 },
      createdAt: stamp,
      updatedAt: stamp,
      emulatorSeed: true,
    });
    put('monthlyEmployeeTargets', `${branch.id}_${branch.employeeId}_${monthKey}`, {
      branchId: branch.id,
      month: monthKey,
      employeeId: branch.employeeId,
      amount: 25000,
      createdAt: stamp,
      updatedAt: stamp,
      emulatorSeed: true,
    });

    for (const day of businessDates) {
      const dateToken = day.stored.replace(/-/g, '_');
      const saleId = `emu_sale_${branch.id}_${dateToken}`;
      const fixture = makeFixture(day, branch, branch.employeeId, saleId, dateToken, Timestamp);
      for (const collectionName of ['sales', 'returns', 'expenses', 'loans', 'bonuses', 'branchDailyTargets']) {
        const row = fixture[collectionName];
        put(collectionName, row.id, row);
      }
    }

    put('customers', `emu_customer_${branch.id}`, {
      name: `TEST - عميل ${branch.code}`,
      phone: `0100000${String(branches.indexOf(branch) + 1).padStart(4, '0')}`,
      createdAt: stamp,
      updatedAt: stamp,
      totalSpent: 0,
      emulatorSeed: true,
    });
  }

  for (const product of products) {
    const { id, ...publicData } = product;
    put('products', id, { ...publicData, createdAt: stamp, updatedAt: stamp, emulatorSeed: true });
  }

  const costs = {
    emu_french_rose: 0.8,
    emu_oriental_a: 1.0,
    emu_oriental_b: 0.75,
    emu_musk_b: 0.7,
    emu_original_100ml: 300,
    emu_box_30ml: 8,
  };
  for (const [productId, cost] of Object.entries(costs)) {
    put('productCosts', productId, { cost, updatedAt: stamp, emulatorSeed: true });
  }

  for (const row of pricing) {
    const { id, ...data } = row;
    put('pricing', id, { ...data, createdAt: stamp, updatedAt: stamp });
  }

  const inventoryProducts = products.map((product) => product.id);
  for (const branch of branches) {
    for (const productId of inventoryProducts) {
      put('inventory', `${branch.id}_${productId}`, {
        branchId: branch.id,
        productId,
        quantity: productId === 'emu_original_100ml' ? 12 : productId === 'emu_box_30ml' ? 40 : 2500,
        updatedAt: stamp,
        emulatorSeed: true,
      });
    }
  }

  put('apsEmulatorMeta', 'seed_v1', {
    projectId: PROJECT_ID,
    seedVersion: 1,
    createdAt: stamp,
    businessDate: businessDate.padded,
    storedBusinessDate: businessDate.stored,
    authUsers: Object.fromEntries(Object.entries(authUsers).map(([role, user]) => [role, { uid: user.uid, email: user.email }])),
    branchIds: branches.map((branch) => branch.id),
    productIds: products.map((product) => product.id),
    seededCollections: [
      'users', 'branches', 'counters', 'products', 'productCosts', 'pricing',
      'inventory', 'customers', 'sales', 'returns', 'expenses', 'loans',
      'bonuses', 'branchDailyTargets', 'monthlyTargets', 'monthlyEmployeeTargets',
    ],
    warning: 'Local emulator fixture only. Do not export/import into production.',
  });

  // Keep every write deterministic and below Firestore's 500-write batch ceiling.
  for (let offset = 0; offset < writes.length; offset += 400) {
    const batch = db.batch();
    for (const write of writes.slice(offset, offset + 400)) {
      batch.set(write.ref, write.data);
    }
    await batch.commit();
  }

  console.log('\nAPS Emulator seed completed successfully.');
  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Business date (Cairo 03:00 rule): ${businessDate.padded} [stored key: ${businessDate.stored}]`);
  console.log(`Synthetic history: ${historyDays} business days per branch`);
  console.log('Test accounts (all use the same local-only password):');
  for (const [role, user] of Object.entries(authUsers)) console.log(`  ${role}: ${user.email} (UID: ${user.uid})`);
  console.log(`Password: ${TEST_PASSWORD}`);
  console.log(`Branches: ${branches.length}`);
  console.log(`Products: ${products.length}`);
  console.log(`Pricing rows: ${pricing.length}`);
  console.log(`Inventory rows: ${branches.length * inventoryProducts.length}`);
  console.log(`Firestore documents written: ${writes.length}`);
  console.log('\nSeeded collections: users, branches, counters, products, productCosts, pricing, inventory, customers, sales, returns, expenses, loans, bonuses, branchDailyTargets, monthlyTargets, monthlyEmployeeTargets.');
  console.log('Daily closing records are intentionally NOT created; all seeded branches remain open for testing.');
  console.log('Only deterministic emulatorSeed documents are written; no collection is wiped.');
  console.log('No production Firebase project was contacted.');

  await admin.app().delete();
}

main().catch((error) => {
  console.error('\nAPS Emulator seed failed safely.');
  console.error(error?.stack || error?.message || String(error));
  process.exitCode = 1;
});
