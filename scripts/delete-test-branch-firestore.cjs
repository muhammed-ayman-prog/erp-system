"use strict";

/**
 * APS — remove one exact TEST branch and its branch-scoped Firestore data.
 *
 * Safety:
 * - Read-only preview is the default.
 * - Requires the exact production project and a two-part confirmation to apply.
 * - Resolves exactly one branch by name/code/document ID matching TEST.
 * - Scans all top-level collections and nested subcollections for explicit
 *   branch references; does not delete products/pricing unless a document
 *   explicitly references the TEST branch.
 * - Deletes branch-scoped documents recursively.
 * - Preserves users/{uid} and removes only the TEST branch assignments from
 *   those user profiles. Firebase Authentication accounts are never touched.
 * - Writes a complete local JSON backup before the first write.
 */

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const admin = require("firebase-admin");
const { FieldPath, FieldValue } = require("firebase-admin/firestore");

const TARGET_PROJECT_ID = "erp-system-8179a";
const REQUESTED_BRANCH_TOKEN = "TEST";
const PAGE_SIZE = 300;
const APPLY_PHRASE = "DELETE-TEST-BRANCH";

const ID_REFERENCE_FIELDS = new Set([
  "branchId", "branch_id", "branch", "fromBranch", "toBranch",
  "fromBranchId", "toBranchId", "sourceBranchId", "destinationBranchId",
  "originBranchId", "targetBranchId", "assignedBranchId", "homeBranchId",
  "primaryBranchId", "supervisorBranchId", "selectedBranchId",
  "branchRef", "fromBranchRef", "toBranchRef",
]);

const NAME_REFERENCE_FIELDS = new Set([
  "branchName", "branchCode", "fromBranchName", "toBranchName",
  "sourceBranchName", "destinationBranchName", "fromBranchCode",
  "toBranchCode", "sourceBranchCode", "destinationBranchCode",
]);

const ID_ARRAY_FIELDS = new Set([
  "branchIds", "assignedBranchIds", "supervisedBranchIds", "supervisorBranchIds",
  "authorizedBranchIds", "managedBranchIds", "managerBranchIds",
]);

const BRANCH_MAP_FIELDS = new Set([
  "employeeIdsByBranch", "branchAssignmentsById", "branchAccessById",
  "branchRolesById", "branchPermissionsById", "branchMetadataById",
]);

const SINGLE_USER_REFERENCE_FIELDS = [
  ...ID_REFERENCE_FIELDS,
  "assignedBranch", "supervisedBranch", "defaultBranchId",
];

const NAME_USER_REFERENCE_FIELDS = [
  ...NAME_REFERENCE_FIELDS,
];

const LOG_COLLECTIONS = new Set([
  "logs", "productLogs", "auditLogs", "activityLogs",
]);

function fail(message) {
  console.error(`\n[STOP] ${message}\n`);
  process.exitCode = 1;
  throw new Error(message);
}

function parseArgs(argv) {
  const args = [...argv];
  const apply = args.includes("--apply");
  const dryRun = args.includes("--dry-run");
  const projectIndex = args.indexOf("--confirm-project");
  const phraseIndex = args.indexOf("--confirm-delete");
  const confirmProject = projectIndex >= 0 ? args[projectIndex + 1] : "";
  const confirmPhrase = phraseIndex >= 0 ? args[phraseIndex + 1] : "";

  const allowed = new Set(["--apply", "--dry-run", "--confirm-project", "--confirm-delete"]);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!allowed.has(arg)) fail(`Unknown argument: ${arg}`);
    if (arg === "--confirm-project" || arg === "--confirm-delete") {
      if (!args[index + 1] || args[index + 1].startsWith("--")) fail(`Missing value after ${arg}`);
      index += 1;
    }
  }

  if (apply && dryRun) fail("Use either --dry-run or --apply, not both.");
  if (apply && confirmProject !== TARGET_PROJECT_ID) {
    fail(`Apply requires --confirm-project ${TARGET_PROJECT_ID}`);
  }
  if (apply && confirmPhrase !== APPLY_PHRASE) {
    fail(`Apply also requires --confirm-delete ${APPLY_PHRASE}`);
  }
  if (!apply && (confirmProject || confirmPhrase)) {
    fail("Confirmation flags may only be used together with --apply.");
  }

  return { apply };
}

