const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");

/**
 * Commit a daily closing only when no guarded financial mutation occurred
 * while the caller was calculating its closing totals.
 *
 * The totals are intentionally calculated outside this transaction so a
 * large branch/day does not exceed Firestore transaction read limits. Every
 * supported financial mutation increments one distributed shard inside its
 * own write transaction. Comparing all shard versions here makes the
 * calculated snapshot safe to commit, or forces the user to reload and retry.
 */
async function commitDailyClosingWithLock({
  db,
  closingRef,
  closingQuery,
  lockRef,
  branchId,
  businessDate,
  shardRefs,
  initialMutationVersions,
  closingData,
  treasuryMovementRef = null,
  treasuryMovementData = null,
  treasurySummaryRef = null,
  treasurySummaryData = null,
  notificationWrites = [],
}) {
  if (!db || !closingRef || !closingQuery || !lockRef || !branchId || !businessDate ||
      !Array.isArray(shardRefs) || !Array.isArray(initialMutationVersions) ||
      shardRefs.length === 0 || shardRefs.length !== initialMutationVersions.length) {
    throw new HttpsError("invalid-argument", "Daily closing lock parameters are incomplete");
  }

  await db.runTransaction(async (transaction) => {
    const readTargets = [closingQuery, lockRef, ...shardRefs];
    if (treasurySummaryRef) readTargets.push(treasurySummaryRef);
    const readSnapshots = await Promise.all(readTargets.map((target) => transaction.get(target)));
    const existingSnapshot = readSnapshots[0];
    const currentLockSnapshot = readSnapshots[1];
    const currentShardSnapshots = readSnapshots.slice(2, 2 + shardRefs.length);
    const treasurySummarySnapshot = treasurySummaryRef ? readSnapshots[2 + shardRefs.length] : null;

    if (existingSnapshot.docs.some((doc) => doc.data()?.status !== "reopened")) {
      throw new HttpsError("already-exists", "This business day is already closed");
    }

    const currentLockData = currentLockSnapshot.exists ? currentLockSnapshot.data() || {} : {};
    const currentMutationVersions = currentShardSnapshots.map((snapshot) => {
      const value = Number(snapshot.exists ? snapshot.data()?.mutationCount : 0);
      if (!Number.isSafeInteger(value) || value < 0) {
        throw new HttpsError("failed-precondition", "A business-day mutation counter is invalid. Contact the system owner before closing this day.");
      }
      return value;
    });
    const mutationsChanged = currentMutationVersions.some((version, index) =>
      version !== initialMutationVersions[index]
    );

    if (currentLockData.status === "closed" || mutationsChanged) {
      throw new HttpsError(
        "failed-precondition",
        "Financial records changed while this day was being closed. Reload the daily closing and try again."
      );
    }

    transaction.create(closingRef, closingData);
    if (treasuryMovementRef && treasuryMovementData) {
      transaction.create(treasuryMovementRef, treasuryMovementData);
    }
    if (treasurySummaryRef && treasurySummaryData && treasuryMovementData) {
      const currentSummary = treasurySummarySnapshot?.exists ? treasurySummarySnapshot.data() || {} : {};
      transaction.set(treasurySummaryRef, {
        ...treasurySummaryData,
        cashDelta: Math.round(((Number(currentSummary.cashDelta) || 0) + (Number(treasuryMovementData.cashDelta) || 0)) * 100) / 100,
        visaDelta: Math.round(((Number(currentSummary.visaDelta) || 0) + (Number(treasuryMovementData.visaDelta) || 0)) * 100) / 100,
        instapayDelta: Math.round(((Number(currentSummary.instapayDelta) || 0) + (Number(treasuryMovementData.instapayDelta) || 0)) * 100) / 100,
      });
    }
    for (const notificationWrite of notificationWrites) {
      if (!notificationWrite?.ref || !notificationWrite?.data) {
        throw new HttpsError("invalid-argument", "A daily closing notification write is invalid");
      }
      transaction.create(notificationWrite.ref, notificationWrite.data);
    }

    transaction.set(lockRef, {
      branchId,
      businessDate,
      status: "closed",
      gateVersion: (Number.isSafeInteger(Number(currentLockData.gateVersion))
        ? Number(currentLockData.gateVersion)
        : 0) + 1,
      updatedAt: FieldValue.serverTimestamp(),
      closedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  });
}

module.exports = { commitDailyClosingWithLock };
