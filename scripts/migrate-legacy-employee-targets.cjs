#!/usr/bin/env node
/**
 * One-time migration of embedded monthlyTargets.salesTargets into
 * monthlyEmployeeTargets. DRY RUN by default.
 *
 * Existing destination documents are treated as conflicts and never
 * overwritten. This script intentionally DOES NOT delete legacy salesTargets.
 * Source cleanup must be a separate, manually verified operation.
 *
 * APPLY requires:
 *   --apply
 *   GCLOUD_PROJECT=erp-system-8179a
 *   APS_CONFIRM_TARGET_MIGRATION=YES
 */
const admin = require("firebase-admin");

const EXPECTED_PROJECT = "erp-system-8179a";
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.env.APS_CONFIRM_TARGET_MIGRATION === "YES";
const BATCH_SIZE = 200;

if (PROJECT_ID !== EXPECTED_PROJECT) {
  console.error(`Refusing to run: expected GCLOUD_PROJECT=${EXPECTED_PROJECT}, received ${PROJECT_ID || "(missing)"}`);
  process.exit(1);
}
if (APPLY && !CONFIRM) {
  console.error("APPLY requires APS_CONFIRM_TARGET_MIGRATION=YES.");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});
const db = admin.firestore();

function toTargetId(month, branchId, employeeId) {
  return `${month}__${branchId}__${employeeId}`;
}

async function main() {
  const [branchSnapshot, employeeSnapshot] = await Promise.all([
    db.collection("monthlyTargets").get(),
    db.collection("monthlyEmployeeTargets").get(),
  ]);

  const existingIds = new Set(employeeSnapshot.docs.map((doc) => doc.id));
  const creates = [];
  const conflicts = [];
  const invalid = [];

  for (const branchDoc of branchSnapshot.docs) {
    const data = branchDoc.data() || {};
    const embedded = Array.isArray(data.salesTargets) ? data.salesTargets : [];
    if (!embedded.length) continue;

    if (!/^\d{4}-\d{2}$/.test(String(data.month || "")) || !data.branchId) {
      invalid.push({ branchDocId: branchDoc.id, reason: "Missing/invalid month or branchId" });
      continue;
    }

    for (const employee of embedded) {
      const employeeId = String(employee?.employeeId || "").trim();
      const employeeName = String(employee?.employeeName || "").trim();
      const amount = Number(employee?.amount);

      if (!employeeId || !employeeName || !Number.isFinite(amount) || amount < 0) {
        invalid.push({ branchDocId: branchDoc.id, employeeId, reason: "Invalid employee target fields" });
        continue;
      }

      const id = toTargetId(data.month, data.branchId, employeeId);
      if (existingIds.has(id)) {
        conflicts.push({ id, branchDocId: branchDoc.id, employeeId });
        continue;
      }
      existingIds.add(id);

      creates.push({
        id,
        branchDocId: branchDoc.id,
        data: {
          month: data.month,
          branchId: data.branchId,
          branchName: String(data.branchName || ""),
          employeeId,
          employeeName,
          role: String(employee.role || "seller"),
          amount,
          createdBy: String(data.createdBy || ""),
          updatedBy: "approved-maintenance-migration",
          updatedByName: "APS target migration",
          createdAt: data.createdAt || admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          migrationVersion: 2,
        },
      });
    }
  }

  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  console.log(`Branch target documents scanned: ${branchSnapshot.size}`);
  console.log(`Existing employee target documents: ${employeeSnapshot.size}`);
  console.log(`New employee target documents to create: ${creates.length}`);
  console.log(`Existing destination conflicts (never overwritten): ${conflicts.length}`);
  console.log(`Invalid legacy rows/documents requiring manual review: ${invalid.length}`);
  console.log("Legacy monthlyTargets.salesTargets fields will NOT be deleted by this script.");
  if (conflicts.length) console.log("Conflict sample:", JSON.stringify(conflicts.slice(0, 30), null, 2));
  if (invalid.length) console.log("Invalid sample:", JSON.stringify(invalid.slice(0, 30), null, 2));

  if (!APPLY || !creates.length) {
    console.log("Dry run complete. No Firestore writes performed.");
    return;
  }

  // Firestore create() fails rather than overwriting if a target ID appears
  // after the initial scan. This preserves any concurrent/newer destination.
  for (let offset = 0; offset < creates.length; offset += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = creates.slice(offset, offset + BATCH_SIZE);
    chunk.forEach(({ id, data }) => {
      batch.create(db.collection("monthlyEmployeeTargets").doc(id), data);
    });
    await batch.commit();
    console.log(`Created ${Math.min(offset + BATCH_SIZE, creates.length)} / ${creates.length}`);
  }

  console.log("Target migration created missing destination documents only.");
  console.log("Keep legacy salesTargets until destination values are independently compared and verified.");
}

main()
  .catch((error) => {
    console.error("Target migration failed:", error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (admin.apps.length) await admin.app().delete();
  });