function normalizeToken(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[\s_-]+/g, "");
}

function readConfiguredProjectId() {
  const configPath = path.resolve(process.cwd(), ".firebaserc");
  if (!fs.existsSync(configPath)) fail("Run this script from the APS project root; .firebaserc was not found.");
  try {
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return String(config?.projects?.default || "");
  } catch {
    fail("Could not parse .firebaserc.");
  }
}

function resolveTestBranch(branchDocs) {
  const requested = normalizeToken(REQUESTED_BRANCH_TOKEN);
  const matches = branchDocs.filter((document) => {
    const data = document.data() || {};
    return [document.id, data.name, data.code].some((value) => normalizeToken(value) === requested);
  });

  const unique = new Map(matches.map((document) => [document.ref.path, document]));
  const found = [...unique.values()];
  if (found.length === 0) {
    fail('No branch matched the exact token TEST in branches/{id}, name, or code. Nothing was changed.');
  }
  if (found.length > 1) {
    fail(`More than one branch matched TEST: ${found.map((doc) => `${doc.id} (name=${doc.data()?.name || ""}, code=${doc.data()?.code || ""})`).join("; ")}. Resolve the ambiguity first.`);
  }

  const document = found[0];
  const data = document.data() || {};
  return {
    id: document.id,
    name: String(data.name || REQUESTED_BRANCH_TOKEN),
    code: String(data.code || ""),
    ref: document.ref,
  };
}

function isDocumentReference(value) {
  return Boolean(value && typeof value === "object" && typeof value.path === "string" && value.firestore);
}

function documentReferenceTargetsBranch(value, branch) {
  return isDocumentReference(value) && value.path === `branches/${branch.id}`;
}

function matchesBranchValue(value, branch, kind = "idOrName") {
  if (typeof value !== "string") return false;
  if (kind === "id") return value === branch.id;
  if (kind === "name") {
    const token = normalizeToken(value);
    return token === normalizeToken(branch.name) || (branch.code && token === normalizeToken(branch.code));
  }
  return value === branch.id || matchesBranchValue(value, branch, "name");
}

function inspectValue(value, key, collectionName, branch, depth = 0) {
  if (depth > 30 || value === null || value === undefined) return false;

  if (isDocumentReference(value)) {
    return ID_REFERENCE_FIELDS.has(key) && documentReferenceTargetsBranch(value, branch);
  }

  if (Array.isArray(value)) {
    if (ID_ARRAY_FIELDS.has(key) || key === "branches") {
      const stringMatchKind = key === "branches" ? "idOrName" : "id";
      if (value.some((entry) => matchesBranchValue(entry, branch, stringMatchKind))) return true;
      if (value.some((entry) => entry && typeof entry === "object" && (
        matchesBranchValue(entry.branchId, branch, "id") ||
        matchesBranchValue(entry.id, branch, "id") ||
        matchesBranchValue(entry.name, branch, "name") ||
        matchesBranchValue(entry.code, branch, "name")
      ))) return true;
    }
    return value.some((entry) => inspectValue(entry, "", collectionName, branch, depth + 1));
  }

  if (typeof value === "string") {
    if (ID_REFERENCE_FIELDS.has(key) && matchesBranchValue(value, branch, "idOrName")) return true;
    if (NAME_REFERENCE_FIELDS.has(key) && matchesBranchValue(value, branch, "name")) return true;
    if (LOG_COLLECTIONS.has(collectionName) && key === "targetId" && value === branch.id) return true;
    if (LOG_COLLECTIONS.has(collectionName) && key === "targetName" && matchesBranchValue(value, branch, "name")) return true;
    if (key === "branch" && matchesBranchValue(value, branch, "idOrName")) return true;
    return false;
  }

  if (typeof value === "object") {
    if (ID_REFERENCE_FIELDS.has(key)) {
      const nestedId = value.branchId || value.id;
      const nestedName = value.branchName || value.name || value.code;
      if (matchesBranchValue(nestedId, branch, "id") || matchesBranchValue(nestedName, branch, "name")) return true;
    }
    if (BRANCH_MAP_FIELDS.has(key) && Object.prototype.hasOwnProperty.call(value, branch.id)) return true;
    return Object.entries(value).some(([childKey, childValue]) =>
      inspectValue(childValue, childKey, collectionName, branch, depth + 1)
    );
  }

  return false;
}

