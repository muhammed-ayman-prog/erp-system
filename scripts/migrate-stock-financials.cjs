#!/usr/bin/env node
/**
 * One-time migration of sensitive cost fields out of public stock ledger rows.
 *
 * SAFE DEFAULT: DRY RUN. Apply requires:
 *   --apply
 *   GCLOUD_PROJECT=erp-system-8179a
 *   APS_CONFIRM_STOCK_FINANCIAL_MIGRATION=YES
 *
 * Existing destination documents are NEVER overwritten. A collision is
 * reported and the public source document is left untouched for manual review.
 */
const admin = require("firebase-admin");

const EXPECTED_PROJECT = "erp-system-8179a";
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.env.APS_CONFIRM_STOCK_FINANCIAL_MIGRATION === "YES";
const PRIVATE_FIELDS = [
  "unitCost", "totalCost", "cost", "costPrice", "oilCost",
  "oilCostPerML", "containerCost", "overheadCost", "profit",
  "margin", "totalProfit", "overallMargin",
];
const NESTED_PRIVATE_FIELDS = [
  "cost", "costPerML", "unitCost", "oilCost", "oilCostPerML",
  "containerCost", "overheadCost", "profit", "margin",
];

if (PROJECT_ID !== EXPECTED_PROJECT) {
  console.error(`Refusing to run: expected project ${EXPECTED_PROJECT}, received ${PROJECT_ID || "(missing)"}`);
  process.exit(1);
}
if (APPLY && !CONFIRM) {
  console.error("APPLY requires APS_CONFIRM_STOCK_FINANCIAL_MIGRATION=YES.");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});
const db = admin.firestore();

function stripNestedCostFields(value) {
  if (!Array.isArray(value)) return value;
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return entry;
    const clean = { ...entry };
    for (const field of NESTED_PRIVATE_FIELDS) delete clean[field];
    return clean;
  });
}

function buildMigration(doc) {
  const data = doc.data() || {};
  const privateData = {};
  const publicUpdate = {};
  let hasSensitiveData = false;

  for (const field of PRIVATE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      privateData[field] = data[field];
      publicUpdate[field] = admin.firestore.FieldValue.delete();
      hasSensitiveData = true;
    }
  }

  if (Array.isArray(data.oilComponents)) {
    const hasNestedCosts = data.oilComponents.some((component) =>
      component && typeof component === "object" &&
      NESTED_PRIVATE_FIELDS.some((field) =>
        Object.prototype.hasOwnProperty.call(component, field)
      )
    );
    if (hasNestedCosts) {
      privateData.oilComponents = data.oilComponents;
      publicUpdate.oilComponents = stripNestedCostFields(data.oilComponents);
      hasSensitiveData = true;
    }
  }

  if (!hasSensitiveData) return null;

  privateData.stockLogId = doc.id;
  privateData.branchId = data.branchId || null;
  privateData.migratedAt = admin.firestore.FieldValue.serverTimestamp();
  privateData.migrationVersion = 2;

  return { id: doc.id, privateData, publicUpdate };
}

async function migrateOne(candidate) {
  const sourceRef = db.collection("stock").doc(candidate.id);
  const destinationRef = db.collection("stockFinancials").doc(candidate.id);

  return db.runTransaction(async (transaction) => {
    // Re-read both documents inside the transaction so changes made after the
    // dry-run/scan cannot cause stale values to be copied or newer fields deleted.
    const [source, destination] = await Promise.all([
      transaction.get(sourceRef),
      transaction.get(destinationRef),
    ]);
    if (!source.exists) return "source-missing";

    // Never merge over an existing private ledger record: it may contain
    // newer or independently corrected data.
    if (destination.exists) return "collision";

    const currentRow = buildMigration(source);
    if (!currentRow) return "already-clean";

    transaction.create(destinationRef, currentRow.privateData);
    transaction.update(sourceRef, currentRow.publicUpdate);
    return "migrated";
  });
}

async function main() {
  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  console.log("Source: stock | Destination: stockFinancials");
  console.log("Existing destination records will be skipped, never overwritten.");

  const snapshot = await db.collection("stock").get();
  const candidates = snapshot.docs.map(buildMigration).filter(Boolean);
  const destinationRefs = candidates.map((row) => db.collection("stockFinancials").doc(row.id));
  const destinationSnapshots = destinationRefs.length
    ? await db.getAll(...destinationRefs)
    : [];
  const existingIds = new Set(
    destinationSnapshots.filter((doc) => doc.exists).map((doc) => doc.id)
  );
  const collisionRows = candidates.filter((row) => existingIds.has(row.id));
  const safeRows = candidates.filter((row) => !existingIds.has(row.id));

  const fieldCounts = Object.fromEntries(PRIVATE_FIELDS.map((field) => [field, 0]));
  for (const row of candidates) {
    for (const field of PRIVATE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(row.privateData, field)) fieldCounts[field] += 1;
    }
  }

  console.log(`Stock documents scanned: ${snapshot.size}`);
  console.log(`Documents requiring migration: ${candidates.length}`);
  console.log(`Destination collisions (will be skipped): ${collisionRows.length}`);
  console.log(`Documents eligible for migration: ${safeRows.length}`);
  console.log("Sensitive field occurrences:", JSON.stringify(fieldCounts, null, 2));
  if (collisionRows.length) {
    console.log("Collision IDs (review manually; source data is preserved):",
      collisionRows.slice(0, 50).map((row) => row.id).join(", "));
  }

  if (!APPLY || !safeRows.length) {
    console.log("Dry run complete. No Firestore writes performed.");
    return;
  }

  let migrated = 0;
  let racedCollisions = 0;
  let skippedChanged = 0;
  for (let index = 0; index < safeRows.length; index += 1) {
    const result = await migrateOne(safeRows[index]);
    if (result === "migrated") migrated += 1;
    else if (result === "collision") racedCollisions += 1;
    else skippedChanged += 1;
    if ((index + 1) % 25 === 0 || index + 1 === safeRows.length) {
      console.log(`Processed ${index + 1} / ${safeRows.length}`);
    }
  }

  console.log(`Migration complete. Migrated: ${migrated}; destination collisions: ${racedCollisions + collisionRows.length}; source changed/missing/already clean: ${skippedChanged}`);
  console.log("Verify private destination records and public source records before deploying restrictive rules.");
}

main()
  .catch((error) => {
    console.error("Stock financial migration failed:", error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (admin.apps.length) await admin.app().delete();
  });
