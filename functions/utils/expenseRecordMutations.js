const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { getRecordBusinessDate, assertBusinessDatesOpenInTransaction } = require("./businessDateGuard");

/**
 * Soft-cancel an expense, loan, employee incentive or branch daily incentive.
 * The source record is retained for audit/history. The source business day and
 * branch are re-read in the same transaction as the status update.
 */
async function cancelRecordOnOpenBusinessDay({
  db,
  recordRef,
  expectedBranchId,
  actorUid,
  actorName,
  reason = "",
}) {
  if (!db || !recordRef || typeof expectedBranchId !== "string" || !expectedBranchId.trim()) {
    throw new HttpsError("invalid-argument", "A record, database and branch are required");
  }
  if (typeof actorUid !== "string" || !actorUid.trim()) {
    throw new HttpsError("unauthenticated", "An authenticated actor is required");
  }
  if (typeof reason !== "string" || reason.trim().length > 500) {
    throw new HttpsError("invalid-argument", "Cancellation reason must be 500 characters or fewer");
  }

  let beforeRecord = null;
  let afterRecord = null;
  await db.runTransaction(async (transaction) => {
    const freshSnapshot = await transaction.get(recordRef);
    if (!freshSnapshot.exists) {
      throw new HttpsError("not-found", "Record not found");
    }

    const freshRecord = freshSnapshot.data();
    if (freshRecord?.branchId !== expectedBranchId) {
      throw new HttpsError("failed-precondition", "Record branch changed; reload and try again");
    }
    const status = String(freshRecord?.status || "").trim().toLowerCase();
    if (freshRecord?.isCancelled === true || ["cancelled", "canceled"].includes(status) || Boolean(freshRecord?.cancelledAt)) {
      throw new HttpsError("failed-precondition", "This record has already been cancelled");
    }

    const businessDate = getRecordBusinessDate(freshRecord);
    await assertBusinessDatesOpenInTransaction(transaction, db, expectedBranchId, [businessDate]);

    const cancelledAt = FieldValue.serverTimestamp();
    const cancellationData = {
      status: "cancelled",
      isCancelled: true,
      cancelledAt,
      cancelledBy: actorUid,
      cancelledByName: String(actorName || "").trim().slice(0, 160),
      cancellationReason: reason.trim(),
    };

    transaction.update(recordRef, cancellationData);
    beforeRecord = freshRecord;
    afterRecord = {
      ...freshRecord,
      status: "cancelled",
      isCancelled: true,
      cancelledAt: new Date().toISOString(),
      cancelledBy: actorUid,
      cancelledByName: cancellationData.cancelledByName,
      cancellationReason: reason.trim(),
    };
  });

  return { before: beforeRecord, after: afterRecord };
}

/**
 * Update a financial record only while both its original and destination
 * business dates are open. The record is re-read and changed in one
 * transaction, preventing stale preflight reads and closing races.
 */
async function updateRecordOnOpenBusinessDay({ db, recordRef, expectedBranchId, updateData }) {
  if (!db || !recordRef || typeof expectedBranchId !== "string" || !expectedBranchId.trim()) {
    throw new HttpsError("invalid-argument", "A record, database and branch are required");
  }
  if (!updateData || typeof updateData !== "object" || Array.isArray(updateData)) {
    throw new HttpsError("invalid-argument", "Valid update data is required");
  }

  let beforeRecord = null;
  let afterRecord = null;
  await db.runTransaction(async (transaction) => {
    const freshSnapshot = await transaction.get(recordRef);
    if (!freshSnapshot.exists) throw new HttpsError("not-found", "Record not found");
    const freshRecord = freshSnapshot.data() || {};
    if (freshRecord.branchId !== expectedBranchId) {
      throw new HttpsError("failed-precondition", "Record branch changed; reload and try again");
    }
    if (isCancelledFinancialRecord(freshRecord)) {
      throw new HttpsError("failed-precondition", "Cancelled records cannot be edited");
    }

    const originalBusinessDate = getRecordBusinessDate(freshRecord);
    const nextRecord = { ...freshRecord, ...updateData };
    const updatedBusinessDate = getRecordBusinessDate(nextRecord);
    await assertBusinessDatesOpenInTransaction(
      transaction,
      db,
      expectedBranchId,
      [...new Set([originalBusinessDate, updatedBusinessDate])]
    );
    transaction.update(recordRef, updateData);
    beforeRecord = freshRecord;
    afterRecord = { ...freshRecord, ...updateData };
  });
  return { before: beforeRecord, after: afterRecord };
}

async function createRecordOnOpenBusinessDay({ db, collectionName, recordData, branchId, businessDate }) {
  if (!db || !collectionName || !recordData || typeof branchId !== "string" || !branchId.trim()) {
    throw new HttpsError("invalid-argument", "A database, collection, record and branch are required");
  }
  const recordRef = db.collection(collectionName).doc();
  await db.runTransaction(async (transaction) => {
    await assertBusinessDatesOpenInTransaction(transaction, db, branchId, [businessDate]);
    transaction.create(recordRef, recordData);
  });
  return recordRef;
}

function isCancelledFinancialRecord(record) {
  const status = String(record?.status || "").trim().toLowerCase();
  return Boolean(
    record?.isCancelled === true ||
    record?.cancelled === true ||
    record?.cancelledAt ||
    status === "cancelled" ||
    status === "canceled"
  );
}

module.exports = { cancelRecordOnOpenBusinessDay, updateRecordOnOpenBusinessDay, createRecordOnOpenBusinessDay, isCancelledFinancialRecord };
