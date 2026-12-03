/** A cancelled financial row remains in Firestore for history, but has no active financial effect. */
export function isCancelledFinancialRecord(record) {
  const status = String(record?.status || "").trim().toLowerCase();
  return Boolean(
    record?.isCancelled === true ||
    record?.cancelled === true ||
    record?.cancelledAt ||
    status === "cancelled" ||
    status === "canceled"
  );
}

export function isActiveFinancialRecord(record) {
  return !isCancelledFinancialRecord(record);
}


export function getCancellationDetails(record, lang = "ar") {
  if (!isCancelledFinancialRecord(record)) return "";
  const labels = lang === "ar"
    ? { by: "بواسطة", at: "التاريخ", reason: "السبب" }
    : { by: "By", at: "Date", reason: "Reason" };
  const parts = [];
  const actor = String(record?.cancelledByName || "").trim();
  const reason = String(record?.cancellationReason || "").trim();
  if (actor) parts.push(`${labels.by}: ${actor}`);
  if (record?.cancelledAt) {
    let date = null;
    try {
      if (typeof record.cancelledAt.toDate === "function") date = record.cancelledAt.toDate();
      else if (record.cancelledAt instanceof Date) date = record.cancelledAt;
      else if (typeof record.cancelledAt === "string" || typeof record.cancelledAt === "number") date = new Date(record.cancelledAt);
    } catch {
      date = null;
    }
    if (date && Number.isFinite(date.getTime())) {
      parts.push(`${labels.at}: ${date.toLocaleString(lang === "ar" ? "ar-EG" : "en-GB")}`);
    }
  }
  if (reason) parts.push(`${labels.reason}: ${reason}`);
  return parts.join(" • ");
}
