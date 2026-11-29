const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { getCurrentUser } = require("./utils/getCurrentUser");

const db = () => admin.firestore();
const serverTimestamp = () => FieldValue.serverTimestamp();

function getCairoDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getCairoDateKeyFromValue(value) {
  if (!value) return "";
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : value instanceof Date
      ? value
      : null;
  return date && !Number.isNaN(date.getTime()) ? getCairoDateKey(date) : "";
}

function validateTransferDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpsError("invalid-argument", "Invalid transfer date");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new HttpsError("invalid-argument", "Invalid transfer date");
  }

  if (value > getCairoDateKey()) {
    throw new HttpsError("invalid-argument", "Transfer date cannot be in the future");
  }

  return value;
}

function normalizeRole(role) {
  const normalized = typeof role === "string"
    ? role.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";
  return normalized === "manager" ? "branch_manager" : normalized;
}

function requireAuth(request) {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "Login first");
  }
  return request.auth.uid;
}

async function requireActiveUser(uid) {
  const user = await getCurrentUser(uid);
  if (!user || user.status !== "active") {
    throw new HttpsError("permission-denied", "Active user required");
  }
  return { ...user, role: normalizeRole(user.role) };
}

function validateTransferInput(data = {}) {
  const { fromBranch, toBranch, productId } = data;
  const qty = Number(data.qty);

  for (const [field, value] of Object.entries({ fromBranch, toBranch, productId })) {
    if (typeof value !== "string" || !value.trim() || value !== value.trim()) {
      throw new HttpsError("invalid-argument", `${field} is required`);
    }
  }

  if (["all", "__all_assigned__"].includes(fromBranch) || ["all", "__all_assigned__"].includes(toBranch)) {
    throw new HttpsError("invalid-argument", "A specific branch is required");
  }

  if (fromBranch === toBranch) {
    throw new HttpsError("invalid-argument", "Source and destination branches must differ");
  }

  if (!Number.isFinite(qty) || qty <= 0) {
    throw new HttpsError("invalid-argument", "Quantity must be greater than zero");
  }

  const legacyDate = getCairoDateKeyFromValue(data.createdAt || data.requestedAt);
  const transferDate = validateTransferDate(data.transferDate || legacyDate || getCairoDateKey());

  return { fromBranch, toBranch, productId, qty, transferDate };
}

function assertCanRequestFromBranch(user, branchId) {
  if (user.role === "owner") return;

  if (!["branch_manager", "supervisor"].includes(user.role)) {
    throw new HttpsError("permission-denied", "You cannot request stock transfers");
  }

  const branchIds = Array.isArray(user.branchIds) ? [...user.branchIds] : [];
  if (typeof user.branchId === "string") branchIds.push(user.branchId);
  if (!branchIds.includes(branchId)) {
    throw new HttpsError("permission-denied", "You cannot transfer stock from this branch");
  }
}

async function readTransferContext(transaction, input) {
  const productRef = db().collection("products").doc(input.productId);
  const fromBranchRef = db().collection("branches").doc(input.fromBranch);
  const toBranchRef = db().collection("branches").doc(input.toBranch);
  const fromInventoryRef = db().collection("inventory").doc(`${input.fromBranch}_${input.productId}`);
  const toInventoryRef = db().collection("inventory").doc(`${input.toBranch}_${input.productId}`);

  const [productSnap, fromBranchSnap, toBranchSnap, fromInventorySnap, toInventorySnap] = await Promise.all([
    transaction.get(productRef),
    transaction.get(fromBranchRef),
    transaction.get(toBranchRef),
    transaction.get(fromInventoryRef),
    transaction.get(toInventoryRef),
  ]);

  if (!productSnap.exists || productSnap.data()?.isArchived === true) {
    throw new HttpsError("not-found", "Product not found or archived");
  }
  if (!fromBranchSnap.exists || fromBranchSnap.data()?.archived === true || fromBranchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(fromBranchSnap.data()?.status || "").toLowerCase())) {
    throw new HttpsError("failed-precondition", "Source branch is unavailable");
  }
  if (!toBranchSnap.exists || toBranchSnap.data()?.archived === true || toBranchSnap.data()?.isArchived === true || ["disabled", "inactive", "archived"].includes(String(toBranchSnap.data()?.status || "").toLowerCase())) {
    throw new HttpsError("failed-precondition", "Destination branch is unavailable");
  }

  const readQuantity = (snapshot, branchId) => {
    if (!snapshot.exists) return 0;
    const quantity = Number(snapshot.data()?.quantity ?? 0);
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new HttpsError(
        "failed-precondition",
        `Inventory quantity is invalid for branch ${branchId}`
      );
    }
    return quantity;
  };

  const fromQty = readQuantity(fromInventorySnap, input.fromBranch);
  const toQty = readQuantity(toInventorySnap, input.toBranch);

  if (fromQty < input.qty) {
    throw new HttpsError("failed-precondition", "Not enough stock in the source branch");
  }

  return {
    product: productSnap.data(),
    fromBranch: fromBranchSnap.data(),
    toBranch: toBranchSnap.data(),
    fromInventoryRef,
    toInventoryRef,
    fromQty,
    toQty,
  };
}

