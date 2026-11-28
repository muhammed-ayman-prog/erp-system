#!/usr/bin/env node
/*
 * Build the branch -> employee ID map used by Firestore Rules to isolate each
 * salesperson to their own invoices and employee targets in the same branch.
 * Dry-run is the default. Apply only after backing up Firestore.
 *
 * PowerShell:
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\\secure\\firebase-admin.json"
 *   $env:GCLOUD_PROJECT="erp-system-8179a"
 *   $env:APPLY_SALES_SCOPE_MIGRATION="YES"
 *   node scripts/migrateSalesEmployeeScopes.cjs
 */
const admin = require("firebase-admin");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const APPLY = process.env.APPLY_SALES_SCOPE_MIGRATION === "YES";
const BATCH_SIZE = 400;

if (!PROJECT_ID) {
  console.error("Set GCLOUD_PROJECT (or FIREBASE_PROJECT_ID) before running this migration.");
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: PROJECT_ID });
const db = admin.firestore();

async function main() {
  const usersSnapshot = await db.collection("users").where("role", "==", "sales").get();
  const pending = [];
  const errors = [];
  const branchCache = new Map();

  for (const userDoc of usersSnapshot.docs) {
    const user = userDoc.data() || {};
    const assignedBranches = new Set([
      ...(Array.isArray(user.branchIds) ? user.branchIds : []),
      ...(typeof user.branchId === "string" ? [user.branchId] : []),
    ].filter((id) => typeof id === "string" && id.trim() && !["all", "__all_assigned__"].includes(id)));
    const assignments = Array.isArray(user.employeeAssignments) ? user.employeeAssignments : [];
    const employeeIdsByBranch = {};
    const seenBranches = new Set();

    for (const assignment of assignments) {
      const branchId = String(assignment?.branchId || "").trim();
      const employeeId = String(assignment?.employeeId || "").trim();
      if (!branchId || !employeeId || !assignedBranches.has(branchId) || seenBranches.has(branchId)) {
        errors.push(`${userDoc.id}: invalid or duplicate employee assignment`);
        continue;
      }
      if (!branchCache.has(branchId)) {
        branchCache.set(branchId, await db.collection("branches").doc(branchId).get());
      }
      const branchSnap = branchCache.get(branchId);
      const employeeExists = branchSnap.exists && (branchSnap.data()?.employees || []).some(
        (employee) => String(employee?.id || "") === employeeId
      );
      if (!employeeExists) {
        errors.push(`${userDoc.id}: assigned employee does not exist in branch ${branchId}`);
        continue;
      }
      seenBranches.add(branchId);
      employeeIdsByBranch[branchId] = [employeeId];
    }

    for (const branchId of assignedBranches) {
      if (!seenBranches.has(branchId)) errors.push(`${userDoc.id}: no employee mapping for assigned branch ${branchId}`);
    }

    if (Object.keys(employeeIdsByBranch).length === assignedBranches.size && assignedBranches.size > 0) {
      pending.push({ ref: userDoc.ref, employeeIdsByBranch });
    }
  }

  console.log(`Project: ${PROJECT_ID}`);
  console.log(`Sales users scanned: ${usersSnapshot.size}`);
  console.log(`Users ready to migrate: ${pending.length}`);
  console.log(`Users requiring owner review: ${new Set(errors.map((line) => line.split(":")[0])).size}`);
  console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}`);
  errors.slice(0, 50).forEach((message) => console.warn(`REVIEW: ${message}`));
  if (errors.length > 50) console.warn(`... and ${errors.length - 50} additional mapping issues`);

  if (errors.length) {
    throw new Error("Resolve all salesperson employee assignments before applying this migration.");
  }
  if (!APPLY) {
    console.log("Dry run only: no user documents changed.");
    return;
  }

  for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
    const batch = db.batch();
    pending.slice(offset, offset + BATCH_SIZE).forEach((entry) => {
      batch.update(entry.ref, { employeeIdsByBranch: entry.employeeIdsByBranch });
    });
    await batch.commit();
  }
  console.log("Salesperson branch scopes migrated. Verify sample users and invoice access before opening the system.");
}

main()
  .catch((error) => {
    console.error("Sales scope migration failed:", error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (admin.apps.length) await admin.app().delete();
  });
