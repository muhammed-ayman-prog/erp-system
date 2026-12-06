'use strict';

// Read-only APS Emulator diagnostic. This script cannot connect to production.
const PROJECT_ID = 'demo-aps-staging';
const EMULATOR_HOST = '127.0.0.1:8080';

process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_HOST;
process.env.GCLOUD_PROJECT = PROJECT_ID;

const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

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

  if (Number(values.hour) < 3) {
    const previous = new Date(Date.UTC(year, month - 1, day) - 86400000);
    year = previous.getUTCFullYear();
    month = previous.getUTCMonth() + 1;
    day = previous.getUTCDate();
  }

  return {
    padded: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    stored: `${year}-${month}-${day}`,
  };
}

function amountOf(row) {
  const value = Number(row.amount ?? row.total ?? 0);
  return Number.isFinite(value) ? value : 0;
}

async function main() {
  // Hard guard: never run unless the explicit demo project and local emulator are used.
  if (process.env.FIRESTORE_EMULATOR_HOST !== EMULATOR_HOST || process.env.GCLOUD_PROJECT !== PROJECT_ID) {
    throw new Error('Safety guard failed: expected the local APS demo emulator.');
  }

  const app = initializeApp({ projectId: PROJECT_ID }, 'aps-emulator-read-only-check');
  const db = getFirestore(app);
  const date = getCairoBusinessDate();
  const targetKeys = new Set([date.padded, date.stored]);
  const collections = [
    ['sales', 8],
    ['returns', 8],
    ['expenses', 8],
    ['loans', 8],
    ['bonuses', 8],
    ['branchDailyTargets', 8],
  ];

  console.log('APS Emulator daily seed diagnostic (READ ONLY)');
  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Endpoint: ${EMULATOR_HOST}`);
  console.log(`Cairo business date: ${date.padded} (stored key: ${date.stored})`);
  console.log('');

  let allExpectedCountsMatch = true;
  const resultRows = [];

  for (const [name, expected] of collections) {
    const snapshot = await db.collection(name).where('emulatorSeed', '==', true).get();
    const currentRows = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((row) => targetKeys.has(String(row.businessDate ?? '')));
    const amount = currentRows.reduce((sum, row) => sum + amountOf(row), 0);
    const countMatches = currentRows.length === expected;
    if (!countMatches) allExpectedCountsMatch = false;
    resultRows.push({ name, count: currentRows.length, expected, amount, countMatches });
  }

  const [branchesSnapshot, usersSnapshot] = await Promise.all([
    db.collection('branches').where('emulatorSeed', '==', true).get(),
    db.collection('users').where('emulatorSeed', '==', true).get(),
  ]);

  console.table(resultRows.map(({ name, count, expected, amount, countMatches }) => ({
    collection: name,
    currentDayDocs: count,
    expectedDocs: expected,
    amountEGP: amount,
    status: countMatches ? 'OK' : 'CHECK',
  })));

  console.log(`Seeded branches: ${branchesSnapshot.size} (expected 8)`);
  console.log(`Seeded user profiles: ${usersSnapshot.size} (expected 4)`);

  const sales = resultRows.find((row) => row.name === 'sales');
  const returns = resultRows.find((row) => row.name === 'returns');
  const expenses = resultRows.find((row) => row.name === 'expenses');
  const loans = resultRows.find((row) => row.name === 'loans');
  const bonuses = resultRows.find((row) => row.name === 'bonuses');
  const branchBonuses = resultRows.find((row) => row.name === 'branchDailyTargets');

  console.log('\nExpected synthetic amounts for all 8 branches:');
  console.log(`Sales: EGP ${sales.amount} (expected 9,600)`);
  console.log(`Returns: EGP ${returns.amount} (expected 800)`);
  console.log(`Expenses: EGP ${expenses.amount} (expected 400)`);
  console.log(`Loans: EGP ${loans.amount} (expected 160)`);
  console.log(`Employee bonuses: EGP ${bonuses.amount} (expected 240)`);
  console.log(`Branch bonuses: EGP ${branchBonuses.amount} (expected 200)`);

  if (branchesSnapshot.size !== 8 || usersSnapshot.size !== 4 || !allExpectedCountsMatch) {
    console.error('\nRESULT: CHECK REQUIRED — seed counts do not match the expected current-day fixtures.');
    process.exitCode = 2;
  } else {
    console.log('\nRESULT: PASS — all expected current-day synthetic documents are present.');
  }

  await app.delete();
}

main().catch((error) => {
  console.error('\nRESULT: ERROR');
  console.error(error?.stack || error);
  process.exitCode = 1;
});
