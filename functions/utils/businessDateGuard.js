const { HttpsError } = require("firebase-functions/v2/https");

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

function getBusinessDateFromTimestamp(value) {
  const date = value && typeof value.toDate === "function"
    ? value.toDate()
    : value instanceof Date
      ? value
      : value?.seconds
        ? new Date(value.seconds * 1000)
        : value
          ? new Date(value)
          : null;

  if (!date || Number.isNaN(date.getTime())) {
    throw new HttpsError("failed-precondition", "Cannot determine the original invoice business date");
  }

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date).map(({ type, value: partValue }) => [type, partValue])
  );

  const day = new Date(Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day)
  ));
  if (Number(parts.hour) < 3) day.setUTCDate(day.getUTCDate() - 1);
  return `${day.getUTCFullYear()}-${day.getUTCMonth() + 1}-${day.getUTCDate()}`;
}

function getRecordBusinessDate(record) {
  if (typeof record?.businessDate === "string" && record.businessDate.trim()) {
    return normalizeBusinessDateKey(record.businessDate.trim());
  }
  return getBusinessDateFromTimestamp(record?.createdAt);
}

/**
 * Returns the business dates that must be open for a mutation.
 *
 * A merchandise refund is a new transaction: it belongs to the day on which
 * the refund is performed. The original sale date is used to validate the
 * invoice and remaining refundable quantity, but a previously closed sale
 * day must not block a refund performed on a different, open business day.
 *
 * Invoice cancellation is different: it reverses the original sale itself,
 * so both the original sale day and the cancellation day must be open.
 */
function getBusinessDatesForMutation({ mutationType, sourceRecord, operationBusinessDate }) {
  const operationDate = normalizeBusinessDateKey(operationBusinessDate);

  if (mutationType === "partialRefund") {
    return [operationDate];
  }

  if (mutationType === "cancelInvoice") {
    return [...new Set([getRecordBusinessDate(sourceRecord), operationDate])];
  }

  throw new HttpsError("invalid-argument", "Unsupported business-date mutation type");
}

async function assertBusinessDatesOpenInTransaction(transaction, firestore, branchId, businessDates) {
  if (typeof branchId !== "string" || !branchId.trim()) {
    throw new HttpsError("failed-precondition", "A valid branch is required to verify the daily closing");
  }

  const dates = [...new Set(businessDates.map(normalizeBusinessDateKey))];
  for (const businessDate of dates) {
    const closingQuery = firestore.collection("dailyClosings")
      .where("branchId", "==", branchId)
      .where("businessDate", "==", businessDate);
    const snapshot = await transaction.get(closingQuery);
    if (snapshot.docs.some((doc) => doc.data()?.status !== "reopened")) {
      throw new HttpsError(
        "failed-precondition",
        `Business day ${businessDate} is closed. An owner must reopen it before changing its transactions.`
      );
    }
  }
}

module.exports = {
  normalizeBusinessDateKey,
  getRecordBusinessDate,
  getBusinessDatesForMutation,
  assertBusinessDatesOpenInTransaction,
};
