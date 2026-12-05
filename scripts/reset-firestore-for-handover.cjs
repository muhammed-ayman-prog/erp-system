"use strict";

/**
 * APS production handover reset.
 *
 * Default mode is read-only. Destructive execution requires:
 *   --apply
 *   --confirm-project erp-system-8179a
 *   --confirm-reset APS-FINAL-HANDOVER
 *
 * Run from the APS project root. Uses Google Application Default Credentials.
 */

const fs = require("node:fs");
const path = require("node:path");
const admin = require("firebase-admin");
const { FieldValue, FieldPath } = require("firebase-admin/firestore");

const TARGET_PROJECT_ID = "erp-system-8179a";
const KEEP_USER_EMAIL = "admin@dev.com";
const CONFIRM_RESET_PHRASE = "APS-FINAL-HANDOVER";
const PAGE_SIZE = 300;
const WRITE_BATCH_SIZE = 400;

// Branches are resolved by their stored `name` field, not by order or IDs.
// Each branch must match exactly once before destructive mode is allowed.
const REQUIRED_BRANCHES = [
  {
    key: "abbasAkkad1",
    label: "عباس العقاد 1 / Abbas Akkad 1",
    aliases: ["عباس العقاد 1", "Abbas Akkad 1"],
  },
  {
    key: "abbasAkkad2",
    label: "عباس العقاد 2 / Abbas Akkad 2",
    aliases: ["عباس العقاد 2", "Abbas Akkad 2"],
  },
  {
    key: "abbasAkkad3",
    label: "عباس العقاد 3 / Abbas Akkad 3",
    aliases: ["عباس العقاد 3", "Abbas Akkad 3"],
  },
  {
    key: "elRehab",
    label: "الرحاب / El Rehab",
    aliases: ["الرحاب", "El Rehab", "Al Rehab"],
  },
  {
    key: "madinaty",
    label: "مدينتي / Madinaty",
    aliases: ["مدينتي", "Madinaty", "Madinty"],
  },
  {
    key: "elObour",
    label: "العبور / El Obour",
    aliases: ["العبور", "El Obour", "Al Obour", "Obour"],
  },
  {
    key: "cityStars1",
    label: "سيتي ستارز 1 / City Stars 1",
    aliases: ["سيتي ستارز", "سيتي ستارز 1", "City Stars", "City Stars 1"],
  },
  {
    key: "cityStars2",
    label: "سيتي ستارز 2 / City Stars 2",
    aliases: ["سيتي ستارز 2", "City Stars 2"],
  },
];

// Operational/test data removed for the new handover.
const CLEAR_COLLECTIONS = [
  "bonuses",
  "branchDaily",
  "branchDailyTargets",
  "customers",
  "dailyClosings",
  // Reset the trusted backend gate state together with closing records.
  "businessDayLocks",
  "businessDayLockShards",
  "exchangeRequests",
  "expenses",
  "loans",
  "logs",
  "monthlyEmployeeTargets",
  "monthlyTargets",
  "purchases",
  "returnFinancials",
  "returnedItemCosts",
  "returned_items",
  "returns",
  "saleFinancials",
  "sales",
  "stock",
  "stockFinancials",
  "transfers",
  "transferRequests",
  "notifications",
  "adjustments",
  "productLogs",
  "waste",
  "returned_stock",
  "reports",
];

const args = process.argv.slice(2);
const applyMode = args.includes("--apply");
const dryRunMode = args.includes("--dry-run");
const confirmProjectIndex = args.indexOf("--confirm-project");
const confirmedProject = confirmProjectIndex >= 0 ? args[confirmProjectIndex + 1] : "";
const confirmResetIndex = args.indexOf("--confirm-reset");
const confirmedResetPhrase = confirmResetIndex >= 0 ? args[confirmResetIndex + 1] : "";

function fail(message) {
  console.error(`\n[STOP] ${message}\n`);
  process.exit(1);
}