function writeTransfer(transaction, input, context, actor, transferRef = db().collection("transfers").doc(), approval = null) {

  transaction.set(context.fromInventoryRef, {
    branchId: input.fromBranch,
    productId: input.productId,
    quantity: context.fromQty - input.qty,
  }, { merge: true });

  transaction.set(context.toInventoryRef, {
    branchId: input.toBranch,
    productId: input.productId,
    quantity: context.toQty + input.qty,
  }, { merge: true });

  transaction.create(transferRef, {
    fromBranch: input.fromBranch,
    toBranch: input.toBranch,
    productId: input.productId,
    qty: input.qty,
    transferDate: input.transferDate,
    user: actor.name || "unknown",
    userId: actor.uid,
    userRole: actor.role,
    createdAt: serverTimestamp(),
    reversed: false,
    ...(input.transferRequestId ? { transferRequestId: input.transferRequestId } : {}),
    ...(approval ? { approvedBy: approval.uid, approvedByName: approval.name || "unknown", approvedAt: serverTimestamp() } : {}),
  });

  return transferRef;
}

async function createNotifications(transaction, recipients, notification) {
  const uniqueRecipients = [...new Set(recipients.filter(Boolean))];
  uniqueRecipients.forEach((userId) => {
    const ref = db().collection("notifications").doc();
    transaction.create(ref, {
      userId,
      ...notification,
      read: false,
      createdAt: serverTimestamp(),
    });
  });
}

async function getRequestNotificationRecipients(requester, fromBranch) {
  const snapshot = await db().collection("users").get();
  return snapshot.docs
    .map((doc) => ({ uid: doc.id, ...doc.data() }))
    .filter((user) => {
      if (user.status !== "active" || user.uid === requester.uid) return false;
      if (user.role === "owner") return true;
      return normalizeRole(requester.role) === "branch_manager"
        && normalizeRole(user.role) === "supervisor"
        && ((Array.isArray(user.branchIds) && user.branchIds.includes(fromBranch)) || user.branchId === fromBranch);
    })
    .map((user) => user.uid);
}

