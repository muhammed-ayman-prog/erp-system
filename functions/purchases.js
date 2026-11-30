const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { getBusinessDateKey } = require("./utils/businessDate");

const { requireRoles, assertBranchAccess } = require("./utils/authorization");

const {
  validateBranch,
  validateItems,
} = require("./utils/validators");

const {
  readInventory,
  writeInventory,
} = require("./utils/inventory");

const {
  STOCK_TYPES,
} = require("./constants/stockTypes");

exports.createPurchase = onCall(
  withLog(
    {
      action: "CREATE_PURCHASE",
      module: "Purchases",
      severity: "success",
    },
    async (request) => {

      const allowedPurchaseRoles = ["owner", "supervisor", "assistant_manager"];
      const { uid: callerUid, caller: userData } = await requireRoles(request, allowedPurchaseRoles);
      const { branchId, items } = request.data || {};

      if (
        typeof branchId !== "string" ||
        !branchId.trim() ||
        branchId !== branchId.trim() ||
        branchId === "all" ||
        branchId === "__all_assigned__"
      ) {
        throw new HttpsError("invalid-argument", "A concrete branch is required");
      }
      validateBranch(branchId);
      validateItems(items);

      assertBranchAccess(userData, branchId);

      const db = admin.firestore();

      const purchaseRef =
        db.collection("purchases").doc();
      const businessDate = getBusinessDateKey(new Date());

      const stockLogRefs = items.map(() => db.collection("stock").doc());
      const branchSnap = await db.collection("branches").doc(branchId).get();

      if (!branchSnap.exists) {
        throw new HttpsError("not-found", "Branch not found");
      }

      const branchData = branchSnap.data() || {};
      if (
        branchData.archived === true ||
        branchData.isArchived === true ||
        ["disabled", "inactive", "archived"].includes(String(branchData.status || "").toLowerCase())
      ) {
        throw new HttpsError("failed-precondition", "Archived branches cannot receive purchases");
      }
      const branchName = String(branchData.name || "");

      // Inventory, purchase and stock movements are committed atomically.
      // The callback keeps all retry-sensitive state local to each attempt.
      await db.runTransaction(async (transaction) => {
        const stockResults = [];

        for (const item of items) {
          const { inventoryRef, before } = await readInventory(
            transaction,
            branchId,
            item.productId
          );
          if (!Number.isFinite(before) || before < 0) {
            throw new HttpsError("failed-precondition", `Invalid stock balance for product ${item.productId}`);
          }
          const after = before + Number(item.quantity);
          if (!Number.isFinite(after)) {
            throw new HttpsError("failed-precondition", `Stock balance overflow for product ${item.productId}`);
          }
          stockResults.push({ item, inventoryRef, before, after });
        }

        for (const stock of stockResults) {
          writeInventory(
            transaction,
            stock.inventoryRef,
            branchId,
            stock.item.productId,
            stock.after
          );
        }

        const now = FieldValue.serverTimestamp();
        transaction.set(purchaseRef, {
          items: items.map((item) => ({
            productId: item.productId,
            quantity: Number(item.quantity),
          })),
          branchId,
          branchName,
          userId: callerUid,
          userName: userData?.name || "",
          businessDate,
          createdAt: now,
          undone: false,
        });

        stockResults.forEach((stock, index) => {
          transaction.set(stockLogRefs[index], {
            productId: stock.item.productId,
            branchId,
            quantity: Number(stock.item.quantity),
            before: stock.before,
            after: stock.after,
            type: STOCK_TYPES.PURCHASE,
            direction: "IN",
            movementType: "PURCHASE",
            movementSource: "PURCHASE",
            referenceId: purchaseRef.id,
            userId: callerUid,
            userName: userData?.name || "",
            businessDate,
            createdAt: now,
          });
        });
      });

      const totalQty = items.reduce(
  (sum, item) => sum + Number(item.quantity),
  0
);
return {
  success: true,

  purchaseId: purchaseRef.id,

  // Branch
  branchId,
  branchName,

  // Target
  targetId: purchaseRef.id,
  targetName: `${items.length} Item(s) - Qty ${totalQty}`,

  // Audit
  before: null,

  after: {
    purchaseId: purchaseRef.id,
    itemsCount: items.length,
    totalQuantity: totalQty,
  },

  logDetails: {
    itemsCount: items.length,
    totalQuantity: totalQty,
    items: items.map(item => ({

  productId: item.productId,

  quantity: Number(item.quantity)

})),
  },
};

    }
  )
);