function isBranchRelatedDocument(document, branch) {
  const collectionName = document.ref.parent.id;
  const isRootCollection = document.ref.parent.path === collectionName;
  const documentId = document.id;

  if (isRootCollection && collectionName === "branches") {
    const data = document.data() || {};
    return documentId === branch.id ||
      normalizeToken(data.name) === normalizeToken(branch.name) ||
      (branch.code && normalizeToken(data.code) === normalizeToken(branch.code));
  }
  if (isRootCollection && collectionName === "counters" && documentId === branch.id) return true;

  // Inventory and business-day lock documents may encode branchId in their document ID.
  if (isRootCollection && ["inventory", "businessDayLocks", "businessDayLockShards"].includes(collectionName)
      && documentId.startsWith(`${branch.id}_`)) {
    return true;
  }

  return inspectValue(document.data() || {}, "", collectionName, branch);
}

async function getAllDocuments(collectionRef, onPage = null) {
  const documents = [];
  let lastDocument = null;
  while (true) {
    let query = collectionRef.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (lastDocument) query = query.startAfter(lastDocument);
    const snapshot = await query.get();
    documents.push(...snapshot.docs);
    if (typeof onPage === "function") onPage(snapshot.size, documents.length);
    if (snapshot.size < PAGE_SIZE) break;
    lastDocument = snapshot.docs[snapshot.docs.length - 1];
  }
  return documents;
}

async function scanCollection(collectionRef, branch, plan, stats) {
  const startedAt = Date.now();
  stats.collections += 1;
  let matchedHere = 0;
  console.log(`\n[SCAN] ${collectionRef.path}`);

  const docs = await getAllDocuments(collectionRef, (pageSize, totalInCollection) => {
    stats.documents += pageSize;
    if (totalInCollection === pageSize || totalInCollection % PAGE_SIZE === 0) {
      console.log(`  [READ] ${collectionRef.path}: ${totalInCollection} document(s) scanned; overall ${stats.documents}`);
    }
  });

  for (const document of docs) {
    const isTopLevelUserProfile = collectionRef.path === "users";
    const isRelated = isBranchRelatedDocument(document, branch);

    if (isTopLevelUserProfile && isRelated) {
      plan.userProfiles.set(document.ref.path, document.ref);
      matchedHere += 1;
    } else if (isRelated) {
      plan.deleteTargets.set(document.ref.path, document.ref);
      matchedHere += 1;
      continue; // recursiveDelete on this document includes all nested subcollections.
    }

    const childCollections = await document.ref.listCollections();
    for (const childCollection of childCollections) {
      await scanCollection(childCollection, branch, plan, stats);
    }
  }

  const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`[DONE] ${collectionRef.path}: ${docs.length} document(s), ${matchedHere} TEST-related, ${elapsedSeconds}s`);
}

function serialize(value) {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return { __type: "Date", value: value.toISOString() };
  if (typeof value?.toDate === "function") return { __type: "Timestamp", value: value.toDate().toISOString() };
  if (isDocumentReference(value)) return { __type: "DocumentReference", path: value.path };
  if (value && typeof value.latitude === "number" && typeof value.longitude === "number") {
    return { __type: "GeoPoint", latitude: value.latitude, longitude: value.longitude };
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return { __type: "Bytes", base64: Buffer.from(value).toString("base64") };
  }
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, serialize(nested)]));
  }
  if (["string", "number", "boolean"].includes(typeof value)) return value;
  return String(value);
}

async function collectDocumentRecursive(documentRef, output) {
  const snapshot = await documentRef.get();
  if (!snapshot.exists) return;
  output.push({ path: snapshot.ref.path, data: serialize(snapshot.data()) });
  const childCollections = await snapshot.ref.listCollections();
  for (const childCollection of childCollections) {
    const childDocs = await getAllDocuments(childCollection);
    for (const child of childDocs) await collectDocumentRecursive(child.ref, output);
  }
}

const REMOVE_VALUE = Symbol("remove-branch-reference");