function readConfiguredProjectId() {
  const configPath = path.resolve(process.cwd(), ".firebaserc");
  if (!fs.existsSync(configPath)) fail("Run this script from the project root; .firebaserc was not found.");
  try {
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return config?.projects?.default || "";
  } catch {
    fail("Could not parse .firebaserc.");
  }
}

function normalizeBranchName(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function isArchivedProduct(data) {
  const status = String(data?.status || "").trim().toLowerCase();
  return data?.isArchived === true || data?.archived === true || status === "archived";
}

function serialize(value) {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return { __type: "Date", value: value.toISOString() };
  if (typeof value?.toDate === "function") return { __type: "Timestamp", value: value.toDate().toISOString() };
  if (typeof value?.path === "string" && value?.firestore) return { __type: "DocumentReference", path: value.path };
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value === "object") {
    if (typeof value.latitude === "number" && typeof value.longitude === "number") {
      return { __type: "GeoPoint", latitude: value.latitude, longitude: value.longitude };
    }
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, serialize(nested)]));
  }
  if (["string", "number", "boolean"].includes(typeof value)) return value;
  return String(value);
}

async function getAllDocuments(collectionRef) {
  const documents = [];
  let lastDocument = null;
  while (true) {
    let query = collectionRef.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (lastDocument) query = query.startAfter(lastDocument);
    const snapshot = await query.get();
    documents.push(...snapshot.docs);
    if (snapshot.size < PAGE_SIZE) break;
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
  return documents;
}

async function collectDocumentRecursive(documentRef, output) {
  const snapshot = await documentRef.get();
  if (!snapshot.exists) return;
  output.push({ path: snapshot.ref.path, data: serialize(snapshot.data()) });
  const childCollections = await snapshot.ref.listCollections();
  for (const childCollection of childCollections) {
    await collectCollectionRecursive(childCollection, output);
  }
}

async function collectCollectionRecursive(collectionRef, output) {
  const documents = await getAllDocuments(collectionRef);
  for (const document of documents) await collectDocumentRecursive(document.ref, output);
}

async function countRecursive(collectionRef) {
  let count = 0;
  const documents = await getAllDocuments(collectionRef);
  count += documents.length;
  for (const document of documents) {
    const children = await document.ref.listCollections();
    for (const child of children) count += await countRecursive(child);
  }
  return count;
}

async function commitInChunks(db, operations) {
  for (let offset = 0; offset < operations.length; offset += WRITE_BATCH_SIZE) {
    const batch = db.batch();
    for (const operation of operations.slice(offset, offset + WRITE_BATCH_SIZE)) operation(batch);
    await batch.commit();
  }
}

async function listAllAuthUsers(auth) {
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

function authUserBackupRecord(user) {
  return {
    uid: user.uid,
    email: user.email || null,
    displayName: user.displayName || null,
    disabled: Boolean(user.disabled),
    creationTime: user.metadata?.creationTime || null,
    lastSignInTime: user.metadata?.lastSignInTime || null,
  };
}

function resolveRequiredBranches(branchDocs) {
  const byAlias = new Map();
  for (const branch of REQUIRED_BRANCHES) {
    for (const alias of branch.aliases) byAlias.set(normalizeBranchName(alias), branch.key);
  }

  const matches = new Map(REQUIRED_BRANCHES.map((branch) => [branch.key, []]));
  for (const document of branchDocs) {
    const data = document.data() || {};
    const key = byAlias.get(normalizeBranchName(data.name));
    if (key) matches.get(key).push(document);
  }

  const selected = [];
  const problems = [];
  for (const branch of REQUIRED_BRANCHES) {
    const found = matches.get(branch.key) || [];
    if (found.length === 1) {
      const document = found[0];
      selected.push({
        ref: document.ref,
        id: document.id,
        name: String(document.data()?.name || ""),
        code: String(document.data()?.code || ""),
        key: branch.key,
        data: document.data() || {},
      });
    } else if (found.length === 0) {
      problems.push(`Missing branch: ${branch.label}`);
    } else {
      problems.push(`Ambiguous branch ${branch.label}: ${found.map((doc) => `${doc.id} (${doc.data()?.name || "no name"})`).join(", ")}`);
    }
  }

  return { selected, problems };
}

async function main() {
  if (applyMode && dryRunMode) fail("Use either --dry-run or --apply, not both.");
  if (applyMode && confirmedProject !== TARGET_PROJECT_ID) {
    fail(`Destructive mode requires: --confirm-project ${TARGET_PROJECT_ID}`);
  }
  if (applyMode && confirmedResetPhrase !== CONFIRM_RESET_PHRASE) {
    fail(`Destructive mode also requires: --confirm-reset ${CONFIRM_RESET_PHRASE}`);
  }
  if (!applyMode && (confirmedProject || confirmedResetPhrase)) {
    fail("Confirmation flags are only valid with --apply.");
  }
  const allowedFlags = new Set(["--apply", "--dry-run", "--confirm-project", "--confirm-reset"]);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!allowedFlags.has(arg)) fail(`Unknown argument: ${arg}`);
    if (arg === "--confirm-project" || arg === "--confirm-reset") {
      if (!args[index + 1] || args[index + 1].startsWith("--")) fail(`Missing value after ${arg}`);
      index += 1;
    }
  }
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    fail("An emulator environment variable is set. Remove it before targeting production.");
  }

  const configuredProjectId = readConfiguredProjectId();
  if (configuredProjectId !== TARGET_PROJECT_ID) {
    fail(`Project mismatch. Expected ${TARGET_PROJECT_ID}, .firebaserc says ${configuredProjectId || "(empty)"}.`);
  }

  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: TARGET_PROJECT_ID,
  });

  const db = admin.firestore();
  const auth = admin.auth();
  console.log(`\nAPS Firestore handover reset — project: ${TARGET_PROJECT_ID}`);
  console.log(`Mode: ${applyMode ? "DESTRUCTIVE APPLY" : "READ-ONLY PREVIEW"}`);

  const [branchDocs, productDocs, firestoreUserDocs, authUsers] = await Promise.all([
    getAllDocuments(db.collection("branches")),
    getAllDocuments(db.collection("products")),
    getAllDocuments(db.collection("users")),
    listAllAuthUsers(auth),
  ]);

  if (!branchDocs.length) fail("No branch documents found. Refusing to continue.");
  if (!productDocs.length) fail("No product documents found. Refusing to continue.");

  const { selected: selectedBranches, problems: branchProblems } = resolveRequiredBranches(branchDocs);
  const selectedBranchIds = new Set(selectedBranches.map((branch) => branch.id));
  const branchesToDelete = branchDocs.filter((document) => !selectedBranchIds.has(document.id));

  const archivedProducts = productDocs.filter((document) => isArchivedProduct(document.data() || {}));
  const activeProducts = productDocs.filter((document) => !isArchivedProduct(document.data() || {}));
  const archivedProductIds = new Set(archivedProducts.map((document) => document.id));
  const activeProductIds = new Set(activeProducts.map((document) => document.id));

  const keptAuthUser = authUsers.find((user) => String(user.email || "").trim().toLowerCase() === KEEP_USER_EMAIL);
  if (!keptAuthUser) fail(`Firebase Authentication account ${KEEP_USER_EMAIL} was not found. Nothing was changed.`);
  if (keptAuthUser.disabled) fail(`Firebase Authentication account ${KEEP_USER_EMAIL} is disabled. Enable it before running the reset.`);
  const keptProfile = firestoreUserDocs.find((document) => document.id === keptAuthUser.uid);
  if (!keptProfile) fail(`Firestore users/${keptAuthUser.uid} does not exist for ${KEEP_USER_EMAIL}. Nothing was changed.`);
  const keptProfileData = keptProfile.data() || {};
  if (String(keptProfileData.email || "").trim().toLowerCase() !== KEEP_USER_EMAIL) {
    fail(`Firestore profile users/${keptAuthUser.uid} does not contain the expected email. Nothing was changed.`);
  }
  if (String(keptProfileData.role || "").toLowerCase() !== "owner") {
    fail(`The retained ${KEEP_USER_EMAIL} profile is not role=owner (found: ${keptProfileData.role || "empty"}). Nothing was changed to avoid locking out the owner.`);
  }

  const authUsersToDelete = authUsers.filter((user) => user.uid !== keptAuthUser.uid);
  const firestoreProfilesToDelete = firestoreUserDocs.filter((document) => document.id !== keptAuthUser.uid);
  const branchesToDeleteRecursive = branchesToDelete;
  const archivedProductsToDelete = archivedProducts;

  // Capture only the staff-related fields from retained branches so they can be
  // restored from the pre-reset backup if the handover reset needs rollback.
  const retainedBranchStaffBackup = selectedBranches.map((branch) => {
    const data = branch.data || {};
    return {
      branchId: branch.id,
      branchName: branch.name,
      managerFieldExisted: Object.prototype.hasOwnProperty.call(data, "manager"),
      manager: serialize(data.manager ?? null),
      employeesFieldExisted: Object.prototype.hasOwnProperty.call(data, "employees"),
      employees: serialize(data.employees ?? null),
    };
  });

  const pricingDocs = await getAllDocuments(db.collection("pricing"));
  const pricingForArchivedProducts = pricingDocs.filter((document) => {
    const productId = String(document.data()?.productId || "");
    return productId && archivedProductIds.has(productId);
  });

  const inventoryDocs = await getAllDocuments(db.collection("inventory"));
  const counterDocs = await getAllDocuments(db.collection("counters"));
  const productCostDocs = await getAllDocuments(db.collection("productCosts"));

  const protectedBranchDisplay = selectedBranches.map((branch) => ({
    id: branch.id,
    name: branch.name,
    code: branch.code || "(no code)",
  }));

  console.log("\n[KEEP — selected branches]");
  for (const branch of protectedBranchDisplay) {
    console.log(`  ${branch.name} | id=${branch.id} | code=${branch.code}`);
  }
  console.log(`  Matched ${selectedBranches.length} of ${REQUIRED_BRANCHES.length} required branches.`);

  console.log("\n[RESET — manager and employees on retained branches]");
  for (const branch of retainedBranchStaffBackup) {
    const managerPresent = typeof branch.manager === "string"
      ? Boolean(branch.manager.trim())
      : branch.manager !== null && branch.manager !== undefined;
    const employeeCount = Array.isArray(branch.employees) ? branch.employees.length : 0;
    console.log(`  ${branch.branchName} | manager: ${managerPresent ? "set" : "empty"} | employees: ${employeeCount}`);
  }
  console.log('  Apply will set manager = "" and employees = [] for all eight retained branches.');
  console.log("  Original manager/employees values will be saved in the local backup before any changes.");

  if (branchProblems.length) {
    console.log("\n[BRANCH MATCH ISSUES — destructive mode will refuse to run]");
    branchProblems.forEach((problem) => console.log(`  - ${problem}`));
  }

  console.log("\n[DELETE — test branches]");
  console.log(`  ${branchesToDelete.length} branch document(s) plus their nested subcollections`);
  console.log("\n[KEEP — products]");
  console.log(`  ${activeProducts.length} active product(s)`);
  console.log("\n[DELETE — archived products]");
  for (const product of archivedProducts) {
    console.log(`  ${product.id} | ${product.data()?.name || "(unnamed)"}`);
  }
  console.log(`  Total: ${archivedProducts.length} archived product(s)`);

  console.log("\n[DELETE — Firebase Authentication accounts]");
  console.log(`  Keep: ${KEEP_USER_EMAIL} (${keptAuthUser.uid})`);
  console.log(`  Delete: ${authUsersToDelete.length} other account(s)`);
  console.log("\n[DELETE — Firestore user profiles]");
  console.log(`  Keep: users/${keptAuthUser.uid} (role=${keptProfileData.role})`);
  console.log(`  Delete: ${firestoreProfilesToDelete.length} other profile(s)`);

  console.log("\n[DELETE — product costs]");
  console.log(`  ${productCostDocs.length} productCosts document(s)`);
  console.log("\n[KEEP — pricing]");
  console.log(`  ${pricingDocs.length - pricingForArchivedProducts.length} pricing document(s) retained`);
  console.log(`  ${pricingForArchivedProducts.length} pricing document(s) linked to archived products will be deleted`);

  console.log("\n[RESET — inventory and counters]");
  console.log(`  inventory existing: ${inventoryDocs.length}`);
  console.log(`  inventory target: ${selectedBranches.length * activeProducts.length} records (8 retained branches × active products), all quantity = 0`);
  console.log(`  counters existing: ${counterDocs.length}`);
  console.log(`  counters target: ${selectedBranches.length} records, all lastNumber = 0`);

  console.log("\n[DELETE — operational/test collections]");
  const clearBefore = {};
  for (const collectionName of CLEAR_COLLECTIONS) {
    const count = await countRecursive(db.collection(collectionName));
    clearBefore[collectionName] = count;
    console.log(`  ${collectionName.padEnd(24)} ${count} document(s)`);
  }

  if (!applyMode) {
    console.log("\n[PREVIEW ONLY] No data was changed.");
    if (branchProblems.length) console.log("Resolve the branch names in the Firestore branches collection before running --apply.");
    console.log(`\nAfter reviewing the list, the destructive command is:\n  node .\\scripts\\reset-firestore-for-handover.cjs --apply --confirm-project ${TARGET_PROJECT_ID} --confirm-reset ${CONFIRM_RESET_PHRASE}\n`);
    return;
  }

  if (branchProblems.length || selectedBranches.length !== 8) {
    fail("The eight required branches did not resolve exactly once each. No data was changed.");
  }

  console.log("\n[1/5] Creating a local backup before deletion...");
  const backupDocuments = [];
  for (const collectionName of CLEAR_COLLECTIONS) {
    await collectCollectionRecursive(db.collection(collectionName), backupDocuments);
  }
  for (const document of inventoryDocs) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of counterDocs) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of productCostDocs) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of firestoreProfilesToDelete) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of branchesToDeleteRecursive) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of archivedProductsToDelete) await collectDocumentRecursive(document.ref, backupDocuments);
  for (const document of pricingForArchivedProducts) await collectDocumentRecursive(document.ref, backupDocuments);

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.resolve(process.cwd(), `APS-Firestore-Reset-Backup-${stamp}.json`);
  const backupPayload = {
    metadata: {
      projectId: TARGET_PROJECT_ID,
      createdAt: new Date().toISOString(),
      purpose: "Pre-handover reset backup",
      retainedBranches: protectedBranchDisplay,
      retainedAuthEmail: KEEP_USER_EMAIL,
      archivedProductIds: [...archivedProductIds],
      deletedAuthUsers: authUsersToDelete.map(authUserBackupRecord),
      note: "Firestore data and Authentication account metadata are backed up. Firebase Authentication passwords cannot be exported or restored from this backup.",
    },
    retainedBranchStaffBeforeReset: retainedBranchStaffBackup,
    countsBefore: {
      allBranches: branchDocs.length,
      branchesToDelete: branchesToDelete.length,
      activeProducts: activeProducts.length,
      archivedProducts: archivedProducts.length,
      firestoreUsersToDelete: firestoreProfilesToDelete.length,
      authUsersToDelete: authUsersToDelete.length,
      productCosts: productCostDocs.length,
      pricingLinkedToArchivedProducts: pricingForArchivedProducts.length,
      inventory: inventoryDocs.length,
      counters: counterDocs.length,
      clearCollections: clearBefore,
    },
    documents: backupDocuments,
  };
  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), {
    encoding: "utf8",
    mode: 0o600,
    flag: "wx",
  });
  console.log(`  Backup saved: ${backupPath}`);
  console.log(`  Backed up ${backupDocuments.length} Firestore document(s) recursively.`);

  console.log("\n[2/6] Clearing manager and employees fields on the eight retained branches...");
  const clearBranchStaffOperations = selectedBranches.map((branch) => (batch) => {
    batch.update(branch.ref, { manager: "", employees: [] });
  });
  await commitInChunks(db, clearBranchStaffOperations);
  console.log("  Cleared manager and employees fields on all eight retained branches.");

  console.log("\n[3/6] Removing test Authentication accounts and Firestore profiles...");
  for (const user of authUsersToDelete) {
    await auth.deleteUser(user.uid);
  }
  for (const document of firestoreProfilesToDelete) {
    await db.recursiveDelete(document.ref);
  }

  console.log("\n[4/6] Clearing operational data and removing test branches/products...");
  for (const collectionName of CLEAR_COLLECTIONS) {
    await db.recursiveDelete(db.collection(collectionName));
    console.log(`  Cleared ${collectionName}`);
  }
  await db.recursiveDelete(db.collection("productCosts"));

  for (const document of branchesToDeleteRecursive) {
    await db.recursiveDelete(document.ref);
  }
  for (const document of archivedProductsToDelete) {
    await db.recursiveDelete(document.ref);
  }
  for (const document of pricingForArchivedProducts) {
    await db.recursiveDelete(document.ref);
  }

  console.log("\n[5/6] Resetting inventory and invoice counters for the eight retained branches...");
  const expectedInventoryIds = new Set();
  const inventoryOperations = [];
  for (const branch of selectedBranches) {
    for (const product of activeProducts) {
      const documentId = `${branch.id}_${product.id}`;
      expectedInventoryIds.add(documentId);
      inventoryOperations.push((batch) => {
        batch.set(
          db.collection("inventory").doc(documentId),
          {
            branchId: branch.id,
            productId: product.id,
            quantity: 0,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      });
    }
  }

  for (const document of inventoryDocs) {
    const data = document.data() || {};
    let branchId = typeof data.branchId === "string" ? data.branchId : "";
    let productId = typeof data.productId === "string" ? data.productId : "";
    if ((!branchId || !productId) && document.id.includes("_")) {
      const separatorIndex = document.id.indexOf("_");
      branchId = branchId || document.id.slice(0, separatorIndex);
      productId = productId || document.id.slice(separatorIndex + 1);
    }
    const canonicalId = branchId && productId ? `${branchId}_${productId}` : "";
    if (!selectedBranchIds.has(branchId) || !activeProductIds.has(productId) || document.id !== canonicalId) {
      await db.recursiveDelete(document.ref);
    }
  }
  await commitInChunks(db, inventoryOperations);

  const counterOperations = [];
  for (const branch of selectedBranches) {
    counterOperations.push((batch) => {
      batch.set(db.collection("counters").doc(branch.id), { lastNumber: 0 }, { merge: true });
    });
  }
  const selectedBranchIdSet = new Set(selectedBranches.map((branch) => branch.id));
  for (const document of counterDocs) {
    if (!selectedBranchIdSet.has(document.id)) await db.recursiveDelete(document.ref);
  }
  await commitInChunks(db, counterOperations);

  console.log("\n[6/6] Verifying the final handover state...");
  const errors = [];
  const branchesAfter = await getAllDocuments(db.collection("branches"));
  const branchIdsAfter = new Set(branchesAfter.map((document) => document.id));
  if (branchesAfter.length !== 8 || [...selectedBranchIdSet].some((id) => !branchIdsAfter.has(id))) {
    errors.push(`branches: expected exactly the selected 8, found ${branchesAfter.length}`);
  }
  for (const document of branchesAfter) {
    const data = document.data() || {};
    if (String(data.manager ?? "").trim() !== "") {
      errors.push(`branches/${document.id}: manager was not cleared`);
    }
    if (!Array.isArray(data.employees) || data.employees.length !== 0) {
      errors.push(`branches/${document.id}: employees was not reset to an empty array`);
    }
  }

  const productsAfter = await getAllDocuments(db.collection("products"));
  if (productsAfter.length !== activeProducts.length || productsAfter.some((document) => isArchivedProduct(document.data() || {}))) {
    errors.push(`products: expected ${activeProducts.length} active products and no archived products, found ${productsAfter.length}`);
  }

  const productCostsAfter = await countRecursive(db.collection("productCosts"));
  if (productCostsAfter !== 0) errors.push(`productCosts: expected 0, found ${productCostsAfter}`);

  const userProfilesAfter = await getAllDocuments(db.collection("users"));
  if (userProfilesAfter.length !== 1 || userProfilesAfter[0]?.id !== keptAuthUser.uid) {
    errors.push(`users: expected only users/${keptAuthUser.uid}, found ${userProfilesAfter.length} profile(s)`);
  }
  const authUsersAfter = await listAllAuthUsers(auth);
  if (authUsersAfter.length !== 1 || authUsersAfter[0]?.uid !== keptAuthUser.uid) {
    errors.push(`Firebase Authentication: expected only ${KEEP_USER_EMAIL}, found ${authUsersAfter.length} account(s)`);
  }

  const inventoryAfter = await getAllDocuments(db.collection("inventory"));
  const expectedInventoryCount = selectedBranches.length * activeProducts.length;
  if (inventoryAfter.length !== expectedInventoryCount) {
    errors.push(`inventory: expected ${expectedInventoryCount} records, found ${inventoryAfter.length}`);
  }
  for (const document of inventoryAfter) {
    const data = document.data() || {};
    const expectedId = `${data.branchId}_${data.productId}`;
    if (!selectedBranchIdSet.has(data.branchId) || !activeProductIds.has(data.productId)) {
      errors.push(`inventory/${document.id}: references an unretained branch/product`);
    }
    if (document.id !== expectedId) errors.push(`inventory/${document.id}: non-canonical document ID`);
    if (Number(data.quantity) !== 0) errors.push(`inventory/${document.id}: quantity is not zero`);
  }

  const countersAfter = await getAllDocuments(db.collection("counters"));
  if (countersAfter.length !== 8) errors.push(`counters: expected 8, found ${countersAfter.length}`);
  for (const document of countersAfter) {
    if (!selectedBranchIdSet.has(document.id) || Number(document.data()?.lastNumber) !== 0) {
      errors.push(`counters/${document.id}: unexpected counter or lastNumber is not zero`);
    }
  }

  for (const collectionName of CLEAR_COLLECTIONS) {
    const remaining = await countRecursive(db.collection(collectionName));
    if (remaining !== 0) errors.push(`${collectionName}: ${remaining} document(s) remain`);
  }

  const pricingAfter = await getAllDocuments(db.collection("pricing"));
  const stalePricing = pricingAfter.filter((document) => archivedProductIds.has(String(document.data()?.productId || "")));
  if (stalePricing.length) errors.push(`pricing: ${stalePricing.length} pricing record(s) still reference archived products`);

  if (errors.length) {
    console.error("\n[VERIFY FAILED] Some checks failed. Do not start production operations yet.");
    errors.forEach((error) => console.error(`  - ${error}`));
    console.error(`Backup: ${backupPath}`);
    process.exitCode = 2;
    return;
  }

  console.log("  PASS: exactly the eight requested branches remain.");
  console.log("  PASS: manager fields are empty and employee lists are empty on all retained branches.");
  console.log("  PASS: pre-reset manager/employees values are included in the local backup for recovery.");
  console.log("  PASS: all archived products and their linked pricing records were removed.");
  console.log("  PASS: active products and general pricing records were preserved.");
  console.log("  PASS: productCosts is empty; missing costs resolve to zero in the current sales calculation.");
  console.log(`  PASS: only ${KEEP_USER_EMAIL} remains in Firestore users and Firebase Authentication.`);
  console.log("  PASS: inventory contains only retained branches × active products, with quantity = 0.");
  console.log("  PASS: eight counters remain, each with lastNumber = 0.");
  console.log("  PASS: all configured operational/test collections are empty.");
  console.log("\n[COMPLETE] APS handover reset finished.");
  console.log(`Keep this backup securely: ${backupPath}`);
  console.log("Before the first sale: enter and verify real opening stock for each branch.");
}

main()
  .catch((error) => {
    console.error("\n[FAILED] Reset script stopped:", error?.stack || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (admin.apps.length) await admin.app().delete();
    } catch {
      // Keep the original operation error as the primary output.
    }
  });
