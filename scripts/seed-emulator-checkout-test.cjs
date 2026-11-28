"use strict";

// Creates isolated Checkout test records in Firebase Emulator only.
// Safe by design: refuses to run unless the Firestore Emulator is selected
// and the project ID is the local demo project.

const path = require("path");
const { createRequire } = require("module");
const functionsRequire = createRequire(path.join(__dirname, "..", "functions", "index.js"));
const admin = functionsRequire("firebase-admin");
const { FieldValue } = functionsRequire("firebase-admin/firestore");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "";
const FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "";

if (!/^127\.0\.0\.1:8080$|^localhost:8080$/.test(FIRESTORE_EMULATOR_HOST)) {
  console.error("Refusing to run: FIRESTORE_EMULATOR_HOST must be 127.0.0.1:8080 or localhost:8080.");
  process.exit(1);
}

if (PROJECT_ID !== "demo-erp-operations") {
  console.error(`Refusing to run: expected GCLOUD_PROJECT=demo-erp-operations, got '${PROJECT_ID || "(empty)"}'.`);
  process.exit(1);
}

const BRANCH_ID = "test-branch-a";
const OIL_ID = "test-french-oil-security-001";
const BOTTLE_ID = "test-bottle-50ml-security-001";
const BOTTLE_NAME = "TEST Bottle 50ml";
const PRICING_ID = "french_bottle_test_bottle_50ml_security_001";

async function ensureInventory(db, productId, initialQuantity, unit) {
  const ref = db.collection("inventory").doc(`${BRANCH_ID}_${productId}`);
  const snap = await ref.get();

  if (snap.exists) {
    const data = snap.data() || {};
    console.log(`Inventory exists: ${productId} = ${Number(data.quantity || 0)} ${unit} (left unchanged)`);
    return;
  }

  await ref.set({
    branchId: BRANCH_ID,
    productId,
    quantity: initialQuantity,
    unit,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log(`Created inventory: ${productId} = ${initialQuantity} ${unit}`);
}

async function main() {
  admin.initializeApp({ projectId: PROJECT_ID });
  const db = admin.firestore();

  const branchRef = db.collection("branches").doc(BRANCH_ID);
  const branchSnap = await branchRef.get();
  if (!branchSnap.exists) {
    throw new Error(`Required Emulator test branch '${BRANCH_ID}' was not found. No test products were created.`);
  }

  const branchData = branchSnap.data() || {};
  if (branchData.isArchived === true || branchData.archived === true || branchData.status === "archived") {
    throw new Error("Test Branch A is archived. No test products were created.");
  }

  const branchPatch = {};
  if (!branchData.name) branchPatch.name = "Test Branch A";
  if (!branchData.code) branchPatch.code = "TESTA";
  if (Object.keys(branchPatch).length) {
    await branchRef.set(branchPatch, { merge: true });
  }

  const oilRef = db.collection("products").doc(OIL_ID);
  await oilRef.set({
    name: "TEST - French Oil (Checkout Security)",
    type: "oil",
    subCategory: null,
    oilCategory: "French",
    category: "French",
    pricingTier: "French",
    cost: 0.5,
    costPrice: 0.5,
    sellingPrice: null,
    minStock: 50,
    isArchived: false,
    createdBy: "emulator-test-seed",
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  const bottleRef = db.collection("products").doc(BOTTLE_ID);
  await bottleRef.set({
    name: BOTTLE_NAME,
    type: "container",
    subCategory: "bottle",
    category: "container",
    cost: 10,
    costPrice: 10,
    sellingPrice: null,
    minStock: 1,
    isArchived: false,
    createdBy: "emulator-test-seed",
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  await db.collection("pricing").doc(PRICING_ID).set({
    category: "french",
    container: "bottle",
    size: BOTTLE_NAME,
    price: 250,
    productId: BOTTLE_ID,
    note: "EMULATOR ONLY - test sale price, not a real product price",
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  await ensureInventory(db, OIL_ID, 500, "ML");
  await ensureInventory(db, BOTTLE_ID, 5, "PCS");

  const counterRef = db.collection("counters").doc(BRANCH_ID);
  const counterSnap = await counterRef.get();
  if (!counterSnap.exists) {
    await counterRef.set({ branchId: BRANCH_ID, lastNumber: 0, createdAt: FieldValue.serverTimestamp() });
    console.log("Created missing Emulator-only invoice counter at 0.");
  } else {
    console.log(`Invoice counter exists: lastNumber=${Number(counterSnap.data()?.lastNumber || 0)} (left unchanged)`);
  }

  console.log("\nCHECKOUT TEST DATA READY (EMULATOR ONLY)");
  console.log(`Branch: ${BRANCH_ID}`);
  console.log(`Oil product: ${OIL_ID} | initial stock is created at 500 ML only when absent`);
  console.log(`Bottle product: ${BOTTLE_ID} | initial stock is created at 5 PCS only when absent`);
  console.log(`Bottle size: ${BOTTLE_NAME}`);
  console.log("Test sale price: 250 EGP per bottle (test data only)");
  console.log("Expected for one bottle with 50 ML oil: oil -50 ML, bottle -1 PCS.");

  await admin.app().delete();
}

main().catch(async (error) => {
  console.error("Seed failed:", error?.stack || error);
  try { await admin.app().delete(); } catch (_) {}
  process.exitCode = 1;
});