// Reverse a purchase through the trusted backend only.
exports.undoPurchase = onCall(
  withLog(
    {
      action: "UNDO_PURCHASE",
      module: "Purchases",
      severity: "warning",
    },
    async (request) => {
      const allowedRoles = ["owner", "supervisor"];
      const { uid: callerUid, caller } = await requireRoles(request, allowedRoles);

      const purchaseId = request.data?.purchaseId;
      if (
        typeof purchaseId !== "string" ||
        !purchaseId.trim() ||
        purchaseId !== purchaseId.trim() ||
        purchaseId.length > 150
      ) {
        throw new HttpsError("invalid-argument", "Invalid purchase ID");
      }

      const db = admin.firestore();
      const purchaseRef = db.collection("purchases").doc(purchaseId);
      const purchaseSnap = await purchaseRef.get();
      if (!purchaseSnap.exists) {
        throw new HttpsError("not-found", "Purchase not found");
      }

      const purchase = purchaseSnap.data() || {};
      const branchId = purchase.branchId;
      if (
        typeof branchId !== "string" ||
        !branchId.trim() ||
        branchId !== branchId.trim() ||
        branchId === "all" ||
        branchId === "__all_assigned__"
      ) {
        throw new HttpsError("failed-precondition", "Purchase has invalid branch data");
      }

      assertBranchAccess(caller, branchId);

      if (purchase.undone === true) {
        throw new HttpsError("failed-precondition", "Purchase already undone");
      }

      if (
        !Array.isArray(purchase.items) ||
        purchase.items.length === 0 ||
        purchase.items.length > 100
      ) {
        throw new HttpsError("failed-precondition", "Purchase items are invalid");
      }

      const items = purchase.items.map((item) => {
        const productId = typeof item?.productId === "string"
          ? item.productId.trim()
          : "";
        const quantity = Number(item?.quantity);
        if (!productId || !Number.isFinite(quantity) || quantity <= 0) {
          throw new HttpsError("failed-precondition", "Purchase contains invalid items");
        }
        return { productId, quantity };
      });

      const branchSnap = await db.collection("branches").doc(branchId).get();
      if (!branchSnap.exists) {
        throw new HttpsError("failed-precondition", "Purchase branch no longer exists");
      }
      const branchName = purchase.branchName || branchSnap.data()?.name || "";

      // Aggregate quantities so every inventory document is updated once.
      const quantitiesByProduct = new Map();
      for (const item of items) {
        quantitiesByProduct.set(
          item.productId,
          (quantitiesByProduct.get(item.productId) || 0) + item.quantity
        );
      }

      const inventoryRefs = new Map(
        [...quantitiesByProduct.keys()].map((productId) => [
          productId,
          db.collection("inventory").doc(`${branchId}_${productId}`),
        ])
      );

      const undoBusinessDate = getBusinessDateKey(new Date());
      const result = await db.runTransaction(async (transaction) => {
        // Re-read the purchase inside the transaction to prevent duplicate undo.
        const latestPurchaseSnap = await transaction.get(purchaseRef);
        if (!latestPurchaseSnap.exists) {
          throw new HttpsError("not-found", "Purchase not found");
        }
        const latestPurchase = latestPurchaseSnap.data() || {};
        if (latestPurchase.undone === true) {
          throw new HttpsError("failed-precondition", "Purchase already undone");
        }
        if (latestPurchase.branchId !== branchId) {
          throw new HttpsError("failed-precondition", "Purchase branch changed");
        }
        if (JSON.stringify(latestPurchase.items || []) !== JSON.stringify(purchase.items || [])) {
          throw new HttpsError("aborted", "Purchase items changed. Reload and try again.");
        }

        // All inventory reads happen before any writes.
        const inventoryEntries = [];
        for (const [productId, ref] of inventoryRefs.entries()) {
          const snap = await transaction.get(ref);
          if (!snap.exists) {
            throw new HttpsError(
              "failed-precondition",
              `Inventory record missing for product ${productId}`
            );
          }
          const current = Number(snap.data()?.quantity ?? 0);
          if (!Number.isFinite(current) || current < 0) {
            throw new HttpsError("failed-precondition", "Invalid inventory quantity");
          }
          const deduction = quantitiesByProduct.get(productId);
          if (current < deduction) {
            throw new HttpsError(
              "failed-precondition",
              `Cannot undo purchase: insufficient remaining stock for product ${productId}`
            );
          }
          inventoryEntries.push({
            productId,
            ref,
            before: current,
            after: current - deduction,
          });
        }

        const balances = new Map(
          inventoryEntries.map((entry) => [entry.productId, entry])
        );
        const now = FieldValue.serverTimestamp();

        transaction.update(purchaseRef, {
          undone: true,
          undoneAt: now,
          undoneBusinessDate: undoBusinessDate,
          undoneBy: callerUid,
          undoneByName: caller.name || caller.displayName || "",
        });

        for (const entry of inventoryEntries) {
          transaction.update(entry.ref, {
            quantity: entry.after,
            updatedAt: now,
          });
        }

        // Preserve one stock movement per original purchase line.
        for (const item of items) {
          const balance = balances.get(item.productId);
          const stockRef = db.collection("stock").doc();
          transaction.set(stockRef, {
            branchId,
            branchName,
            productId: item.productId,
            quantity: item.quantity,
            direction: "OUT",
            movementType: "PURCHASE_UNDO",
            movementSource: "PURCHASE",
            type: "purchase_undo",
            referenceId: purchaseId,
            businessDate: undoBusinessDate,
            createdAt: now,
            userId: callerUid,
            userName: caller.name || caller.displayName || "",
            before: balance.before,
            after: balance.after,
          });
        }

        return {
          before: inventoryEntries.map(({ productId, before }) => ({ productId, quantity: before })),
          after: inventoryEntries.map(({ productId, after }) => ({ productId, quantity: after })),
          totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
          itemCount: items.length,
        };
      });

      return {
        success: true,
        branchId,
        branchName,
        targetId: purchaseId,
        targetName: `Purchase ${purchaseId}`,
        before: result.before,
        after: result.after,
        logDetails: {
          purchaseId,
          itemCount: result.itemCount,
          totalQuantity: result.totalQuantity,
        },
      };
    }
  )
);