function userArrayEntryMatches(entry, branch, field) {
  if (typeof entry === "string") {
    return matchesBranchValue(entry, branch, field === "branches" ? "idOrName" : "id");
  }
  if (!entry || typeof entry !== "object") return false;
  if (field === "employeeAssignments") {
    return matchesBranchValue(entry.branchId, branch, "id") ||
      matchesBranchValue(entry.branchName, branch, "name") ||
      matchesBranchValue(entry.branchCode, branch, "name");
  }
  return matchesBranchValue(entry.branchId, branch, "id") ||
    matchesBranchValue(entry.id, branch, "id") ||
    matchesBranchValue(entry.name, branch, "name") ||
    matchesBranchValue(entry.code, branch, "name");
}

function scrubUserValue(value, key, branch, depth = 0) {
  if (depth > 30 || value === null || value === undefined) {
    return { changed: false, value };
  }

  if (isDocumentReference(value)) {
    return ID_REFERENCE_FIELDS.has(key) && documentReferenceTargetsBranch(value, branch)
      ? { changed: true, value: REMOVE_VALUE }
      : { changed: false, value };
  }

  if (typeof value === "string") {
    const idReference = ID_REFERENCE_FIELDS.has(key) && matchesBranchValue(value, branch, "idOrName");
    const nameReference = NAME_REFERENCE_FIELDS.has(key) && matchesBranchValue(value, branch, "name");
    return idReference || nameReference
      ? { changed: true, value: REMOVE_VALUE }
      : { changed: false, value };
  }

  if (Array.isArray(value)) {
    const branchArray = ID_ARRAY_FIELDS.has(key) || key === "branches" || key === "employeeAssignments";
    let changed = false;
    const next = [];
    for (const entry of value) {
      if (branchArray && userArrayEntryMatches(entry, branch, key)) {
        changed = true;
        continue;
      }
      const cleaned = scrubUserValue(entry, "", branch, depth + 1);
      if (cleaned.changed) changed = true;
      if (cleaned.value !== REMOVE_VALUE) next.push(cleaned.value);
    }
    return changed ? { changed: true, value: next } : { changed: false, value };
  }

  if (typeof value === "object") {
    // Firestore Timestamp, GeoPoint, and other SDK value objects must remain intact.
    if (typeof value.toDate === "function" ||
        (typeof value.latitude === "number" && typeof value.longitude === "number")) {
      return { changed: false, value };
    }

    if (ID_REFERENCE_FIELDS.has(key)) {
      const nestedId = value.branchId || value.id;
      const nestedName = value.branchName || value.name || value.code;
      if (matchesBranchValue(nestedId, branch, "id") || matchesBranchValue(nestedName, branch, "name")) {
        return { changed: true, value: REMOVE_VALUE };
      }
    }

    const next = { ...value };
    let changed = false;

    if (BRANCH_MAP_FIELDS.has(key) && Object.prototype.hasOwnProperty.call(next, branch.id)) {
      delete next[branch.id];
      changed = true;
    }

    for (const [childKey, childValue] of Object.entries(next)) {
      const cleaned = scrubUserValue(childValue, childKey, branch, depth + 1);
      if (!cleaned.changed) continue;
      changed = true;
      if (cleaned.value === REMOVE_VALUE) delete next[childKey];
      else next[childKey] = cleaned.value;
    }

    return changed ? { changed: true, value: next } : { changed: false, value };
  }

  return { changed: false, value };
}

function buildUserProfilePatch(data, branch) {
  const patch = {};
  for (const [field, value] of Object.entries(data || {})) {
    const cleaned = scrubUserValue(value, field, branch);
    if (!cleaned.changed) continue;
    patch[field] = cleaned.value === REMOVE_VALUE ? FieldValue.delete() : cleaned.value;
  }
  return patch;
}

