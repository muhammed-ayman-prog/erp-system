
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");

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
  const payload = {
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
    source: "cloud_function",
    before,
    after,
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
