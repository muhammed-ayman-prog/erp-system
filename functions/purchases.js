const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { withLog } = require("./utils/withLog");

const { getCurrentUser } =
  require("./utils/getCurrentUser");

const {
  validateBranch,
  validateItems,
} = require("./utils/validators");

const {
  readInventory,
  writeInventory,
} = require("./utils/inventory");

const {
  createStockLog,
} = require("./utils/stockLogs");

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

      const auth = request.auth;

      if (!auth) {
        throw new HttpsError(
          "unauthenticated",
          "Login first"
        );
      }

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

      // ==========================
      // Get User Info
      // ==========================

      
const userData =
  await getCurrentUser(auth.uid);

      const allowedPurchaseRoles = [
        "owner",
        "supervisor",
        "branch_manager",
        "assistant_manager",
      ];
      if (!userData || userData.status !== "active") {
        throw new HttpsError(
          "permission-denied",
          "An active user account is required to create purchases"
        );
      }

      if (!allowedPurchaseRoles.includes(userData.role)) {
        throw new HttpsError(
          "permission-denied",
          "You are not authorized to create purchases"
        );
      }

      const authorizedBranchIds = Array.isArray(userData.branchIds)
        ? userData.branchIds.filter((id) => typeof id === "string" && id.trim() && id === id.trim() && id !== "all" && id !== "__all_assigned__")
        : [];
      if (
        userData.role !== "owner" &&
        !authorizedBranchIds.includes(branchId)
      ) {
        throw new HttpsError(
          "permission-denied",
          "You are not authorized to create purchases for this branch"
        );
      }

      const db = admin.firestore();

      const purchaseRef =
        db.collection("purchases").doc();

      // هنخزن نتائج تحديث المخزون هنا
      const stockResults = [];
      const branchSnap = await db
  .collection("branches")
  .doc(branchId)
  .get();

if (!branchSnap.exists) {
  throw new HttpsError(
    "not-found",
    "Branch not found"
  );
}

const branchData = branchSnap.data();

if (branchData?.archived === true) {
  throw new HttpsError(
    "failed-precondition",
    "Archived branches cannot receive purchases"
  );
}

const branchName = branchData.name;
      // ==========================
      // Transaction
      // ==========================

      await db.runTransaction(async (transaction) => {


  // ==========================
  // READ ALL INVENTORY FIRST
  // ==========================

  for (const item of items) {

    const {
      inventoryRef,
      before,
    } = await readInventory(
      transaction,
      branchId,
      item.productId
    );

    const after =
      before + Number(item.quantity);
    if (after < 0) {
  throw new HttpsError(
    "failed-precondition",
    `Insufficient stock for product ${item.productId}`
  );
}
    stockResults.push({
      item,
      inventoryRef,
      before,
      after,
    });

  }

  // ==========================
  // WRITE ALL INVENTORY
  // ==========================

  for (const stock of stockResults) {

    writeInventory(
      transaction,
      stock.inventoryRef,
      branchId,
      stock.item.productId,
      stock.after
    );

  }

  // ==========================
  // CREATE PURCHASE
  // ==========================

  transaction.set(
    purchaseRef,
    {
      items: items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
      })),

      branchId,
      branchName,

      userId: auth.uid,
      userName: userData?.name || "",

      createdAt:
        admin.firestore.FieldValue.serverTimestamp(),

      undone: false,
    }
  );

});

      // ==========================
      // Stock Logs
      // ==========================

      for (const stock of stockResults) {
        await createStockLog({
            

          productId:
            stock.item.productId,

          branchId,

          quantity:
            Number(stock.item.quantity),

          before:
            stock.before,

          after:
            stock.after,

          type:
            STOCK_TYPES.PURCHASE,

          referenceId:
            purchaseRef.id,

          userId:
            auth.uid,

        });

      }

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