async function main() {
  const { apply } = parseArgs(process.argv.slice(2));

  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    fail("Emulator environment variables are set. This script only targets the configured production project.");
  }

  const configuredProjectId = readConfiguredProjectId();
  if (configuredProjectId !== TARGET_PROJECT_ID) {
    fail(`Project mismatch. Expected ${TARGET_PROJECT_ID}, .firebaserc says ${configuredProjectId || "(empty)"}.`);
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: TARGET_PROJECT_ID,
    });
  }

  const db = admin.firestore();
  console.log("\nAPS — TEST branch Firestore cleanup");
  console.log(`Project: ${TARGET_PROJECT_ID}`);
  console.log(`Mode: ${apply ? "DESTRUCTIVE APPLY" : "READ-ONLY DRY RUN"}`);

  const branchDocs = await getAllDocuments(db.collection("branches"));
  if (!branchDocs.length) fail("The branches collection is empty. Nothing was changed.");
  const branch = resolveTestBranch(branchDocs);

  const plan = {
    deleteTargets: new Map(),
    userProfiles: new Map(),
  };

  const rootCollections = await db.listCollections();
  const scanStats = { collections: 0, documents: 0 };
  console.log(`\n[SCAN START] ${rootCollections.length} root collection(s).`);
  console.log("The script checks each document and its nested collections for explicit TEST branch references.");
  console.log("Progress is printed per collection and every page of up to 300 documents. Dry run is read-only.\n");

  for (let index = 0; index < rootCollections.length; index += 1) {
    const collectionRef = rootCollections[index];
    console.log(`[ROOT ${index + 1}/${rootCollections.length}] ${collectionRef.id}`);
    await scanCollection(collectionRef, branch, plan, scanStats);
  }
  console.log(`\n[SCAN FINISHED] ${scanStats.collections} collection path(s), ${scanStats.documents} document(s) scanned.`);

  // Ensure the TEST branch document is always in the deletion plan.
  plan.deleteTargets.set(branch.ref.path, branch.ref);

  const deleteCounts = new Map();
  for (const ref of plan.deleteTargets.values()) {
    const collectionName = ref.parent.id;
    deleteCounts.set(collectionName, (deleteCounts.get(collectionName) || 0) + 1);
  }

  const userProfileDetails = [];
  for (const ref of plan.userProfiles.values()) {
    const snapshot = await ref.get();
    if (!snapshot.exists) continue;
    const patch = buildUserProfilePatch(snapshot.data() || {}, branch);
    if (Object.keys(patch).length) {
      userProfileDetails.push({ ref, patch, data: snapshot.data() || {} });
    }
  }

  console.log("\n[BRANCH MATCH]");
  console.log(`  Name: ${branch.name}`);
  console.log(`  Code: ${branch.code || "(empty)"}`);
  console.log(`  Document: branches/${branch.id}`);

  console.log("\n[DELETE — Firestore documents, recursively]");
  const orderedCounts = [...deleteCounts.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (!orderedCounts.length) console.log("  (none)");
  for (const [collectionName, count] of orderedCounts) {
    console.log(`  ${collectionName.padEnd(28)} ${count} root document(s)`);
  }
  console.log(`  Total matched root documents: ${plan.deleteTargets.size}`);
  console.log("  Nested subcollections under each matched document are included in recursive deletion.");
  console.log("\n[DELETE PATH PREVIEW]");
  const matchedPaths = [...plan.deleteTargets.keys()].sort();
  for (const documentPath of matchedPaths.slice(0, 100)) console.log(`  ${documentPath}`);
  if (matchedPaths.length > 100) console.log(`  ... and ${matchedPaths.length - 100} more matched document paths`);

  console.log("\n[KEEP — Firestore user profiles]");
  console.log(`  ${userProfileDetails.length} user profile(s) will have only TEST branch assignments removed.`);
  for (const detail of userProfileDetails.slice(0, 20)) console.log(`  DETACH ${detail.ref.path}`);
  if (userProfileDetails.length > 20) console.log(`  ... and ${userProfileDetails.length - 20} more`);
  console.log("  Firebase Authentication accounts will NOT be deleted or modified.");

  console.log("\n[KEEP — shared master data]");
  console.log("  Products, pricing, general settings, and unrelated branch data are not selected unless a document explicitly contains a TEST branch reference.");

  if (!apply) {
    console.log("\n[DRY RUN COMPLETE] No Firestore data was changed.");
    console.log("Review the collection counts and user-profile detach list above.");
    console.log(`To apply after review, run exactly:\n  node .\\scripts\\delete-test-branch-firestore.cjs --apply --confirm-project ${TARGET_PROJECT_ID} --confirm-delete ${APPLY_PHRASE}\n`);
    return;
  }

  // Re-check the branch identity immediately before any write.
  const currentBranchSnapshot = await branch.ref.get();
  if (!currentBranchSnapshot.exists) fail("The TEST branch disappeared after the scan. No changes were made.");
  const currentBranchData = currentBranchSnapshot.data() || {};
  const stillMatches = [branch.ref.id, currentBranchData.name, currentBranchData.code]
    .some((value) => normalizeToken(value) === normalizeToken(REQUESTED_BRANCH_TOKEN));
  if (!stillMatches) fail("The branch identity changed after the scan. No changes were made.");

  // Re-check every deletion root is still branch-related before preparing backup.
  for (const ref of plan.deleteTargets.values()) {
    const snapshot = await ref.get();
    if (!snapshot.exists) continue;
    if (!isBranchRelatedDocument(snapshot, branch)) {
      fail(`A planned document no longer matches the TEST branch: ${ref.path}. No changes were made.`);
    }
  }

  const backupDocuments = [];
  for (const ref of plan.deleteTargets.values()) await collectDocumentRecursive(ref, backupDocuments);

  const backupUserProfiles = [];
  for (const ref of plan.userProfiles.values()) {
    const snapshot = await ref.get();
    if (!snapshot.exists) continue;
    const patch = buildUserProfilePatch(snapshot.data() || {}, branch);
    if (Object.keys(patch).length) {
      backupUserProfiles.push({ path: ref.path, data: serialize(snapshot.data()) });
    }
  }

  const baseDirectory = process.env.LOCALAPPDATA || process.env.TEMP || os.tmpdir();
  const backupDirectory = path.join(baseDirectory, "APS-Patch-Backups", "Firestore-Test-Branch-Delete");
  fs.mkdirSync(backupDirectory, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(backupDirectory, `APS-TEST-Branch-Firestore-Backup-${stamp}.json`);
  const backupPayload = {
    metadata: {
      projectId: TARGET_PROJECT_ID,
      createdAt: new Date().toISOString(),
      purpose: "Pre-delete backup for TEST branch Firestore cleanup",
      branch: { id: branch.id, name: branch.name, code: branch.code },
      deleteRootDocumentCount: plan.deleteTargets.size,
      backedUpFirestoreDocumentCount: backupDocuments.length,
      userProfilesToDetach: backupUserProfiles.length,
      note: "Firestore data only. Firebase Authentication accounts were not modified.",
    },
    deleteRoots: [...plan.deleteTargets.keys()],
    documentsToDelete: backupDocuments,
    userProfilesBeforeDetachment: backupUserProfiles,
  };

  // The backup must be durably written before the first Firestore mutation.
  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), {
    encoding: "utf8",
    mode: 0o600,
    flag: "wx",
  });
  console.log(`\n[BACKUP SAVED] ${backupPath}`);
  console.log(`Backed up ${backupDocuments.length} Firestore document(s) plus ${backupUserProfiles.length} user profile(s).`);

  console.log("\n[1/2] Removing TEST branch references from user profiles...");
  let detachedCount = 0;
  for (const ref of plan.userProfiles.values()) {
    const snapshot = await ref.get();
    if (!snapshot.exists) continue;
    const patch = buildUserProfilePatch(snapshot.data() || {}, branch);
    if (!Object.keys(patch).length) continue;
    await ref.update(patch);
    detachedCount += 1;
  }
  console.log(`Detached TEST branch references from ${detachedCount} user profile(s).`);

  console.log("\n[2/2] Deleting TEST-related Firestore documents recursively...");
  let deletedRoots = 0;
  for (const ref of plan.deleteTargets.values()) {
    await db.recursiveDelete(ref);
    deletedRoots += 1;
    console.log(`  DELETED ${ref.path}`);
  }

  console.log("\n[COMPLETE]");
  console.log(`Deleted ${deletedRoots} matched document tree(s).`);
  console.log(`Updated ${detachedCount} user profile(s); Auth accounts were untouched.`);
  console.log(`Backup: ${backupPath}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error("\n[FAILED]", error?.stack || error?.message || error);
    process.exitCode = 1;
  });
}

module.exports = {
  normalizeToken,
  matchesBranchValue,
  isBranchRelatedDocument,
  buildUserProfilePatch,
};
