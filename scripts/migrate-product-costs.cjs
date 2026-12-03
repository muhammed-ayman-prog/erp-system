/*
 * One-time security migration:
 * Move legacy cost/costPrice fields from public products documents into
 * owner-only productCosts documents, then remove the public fields.
 *
 * Default mode is DRY RUN. Pass --apply only after reviewing the dry-run
 * output and confirming a successful Firestore export exists.
 * Uses Application Default Credentials supplied by the execution environment.
 */
const admin = require("firebase-admin");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.argv.includes("--apply");
const CONFIRMED_PROJECT = process.argv.find((argument) => argument.startsWith("--confirm-project="))?.split("=").slice(1).join("=") || "";
if (!PROJECT_ID) {
  console.error("Set GCLOUD_PROJECT or FIREBASE_PROJECT_ID explicitly. No default Firebase project is used.");
  process.exit(1);
}
if (APPLY && CONFIRMED_PROJECT !== PROJECT_ID) {
  console.error(`Refusing to apply: repeat the exact target project with --confirm-project=${PROJECT_ID}`);
  process.exit(1);
}
const COST_FIELDS = ["cost", "costPrice"];

function readValidCost(value, field, productId) {
  if (typeof value !== "number" && typeof value !== "string") {
    throw new Error(`Invalid legacy ${field} value in product ${productId}; no writes have been made.`);
  }
  if (typeof value === "string" && value.trim() === "") {
    throw new Error(`Empty legacy ${field} value in product ${productId}; no writes have been made.`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid legacy ${field} value in product ${productId}; no writes have been made.`);
  }
  return parsed;
}

async function main() {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: PROJECT_ID,
    });
  }

  const db = admin.firestore();
  const productsSnapshot = await db.collection("products").get();
  const operations = [];
  let legacyFieldCount = 0;
  let protectedFieldPreservedCount = 0;
  let fieldsToCopyCount = 0;

  // Complete all reads and validation before making any writes.
  for (const productDoc of productsSnapshot.docs) {
    const product = productDoc.data() || {};
    const legacyFields = COST_FIELDS.filter((field) =>
      Object.prototype.hasOwnProperty.call(product, field),
    );
    if (legacyFields.length === 0) continue;

    legacyFieldCount += legacyFields.length;
    const protectedRef = db.collection("productCosts").doc(productDoc.id);
    const protectedSnap = await protectedRef.get();
    const protectedData = protectedSnap.exists ? protectedSnap.data() || {} : {};
    const fieldsToCopy = {};

    // Preserve each protected field independently. If only `cost` (or only
    // `costPrice`) already exists in productCosts, migrate the missing field
    // instead of dropping it when public legacy fields are removed.
    for (const field of legacyFields) {
      if (Object.prototype.hasOwnProperty.call(protectedData, field)) {
        protectedFieldPreservedCount += 1;
        continue;
      }
      fieldsToCopy[field] = readValidCost(product[field], field, productDoc.id);
      fieldsToCopyCount += 1;
    }

    operations.push({
      productRef: productDoc.ref,
      protectedRef,
      fieldsToCopy,
      legacyFields,
    });
  }

  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Products scanned: ${productsSnapshot.size}`);
  console.log(`Products with legacy public cost fields: ${operations.length}`);
  console.log(`Legacy cost fields found: ${legacyFieldCount}`);
  console.log(`Fields to copy into protected productCosts: ${fieldsToCopyCount}`);
  console.log(`Existing protected fields preserved: ${protectedFieldPreservedCount}`);

  if (!APPLY) {
    console.log("DRY RUN ONLY. No Firestore documents were changed.");
    console.log(`After reviewing these counts and taking a backup, run with --apply --confirm-project=${PROJECT_ID} only when ready.`);
    return;
  }

  // 200 products per batch = at most 400 writes (one set + one update each).
  for (let offset = 0; offset < operations.length; offset += 200) {
    const chunk = operations.slice(offset, offset + 200);
    const batch = db.batch();

    for (const operation of chunk) {
      if (Object.keys(operation.fieldsToCopy).length > 0) {
        batch.set(
          operation.protectedRef,
          {
            ...operation.fieldsToCopy,
            migratedAt: admin.firestore.FieldValue.serverTimestamp(),
            migrationSource: "legacy-products-cost-fields",
          },
          { merge: true },
        );
      }

      const publicFieldDeletes = Object.fromEntries(
        operation.legacyFields.map((field) => [
          field,
          admin.firestore.FieldValue.delete(),
        ]),
      );
      batch.update(operation.productRef, publicFieldDeletes);
    }

    await batch.commit();
    console.log(`Migrated ${Math.min(offset + chunk.length, operations.length)} / ${operations.length}`);
  }

  console.log("Migration completed. Verify owner cost views and non-owner product reads before production deployment.");
}

main()
  .catch((error) => {
    console.error("Product cost migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (admin.apps.length) await admin.app().delete();
  });
