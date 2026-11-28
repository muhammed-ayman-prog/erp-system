#!/usr/bin/env node
/*
 * One-time migration of cost/margin fields out of branch-readable sales and
 * return documents. Dry-run is the default. Back up Firestore before applying.
 *
 * PowerShell:
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\\secure\\firebase-admin.json"
 *   $env:GCLOUD_PROJECT="erp-system-8179a"
 *   $env:APPLY_SALES_FINANCIAL_MIGRATION="YES"
 *   node scripts/migrateSensitiveSalesFinancials.cjs
 */
const admin = require("firebase-admin");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.env.APPLY_SALES_FINANCIAL_MIGRATION === "YES";
const BATCH_SIZE = 150; // Each record uses at most one private set and one public update.
const COST_FIELDS = ["cost", "costPrice", "oilCostPerML", "oilCost", "containerCost", "overheadCost", "unitCost", "profit", "margin"];

if (!PROJECT_ID) {
  console.error("Set GCLOUD_PROJECT (or FIREBASE_PROJECT_ID) before running this migration.");
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: PROJECT_ID });
const db = admin.firestore();

function removeCostFields(item) {
  const safe = { ...(item || {}) };
  for (const field of COST_FIELDS) delete safe[field];
  if (Array.isArray(safe.oilComponents)) {
    safe.oilComponents = safe.oilComponents.map((component) => {
      const { costPerML, cost, ...publicComponent } = component || {};
      return publicComponent;
    });
  }
  return safe;
}

async function migrateCollection(collectionName, privateCollectionName, transform) {
  const snapshot = await db.collection(collectionName).get();
  const rows = snapshot.docs.map((doc) => transform(doc)).filter(Boolean);
  console.log(`${collectionName}: scanned ${snapshot.size}, migration candidates ${rows.length}`);
  if (!APPLY || !rows.length) return;

  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const batch = db.batch();
    for (const row of rows.slice(offset, offset + BATCH_SIZE)) {
      batch.set(db.collection(privateCollectionName).doc(row.id), row.privateData, { merge: true });
      batch.update(db.collection(collectionName).doc(row.id), row.publicUpdate);
    }
    await batch.commit();
    console.log(`${collectionName}: migrated ${Math.min(offset + BATCH_SIZE, rows.length)}/${rows.length}`);
  }
}

async function main() {
  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  console.log("IMPORTANT: create and verify a Firestore backup before APPLY.");

  await migrateCollection("sales", "saleFinancials", (doc) => {
    const data = doc.data() || {};
    const items = Array.isArray(data.items) ? data.items : [];
    const hasItemCosts = items.some((item) => COST_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(item || {}, field)) ||
      (Array.isArray(item?.oilComponents) && item.oilComponents.some((component) => component && ("cost" in component || "costPerML" in component))));
    const hasTotals = ["totalCost", "totalProfit", "overallMargin"].some((field) => Object.prototype.hasOwnProperty.call(data, field));
    if (!hasItemCosts && !hasTotals) return null;
    const publicItems = items.map(removeCostFields);
    const privateData = {
      invoiceId: doc.id,
      branchId: data.branchId || null,
      migratedAt: admin.firestore.FieldValue.serverTimestamp(),
      migrationVersion: 1,
      items,
      totalCost: Number(data.totalCost) || 0,
      totalProfit: Number(data.totalProfit) || 0,
      overallMargin: Number(data.overallMargin) || 0,
    };
    return {
      id: doc.id,
      privateData,
      publicUpdate: {
        items: publicItems,
        totalCost: admin.firestore.FieldValue.delete(),
        totalProfit: admin.firestore.FieldValue.delete(),
        overallMargin: admin.firestore.FieldValue.delete(),
      },
    };
  });

  await migrateCollection("returns", "returnFinancials", (doc) => {
    const data = doc.data() || {};
    const components = Array.isArray(data.oilComponents) ? data.oilComponents : [];
    const hasTopLevelCosts = COST_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(data, field));
    const hasComponentCosts = components.some((component) => component && ("cost" in component || "costPerML" in component));
    if (!hasTopLevelCosts && !hasComponentCosts) return null;
    const privateCosts = Object.fromEntries(COST_FIELDS
      .filter((field) => Object.prototype.hasOwnProperty.call(data, field))
      .map((field) => [field, data[field]]));
    const publicUpdate = {};
    if (Array.isArray(data.oilComponents)) {
      publicUpdate.oilComponents = removeCostFields({ oilComponents: components }).oilComponents;
    }
    for (const field of COST_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(data, field)) {
        publicUpdate[field] = admin.firestore.FieldValue.delete();
      }
    }
    return {
      id: doc.id,
      privateData: {
        returnId: doc.id,
        branchId: data.branchId || null,
        invoiceDocId: data.invoiceDocId || null,
        migratedAt: admin.firestore.FieldValue.serverTimestamp(),
        migrationVersion: 1,
        ...privateCosts,
        oilComponents: components,
      },
      publicUpdate,
    };
  });

  await migrateCollection("returned_items", "returnedItemCosts", (doc) => {
    const data = doc.data() || {};
    const hasCosts = COST_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(data, field)) ||
      (Array.isArray(data.oilComponents) && data.oilComponents.some((component) => component && ("cost" in component || "costPerML" in component)));
    if (!hasCosts) return null;
    const publicUpdate = {};
    if (Array.isArray(data.oilComponents)) {
      publicUpdate.oilComponents = removeCostFields({ oilComponents: data.oilComponents }).oilComponents;
    }
    for (const field of COST_FIELDS) publicUpdate[field] = admin.firestore.FieldValue.delete();
    return {
      id: doc.id,
      privateData: {
        branchId: data.branchId || null,
        migratedAt: admin.firestore.FieldValue.serverTimestamp(),
        migrationVersion: 1,
        ...Object.fromEntries(COST_FIELDS
          .filter((field) => Object.prototype.hasOwnProperty.call(data, field))
          .map((field) => [field, data[field]])),
        unitCost: Number(data.unitCost) || 0,
        oilCost: Number(data.oilCost) || 0,
        oilCostPerML: Number(data.oilCostPerML) || 0,
        containerCost: Number(data.containerCost) || 0,
        oilComponents: Array.isArray(data.oilComponents) ? data.oilComponents : [],
      },
      publicUpdate,
    };
  });

  if (!APPLY) {
    console.log("Dry run only: no Firestore documents changed. Back up Firestore, then rerun with APPLY_SALES_FINANCIAL_MIGRATION=YES.");
  } else {
    console.log("Migration completed. Verify sample records, then run the updated client/server version.");
  }
}

main().catch((error) => {
  console.error("Sensitive sales financial migration failed:", error?.message || error);
  process.exitCode = 1;
}).finally(async () => {
  if (admin.apps.length) await admin.app().delete();
});
