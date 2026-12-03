#!/usr/bin/env node
/*
 * One-time migration: move cost/costPrice out of public `products` documents
 * into the Owner-only `productCosts` collection.
 *
 * Dry run is the default. To apply:
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\\path\\to\\admin-service-account.json
 *   set GCLOUD_PROJECT=erp-system-8179a
 *   set APPLY_PRODUCT_COST_MIGRATION=YES
 *   set CONFIRM_PRODUCT_COST_MIGRATION_PROJECT=erp-system-8179a
 *   node scripts/migrateProductCosts.cjs
 */
const admin = require("firebase-admin");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.env.APPLY_PRODUCT_COST_MIGRATION === "YES";
const CONFIRMED_PROJECT = process.env.CONFIRM_PRODUCT_COST_MIGRATION_PROJECT || "";
const BATCH_SIZE = 200; // two writes per product; stay below Firestore's 500-write limit.

if (!PROJECT_ID) {
  console.error("Set GCLOUD_PROJECT (or FIREBASE_PROJECT_ID) before running this script.");
  process.exit(1);
}
if (APPLY && CONFIRMED_PROJECT !== PROJECT_ID) {
  console.error(`Refusing to apply: set CONFIRM_PRODUCT_COST_MIGRATION_PROJECT to the exact project ID (${PROJECT_ID}).`);
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});

async function main() {
  const db = admin.firestore();
  const productsSnapshot = await db.collection("products").get();
  const candidates = productsSnapshot.docs.filter((doc) => {
    const data = doc.data() || {};
    return Object.prototype.hasOwnProperty.call(data, "cost") ||
      Object.prototype.hasOwnProperty.call(data, "costPrice");
  });

  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Products scanned: ${productsSnapshot.size}`);
  console.log(`Products requiring cost migration: ${candidates.length}`);
  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);

  if (!APPLY) {
    console.log("No data changed. Review the count, back up Firestore, then rerun only after setting APPLY_PRODUCT_COST_MIGRATION=YES and CONFIRM_PRODUCT_COST_MIGRATION_PROJECT to this exact project ID.");
    return;
  }

  let migrated = 0;
  for (let offset = 0; offset < candidates.length; offset += BATCH_SIZE) {
    const slice = candidates.slice(offset, offset + BATCH_SIZE);
    const batch = db.batch();
    for (const productDoc of slice) {
      const data = productDoc.data() || {};
      const privateCost = {
        migratedAt: admin.firestore.FieldValue.serverTimestamp(),
        migrationVersion: 1,
      };
      if (Object.prototype.hasOwnProperty.call(data, "cost")) privateCost.cost = data.cost;
      if (Object.prototype.hasOwnProperty.call(data, "costPrice")) privateCost.costPrice = data.costPrice;

      batch.set(db.collection("productCosts").doc(productDoc.id), privateCost, { merge: true });
      batch.update(productDoc.ref, {
        cost: admin.firestore.FieldValue.delete(),
        costPrice: admin.firestore.FieldValue.delete(),
      });
    }
    await batch.commit();
    migrated += slice.length;
    console.log(`Migrated ${migrated}/${candidates.length}`);
  }

  console.log("Migration completed. Verify sample productCosts records as Owner and confirm legacy product cost fields are absent.");
}

main()
  .catch((error) => {
    console.error("Product cost migration failed:", error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await admin.app().delete();
  });
