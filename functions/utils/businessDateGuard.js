const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { getRecordBusinessDate: resolveRecordBusinessDate } = require("./businessDate");

const BUSINESS_DAY_MUTATION_SHARD_COUNT = 32;

function normalizeBusinessDateKey(value) {
  if (typeof value !== "string") {
    throw new HttpsError("failed-precondition", "Cannot determine the transaction business date");
  }
  const match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) {
    throw new HttpsError("failed-precondition", "Transaction has an invalid business date");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    throw new HttpsError("failed-precondition", "Transaction has an invalid business date");
  }
  return `${year}-${month}-${day}`;
}

function getRecordBusinessDate(record) {
  const resolved = resolveRecordBusinessDate(record, ["saleDate", "createdAt"]);
  if (!resolved) {
    throw new HttpsError("failed-precondition", "Cannot determine the original invoice business date");
  }
  // Preserve the unpadded YYYY-M-D format used by existing dailyClosings documents.
  return normalizeBusinessDateKey(resolved);
}

/**
 * Returns the business dates that must be open for a mutation.
 *
 * A merchandise refund or exchange is a new transaction: it belongs to the
 * day on which the operation is performed. The original sale date is used to
 * validate the invoice and remaining refundable quantity, but a previously
 * closed sale day must not block an operation performed on another open day.
 *
 * Invoice cancellation is different: it reverses the original sale itself,
 * so both the original sale day and the cancellation day must be open.
 */
function getBusinessDatesForMutation({ mutationType, sourceRecord, operationBusinessDate }) {
  const operationDate = normalizeBusinessDateKey(operationBusinessDate);

  if (mutationType === "partialRefund" || mutationType === "exchange") {
    return [operationDate];
  }

  if (mutationType === "cancelInvoice") {
    return [...new Set([getRecordBusinessDate(sourceRecord), operationDate])];
  }

  throw new HttpsError("invalid-argument", "Unsupported business-date mutation type");
}

function getBusinessDayLockId(branchId, businessDate) {
  const safeBranchId = encodeURIComponent(String(branchId || "").trim());
  const safeDate = normalizeBusinessDateKey(businessDate);
  return `${safeBranchId}__${safeDate}`;
}

function getBusinessDayLockRef(firestore, branchId, businessDate) {
  return firestore.collection("businessDayLocks").doc(getBusinessDayLockId(branchId, businessDate));
}

function getBusinessDayMutationShardRefs(firestore, branchId, businessDate) {
  const lockId = getBusinessDayLockId(branchId, businessDate);
  return Array.from({ length: BUSINESS_DAY_MUTATION_SHARD_COUNT }, (_, index) =>
    firestore.collection("businessDayLockShards").doc(`${lockId}__${index}`)
  );
}

async function readBusinessDayMutationVersions(firestore, branchId, businessDate) {
  const shardRefs = getBusinessDayMutationShardRefs(firestore, branchId, businessDate);
  const snapshots = await Promise.all(shardRefs.map((ref) => ref.get()));
  const mutationVersions = snapshots.map((snapshot) => {
    const value = Number(snapshot.exists ? snapshot.data()?.mutationCount : 0);
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new HttpsError("failed-precondition", "A business-day mutation counter is invalid. Contact the system owner before closing this day.");
    }
    return value;
  });
  return { shardRefs, mutationVersions };
}

/**
 * Validate the day and participate in its mutation gate in the same Firestore
 * transaction as the financial write. A distributed mutation counter avoids
 * a hot per-day write document while the read-only gate check ensures every
 * in-flight transaction conflicts with a closing/reopen state change.
 * Call only after all other transaction reads have completed.
 */
async function assertBusinessDatesOpenInTransaction(transaction, firestore, branchId, businessDates) {
  if (typeof branchId !== "string" || !branchId.trim()) {
    throw new HttpsError("failed-precondition", "A valid branch is required to verify the daily closing");
  }

  const dates = [...new Set(businessDates.map(normalizeBusinessDateKey))];
  const checks = await Promise.all(dates.map(async (businessDate) => {
    const lockRef = getBusinessDayLockRef(firestore, branchId, businessDate);
    const closingQuery = firestore.collection("dailyClosings")
      .where("branchId", "==", branchId)
      .where("businessDate", "==", businessDate);
    const [lockSnapshot, closingSnapshot] = await Promise.all([
      transaction.get(lockRef),
      transaction.get(closingQuery),
    ]);
    const lockData = lockSnapshot.exists ? lockSnapshot.data() || {} : {};
    const hasActiveClosing = closingSnapshot.docs.some((doc) => doc.data()?.status !== "reopened");
    if (lockData.status === "closed" || hasActiveClosing) {
      throw new HttpsError(
        "failed-precondition",
        `Business day ${businessDate} is closed. An owner must reopen it before changing its transactions.`
      );
    }
    return { businessDate };
  }));

  // All reads above are complete. Increment a randomly selected shard for
  // each business date in the same transaction as the financial write.
  for (const check of checks) {
    const shardIndex = Math.floor(Math.random() * BUSINESS_DAY_MUTATION_SHARD_COUNT);
    const shardRef = getBusinessDayMutationShardRefs(firestore, branchId, check.businessDate)[shardIndex];
    transaction.set(shardRef, {
      branchId,
      businessDate: check.businessDate,
      mutationCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  }
}

module.exports = {
  normalizeBusinessDateKey,
  getRecordBusinessDate,
  getBusinessDatesForMutation,
  assertBusinessDatesOpenInTransaction,
  getBusinessDayLockId,
  getBusinessDayLockRef,
  getBusinessDayMutationShardRefs,
  readBusinessDayMutationVersions,
  BUSINESS_DAY_MUTATION_SHARD_COUNT,
};