exports.getTransferBranches = onCall(
  { region: "us-central1", cors: true },
  async (request) => {
    const uid = requireAuth(request);
    const user = await requireActiveUser(uid);
    if (!["owner", "supervisor", "branch_manager"].includes(user.role)) {
      throw new HttpsError("permission-denied", "You cannot access transfer branches");
    }

    const snapshot = await db().collection("branches").get();
    return snapshot.docs
      .filter((doc) => {
        const data = doc.data();
        return data.isArchived !== true && data.archived !== true && !["disabled", "inactive", "archived"].includes(String(data.status || "").toLowerCase());
      })
      .map((doc) => ({
        id: doc.id,
        name: doc.data().name || doc.id,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
);

exports.createTransferRequest = onCall(
  withLog({
    action: "CREATE_TRANSFER_REQUEST",
    module: "Inventory",
    severity: "info",
  }, async (request) => {
    const uid = requireAuth(request);
    const user = await requireActiveUser(uid);
    if (!["branch_manager", "supervisor"].includes(user.role)) {
      throw new HttpsError("permission-denied", "Only branch managers and supervisors can request transfers");
    }

    const input = validateTransferInput(request.data);
    assertCanRequestFromBranch(user, input.fromBranch);

    const requestRef = db().collection("transferRequests").doc();
    const recipients = await getRequestNotificationRecipients(user, input.fromBranch);
    let branchName = "";
    let productName = input.productId;

    await db().runTransaction(async (transaction) => {
      const context = await readTransferContext(transaction, input);
      branchName = context.fromBranch.name || input.fromBranch;
      productName = context.product.name || input.productId;

      transaction.create(requestRef, {
        ...input,
        status: "pending",
        // The requester, owners, and authorized reviewing supervisors can read this request.
        // This field also supports a secure array-contains subscription from the client.
        visibleTo: [...new Set([uid, ...recipients])],
        requestedBy: uid,
        requestedByName: user.name || "unknown",
        requestedByRole: user.role,
        requestedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      await createNotifications(transaction, recipients, {
        kind: "transfer",
        type: "TRANSFER_REQUEST_CREATED",
        titleEn: "New stock transfer request",
        titleAr: "طلب تحويل مخزون جديد",
        messageEn: `${user.name || "A user"} requested ${input.qty} × ${productName} from ${context.fromBranch.name || input.fromBranch} to ${context.toBranch.name || input.toBranch} for ${input.transferDate}.`,
        messageAr: `${user.name || "مستخدم"} طلب تحويل كمية ${input.qty} من ${productName} من ${context.fromBranch.name || input.fromBranch} إلى ${context.toBranch.name || input.toBranch} بتاريخ ${input.transferDate}.`,
        relatedId: requestRef.id,
      });
    });

    return {
      success: true,
      targetId: requestRef.id,
      targetName: productName,
      branchId: input.fromBranch,
      branchName,
      before: null,
      after: { ...input, status: "pending" },
      logDetails: { ...input, requestedByRole: user.role, requestId: requestRef.id },
    };
  })
);

async function decideTransferRequest(request, decision) {
  const uid = requireAuth(request);
  const user = await requireActiveUser(uid);
  if (!["owner", "supervisor"].includes(user.role)) {
    throw new HttpsError("permission-denied", "You cannot review transfer requests");
  }

  const requestId = request.data?.requestId;
  if (typeof requestId !== "string" || !requestId.trim()) {
    throw new HttpsError("invalid-argument", "Transfer request ID is required");
  }

  const requestRef = db().collection("transferRequests").doc(requestId);
  const transferRefHolder = { id: null };
  let audit = null;

  await db().runTransaction(async (transaction) => {
    const requestSnap = await transaction.get(requestRef);
    if (!requestSnap.exists) {
      throw new HttpsError("not-found", "Transfer request not found");
    }

    const transferRequest = requestSnap.data();
    const requestedByRole = normalizeRole(transferRequest.requestedByRole);
    if (transferRequest.status !== "pending") {
      throw new HttpsError("failed-precondition", "This request has already been processed");
    }
    if (transferRequest.requestedBy === uid) {
      throw new HttpsError("permission-denied", "You cannot approve or reject your own request");
    }

    if (requestedByRole === "branch_manager") {
      if (!["owner", "supervisor"].includes(user.role)) {
        throw new HttpsError("permission-denied", "Only a supervisor or owner can review this request");
      }
      if (user.role === "supervisor") {
        assertCanRequestFromBranch(user, transferRequest.fromBranch);
      }
    } else if (requestedByRole === "supervisor") {
      if (user.role !== "owner") {
        throw new HttpsError("permission-denied", "Only the owner can review a supervisor request");
      }
    } else {
      throw new HttpsError("failed-precondition", "Unsupported request creator role");
    }

    let transferId = null;
    let productName = transferRequest.productId;
    let fromBranchName = transferRequest.fromBranch;
    let toBranchName = transferRequest.toBranch;

    if (decision === "approved") {
      const input = validateTransferInput({
        ...transferRequest,
        transferDate: transferRequest.transferDate || getCairoDateKeyFromValue(
          transferRequest.createdAt || transferRequest.requestedAt
        ) || getCairoDateKey(),
      });
      const context = await readTransferContext(transaction, input);
      productName = context.product.name || input.productId;
      fromBranchName = context.fromBranch.name || input.fromBranch;
      toBranchName = context.toBranch.name || input.toBranch;

      const transferRef = writeTransfer(transaction, {
        ...input,
        transferRequestId: requestId,
      }, context, {
        uid: transferRequest.requestedBy,
        name: transferRequest.requestedByName,
        role: requestedByRole,
      }, undefined, { uid, name: user.name });
      transferId = transferRef.id;
      transferRefHolder.id = transferId;

      transaction.update(requestRef, {
        status: "approved",
        approvedBy: uid,
        approvedByName: user.name || "unknown",
        approvedByRole: user.role,
        approvedAt: serverTimestamp(),
        transferId,
      });
    } else {
      transaction.update(requestRef, {
        status: "rejected",
        rejectedBy: uid,
        rejectedByName: user.name || "unknown",
        rejectedByRole: user.role,
        rejectedAt: serverTimestamp(),
        rejectionNote: typeof request.data?.note === "string" ? request.data.note.trim().slice(0, 500) : "",
      });
    }

    const notificationType = decision === "approved"
      ? "TRANSFER_REQUEST_APPROVED"
      : "TRANSFER_REQUEST_REJECTED";
    await createNotifications(transaction, [transferRequest.requestedBy], {
      kind: "transfer",
      type: notificationType,
      titleEn: decision === "approved" ? "Transfer request approved" : "Transfer request rejected",
      titleAr: decision === "approved" ? "تمت الموافقة على طلب التحويل" : "تم رفض طلب التحويل",
      messageEn: decision === "approved"
        ? `Your request for ${transferRequest.qty} × ${productName} from ${fromBranchName} to ${toBranchName} was approved.`
        : `Your request for ${transferRequest.qty} × ${productName} from ${fromBranchName} to ${toBranchName} was rejected.`,
      messageAr: decision === "approved"
        ? `تمت الموافقة على طلبك لتحويل كمية ${transferRequest.qty} من ${productName} من ${fromBranchName} إلى ${toBranchName}.`
        : `تم رفض طلبك لتحويل كمية ${transferRequest.qty} من ${productName} من ${fromBranchName} إلى ${toBranchName}.`,
      relatedId: requestId,
    });

    audit = {
      requestId,
      productId: transferRequest.productId,
      qty: transferRequest.qty,
      fromBranch: transferRequest.fromBranch,
      toBranch: transferRequest.toBranch,
      requestedBy: transferRequest.requestedBy,
      requestedByRole: transferRequest.requestedByRole,
      status: decision,
      transferId,
      transferDate: transferRequest.transferDate || getCairoDateKeyFromValue(
        transferRequest.createdAt || transferRequest.requestedAt
      ) || getCairoDateKey(),
      branchName: fromBranchName,
      productName,
    };
  });

  return {
    success: true,
    targetId: decision === "approved" ? transferRefHolder.id : requestId,
    targetName: audit?.productName || "Stock transfer",
    branchId: audit?.fromBranch || "",
    branchName: audit?.branchName || "",
    before: { status: "pending" },
    after: { status: decision, transferId: transferRefHolder.id },
    logDetails: audit || {},
  };
}

exports.approveTransferRequest = onCall(
  withLog({
    action: "APPROVE_TRANSFER_REQUEST",
    module: "Inventory",
    severity: "success",
  }, (request) => decideTransferRequest(request, "approved"))
);

exports.rejectTransferRequest = onCall(
  withLog({
    action: "REJECT_TRANSFER_REQUEST",
    module: "Inventory",
    severity: "warning",
  }, (request) => decideTransferRequest(request, "rejected"))
);

exports.executeOwnerTransfer = onCall(
  withLog({
    action: "TRANSFER_STOCK",
    module: "Inventory",
    severity: "success",
  }, async (request) => {
    const uid = requireAuth(request);
    const user = await requireActiveUser(uid);
    if (user.role !== "owner") {
      throw new HttpsError("permission-denied", "Only the owner can execute an immediate transfer");
    }

    const input = validateTransferInput(request.data);
    const transferRef = db().collection("transfers").doc();
    let branchName = "";
    let productName = input.productId;

    await db().runTransaction(async (transaction) => {
      const context = await readTransferContext(transaction, input);
      branchName = context.fromBranch.name || input.fromBranch;
      productName = context.product.name || input.productId;
      writeTransfer(transaction, input, context, user, transferRef);
    });

    return {
      success: true,
      targetId: transferRef.id,
      targetName: productName,
      branchId: input.fromBranch,
      branchName,
      before: null,
      after: input,
      logDetails: { ...input, executedImmediately: true },
    };
  })
);
