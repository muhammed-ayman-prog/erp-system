const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { sanitizeAuditValue } = require("./auditSanitizer");

async function logAction({
  action,
  module = "System",
  severity = "info",
  status = "success",
  performedBy = "unknown",
  performedByName = "",
  branchId = "",
  branchName = "",
  targetId = null,
  targetName = "",
  details = {},
  metadata = {},
  before = null,
  after = null,
  logId,
}) {
  // Sanitize every caller-controlled or handler-provided value centrally.
  // Keep operational and accounting figures (amounts, quantities, payment
  // methods and closing totals) while excluding secrets and cost/profit data.
  const safePayload = sanitizeAuditValue({
    action,
    module,
    severity,
    status,
    performedBy,
    performedByName,
    branchId,
    branchName,
    targetId,
    targetName,
    details,
    metadata,
    before,
    after,
  });

  const payload = {
    ...safePayload,
    source: "cloud_function",
    createdAt: FieldValue.serverTimestamp(),
  };

  const collection = admin.firestore().collection("logs");
  if (typeof logId === "string" && logId.trim()) {
    await collection.doc(logId).set(payload, { merge: false });
  } else {
    await collection.add(payload);
  }
}

module.exports = {
  logAction,
};
