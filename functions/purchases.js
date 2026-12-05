const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { withLog } = require("./utils/withLog");
const { getBusinessDateKey } = require("./utils/businessDate");

const { requireRoles } = require("./utils/authorization");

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
const { buildPurchaseQuantityChanges } = require("./utils/purchaseEdit");

exports.createPurchase = onCall(
  withLog(
    {
      action: "CREATE_PURCHASE",
      module: "Purchases",
      severity: "success",
    },
    async (request) => {

      const { uid: callerUid, caller: userData } = await requireRoles(request, ["owner"]);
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
          version: 1,
          editCount: 0,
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

// Update an existing purchase by applying only its quantity deltas to inventory.
// The invoice ID and creation metadata remain unchanged.
exports.updatePurchase = onCall(
  withLog(
    {
      action: "UPDATE_PURCHASE",
      module: "Purchases",
      severity: "warning",
      // updatePurchase writes one transactional audit entry per changed item.
      // Avoid adding a second generic success row from withLog.
      skipSuccessLog: true,
    },
    async (request) => {
      const { uid: callerUid, caller } = await requireRoles(request, ["owner"]);
      const purchaseId = request.data?.purchaseId;
      const expectedVersion = Number(request.data?.expectedVersion);
      const incomingItems = request.data?.items;

      if (
        typeof purchaseId !== "string" ||
        !purchaseId.trim() ||
        purchaseId !== purchaseId.trim() ||
        purchaseId.length > 150
      ) {
        throw new HttpsError("invalid-argument", "Invalid purchase ID");
      }
      if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
        throw new HttpsError("invalid-argument", "A valid purchase version is required");
      }

      validateItems(incomingItems);
      const items = incomingItems.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
      }));

      const db = admin.firestore();
      const purchaseRef = db.collection("purchases").doc(purchaseId);
      const newBusinessDate = getBusinessDateKey(new Date());
      const result = await db.runTransaction(async (transaction) => {
        const purchaseSnap = await transaction.get(purchaseRef);
        if (!purchaseSnap.exists) {
          throw new HttpsError("not-found", "Purchase not found");
        }

        const purchase = purchaseSnap.data() || {};
        if (purchase.undone === true) {
          throw new HttpsError("failed-precondition", "An undone purchase cannot be edited");
        }
        const branchId = purchase.branchId;
        if (
          typeof branchId !== "string" ||
          !branchId.trim() ||
          branchId !== branchId.trim() ||
          branchId.includes("/") ||
          branchId === "all" ||
          branchId === "__all_assigned__"
        ) {
          throw new HttpsError("failed-precondition", "Purchase has invalid branch data");
        }

        const currentVersion = Math.max(1, Number(purchase.version) || 1);
        if (currentVersion !== expectedVersion) {
          throw new HttpsError("aborted", "This purchase changed after it was opened. Reload the invoice and try again.");
        }

        if (!Array.isArray(purchase.items) || purchase.items.length === 0 || purchase.items.length > 100) {
          throw new HttpsError("failed-precondition", "Purchase items are invalid");
        }

        let changes;
        try {
          changes = buildPurchaseQuantityChanges(purchase.items, items);
        } catch {
          throw new HttpsError("failed-precondition", "Purchase contains invalid items");
        }

        if (!changes.length) {
          throw new HttpsError("failed-precondition", "No purchase changes were found");
        }
        // Up to 166 changed products keeps all inventory, stock-ledger, audit,
        // and invoice writes below Firestore's 500-write transaction limit.
        if (changes.length > 166) {
          throw new HttpsError("failed-precondition", "Too many distinct item changes in one edit. Split the edit into smaller saves.");
        }

        const stockRefs = new Map(changes.map((entry) => [
          entry.productId,
          db.collection("stock").doc(),
        ]));
        const auditRefs = new Map(changes.map((entry) => [
          entry.productId,
          db.collection("logs").doc(),
        ]));

        const inventorySnapshots = [];
        for (const change of changes) {
          const inventoryRef = db.collection("inventory").doc(`${branchId}_${change.productId}`);
          const inventorySnap = await transaction.get(inventoryRef);
          const before = inventorySnap.exists
            ? Number(inventorySnap.data()?.quantity ?? 0)
            : 0;
          if (!Number.isFinite(before) || before < 0) {
            throw new HttpsError("failed-precondition", `Invalid stock balance for product ${change.productId}`);
          }

          const after = before + change.delta;
          if (!Number.isFinite(after) || after < 0) {
            throw new HttpsError(
              "failed-precondition",
              `Insufficient available stock to reduce product ${change.productId}. Available: ${before}, required: ${Math.abs(change.delta)}`
            );
          }

          inventorySnapshots.push({ ...change, inventoryRef, before, after });
        }

        const now = FieldValue.serverTimestamp();
        const nextVersion = currentVersion + 1;
        const branchName = String(purchase.branchName || "");
        const userName = String(caller.name || caller.displayName || "");

        // All reads are complete. Apply inventory deltas, append stock movements,
        // write one audit entry per changed product, and update the same invoice.
        for (const entry of inventorySnapshots) {
          transaction.set(entry.inventoryRef, {
            branchId,
            productId: entry.productId,
            quantity: entry.after,
            updatedAt: now,
          }, { merge: true });

          const isIncrease = entry.delta > 0;
          transaction.create(stockRefs.get(entry.productId), {
            branchId,
            branchName,
            productId: entry.productId,
            quantity: Math.abs(entry.delta),
            direction: isIncrease ? "IN" : "OUT",
            movementType: isIncrease ? "PURCHASE_EDIT_INCREASE" : "PURCHASE_EDIT_DECREASE",
            movementSource: "PURCHASE",
            type: isIncrease ? STOCK_TYPES.PURCHASE_EDIT_INCREASE : STOCK_TYPES.PURCHASE_EDIT_DECREASE,
            referenceId: purchaseId,
            purchaseId,
            businessDate: newBusinessDate,
            createdAt: now,
            userId: callerUid,
            userName,
            before: entry.before,
            after: entry.after,
          });

          transaction.create(auditRefs.get(entry.productId), {
            action: "UPDATE_PURCHASE_ITEM",
            module: "Purchases",
            severity: "warning",
            status: "success",
            performedBy: callerUid,
            performedByName: userName,
            branchId,
            branchName,
            targetId: purchaseId,
            targetName: `Purchase ${purchaseId}`,
            details: {
              productId: entry.productId,
              changeType: entry.oldQuantity === 0
                ? "added"
                : entry.newQuantity === 0
                  ? "removed"
                  : "quantity_changed",
              oldQuantity: entry.oldQuantity,
              newQuantity: entry.newQuantity,
              quantityDelta: entry.delta,
            },
            before: { quantity: entry.oldQuantity },
            after: { quantity: entry.newQuantity },
            metadata: { purchaseVersion: nextVersion },
            source: "cloud_function",
            createdAt: now,
          });
        }

        transaction.update(purchaseRef, {
          items,
          version: nextVersion,
          editCount: Number(purchase.editCount || 0) + 1,
          updatedAt: now,
          updatedBy: callerUid,
          updatedByName: userName,
          lastEditBusinessDate: newBusinessDate,
        });

        return {
          branchId,
          branchName,
          version: nextVersion,
          changedItemsCount: inventorySnapshots.length,
          totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
          changes: inventorySnapshots.map((entry) => ({
            productId: entry.productId,
            oldQuantity: entry.oldQuantity,
            newQuantity: entry.newQuantity,
            delta: entry.delta,
            stockBefore: entry.before,
            stockAfter: entry.after,
            changeType: entry.oldQuantity === 0
              ? "added"
              : entry.newQuantity === 0
                ? "removed"
                : "quantity_changed",
          })),
        };
      });

      return {
        success: true,
        branchId: result.branchId,
        branchName: result.branchName,
        updatedAtMillis: Date.now(),
        targetId: purchaseId,
        targetName: `Purchase ${purchaseId}`,
        before: null,
        after: null,
        logDetails: {
          purchaseId,
          version: result.version,
          changedItemsCount: result.changedItemsCount,
          totalQuantity: result.totalQuantity,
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
      const { uid: callerUid, caller } = await requireRoles(request, ["owner"]);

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