const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { requireActiveCaller, assertBranchAccess } = require("./utils/authorization");
const { sanitizeAuditValue } = require("./utils/auditSanitizer");

const ALLOWED_AUDIT_ACTIONS = {
  Pricing: {
    PRICE_UPDATE: ["owner"],
  },
  Targets: {
    CREATE_MONTHLY_TARGET: ["owner", "supervisor"],
    UPDATE_MONTHLY_TARGET: ["owner", "supervisor"],
  },
  Inventory: {
    ADJUST_STOCK: ["owner", "supervisor", "branch_manager", "assistant_manager"],
    UNDO_ADJUSTMENT: ["owner", "supervisor", "branch_manager", "assistant_manager"],
    UNDO_TRANSFER: ["owner", "supervisor", "branch_manager", "assistant_manager"],
    EDIT_ACTIVITY: ["owner", "supervisor", "branch_manager", "assistant_manager"],
  },
  Products: {
    CREATE_PRODUCT: ["owner"],
    UPDATE_PRODUCT: ["owner"],
    ARCHIVE_PRODUCT: ["owner"],
    RESTORE_PRODUCT: ["owner"],
  },
};

function safeString(value, label, max = 200) {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || value.length > max || value.includes("/")) {
    throw new HttpsError("invalid-argument", `Invalid ${label}`);
  }
  return value.trim();
}

// Client-submitted audit events are claims, not proof that a business write
// succeeded. Keep them explicitly unverified until each privileged operation
// writes its audit record inside the same trusted backend transaction.
exports.createClientAuditLog = onCall(async (request) => {
  const { uid, caller } = await requireActiveCaller(request);
  const action = safeString(request.data?.action, "action", 80);
  const moduleName = safeString(request.data?.module, "module", 80);
  const allowedRoles = ALLOWED_AUDIT_ACTIONS[moduleName]?.[action];
  if (!allowedRoles || !allowedRoles.includes(caller.role)) {
    throw new HttpsError("permission-denied", "This audit action is not allowed for your account");
  }

  const branchId = safeString(request.data?.branchId, "branch ID", 150);
  let branchName = "";
  if (branchId) {
    assertBranchAccess(caller, branchId);
    const branchSnap = await admin.firestore().collection("branches").doc(branchId).get();
    if (!branchSnap.exists) throw new HttpsError("not-found", "Audit branch not found");
    branchName = String(branchSnap.data()?.name || "");
  } else if (moduleName === "Targets") {
    throw new HttpsError("invalid-argument", "A branch is required for this audit action");
  } else if (moduleName === "Inventory" && caller.role !== "owner") {
    throw new HttpsError("invalid-argument", "A branch is required for this audit action");
  }

  const targetId = safeString(request.data?.targetId, "target ID", 500);
  const targetName = safeString(request.data?.targetName, "target name", 300);
  const entityType = safeString(request.data?.entityType, "entity type", 80);
  const before = sanitizeAuditValue(request.data?.before);
  const after = sanitizeAuditValue(request.data?.after);
  const details = sanitizeAuditValue(request.data?.details || {});
  const metadata = sanitizeAuditValue(request.data?.metadata || {});

  const safeLog = sanitizeAuditValue({
    action,
    module: moduleName,
    entityType,
    severity: "warning",
    status: "unverified",
    performedBy: uid,
    performedByName: String(caller.name || caller.displayName || caller.email || "Unknown"),
    branchId,
    branchName,
    targetId,
    targetName,
    before,
    after,
    details,
    metadata,
    version: 1,
    source: "client-reported-unverified",
    verification: "NOT_VERIFIED_BY_BUSINESS_OPERATION",
  });

  await admin.firestore().collection("logs").add({
    ...safeLog,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { success: true };
});
