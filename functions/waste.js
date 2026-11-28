const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");

const { withLog } = require("./utils/withLog");
const { requireRoles, assertBranchAccess } = require("./utils/authorization");

const WASTE_TYPES = new Set([
  "tester",
  "atasheh",
  "damage",
  "other",
]);

const validateBusinessDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid business date"
    );
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid business date"
    );
  }

  const cairoParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const parts = Object.fromEntries(
    cairoParts.map(({ type, value }) => [type, value])
  );

  const today =
    `${parts.year}-${parts.month}-${parts.day}`;

  if (value > today) {
    throw new HttpsError(
      "invalid-argument",
      "Business date cannot be in the future"
    );
  }

  return value;
};

const normalizeWasteItems = (items) => {
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 100
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Waste items are invalid"
    );
  }

  return items.map((item) => {
    const productId =
      typeof item?.productId === "string"
        ? item.productId.trim()
        : "";

    const quantity = Number(item?.quantity);
    const wasteType = item?.wasteType;

    const note =
      typeof item?.note === "string"
        ? item.note.trim()
        : "";

    const id =
      typeof item?.id === "string" && item.id.trim()
        ? item.id.trim()
        : null;

    if (
      !productId ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !WASTE_TYPES.has(wasteType)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid waste item"
      );
    }

    if (id && id.length > 1500) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid waste item ID"
      );
    }

    if (
      wasteType === "other" &&
      !note
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Notes are required for other waste"
      );
    }

    if (note.length > 500) {
      throw new HttpsError(
        "invalid-argument",
        "Waste note is too long"
      );
    }

    return {
      id,
      productId,
      quantity,
      wasteType,
      note,
    };
  });
};



exports.createWaste = onCall(
  withLog(
    {
      action: "CREATE_WASTE",
      module: "Waste",
      severity: "warning",
    },
    async (request) => {
      const { uid, caller } = await requireRoles(request, ["owner", "branch_manager"]);
      const { branchId, items: rawItems, businessDate } = request.data || {};
      if (
        typeof branchId !== "string" ||
        !branchId.trim() ||
        branchId !== branchId.trim() ||
        branchId === "all" ||
        branchId === "__all_assigned__"
      ) {
        throw new HttpsError("invalid-argument", "A concrete branch is required");
      }
      assertBranchAccess(caller, branchId);

      validateBusinessDate(businessDate);

      if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 100) {
        throw new HttpsError("invalid-argument", "Waste items are invalid");
      }

      const items = rawItems.map((item) => {
        const productId = typeof item?.productId === "string" ? item.productId.trim() : "";
        const quantity = Number(item?.quantity);
        const wasteType = WASTE_TYPES.has(item?.wasteType) ? item.wasteType : null;
        const note = typeof item?.note === "string" ? item.note.trim() : "";

        if (!productId || !Number.isFinite(quantity) || quantity <= 0) {
          throw new HttpsError("invalid-argument", "Invalid waste item");
        }
        if (item?.wasteType && !wasteType) {
          throw new HttpsError("invalid-argument", "Invalid waste type");
        }
        if (wasteType === "other" && !note) {
          throw new HttpsError("invalid-argument", "Notes are required for other waste");
        }
        if (note.length > 500) {
          throw new HttpsError("invalid-argument", "Waste note is too long");
        }
        return { productId, quantity, wasteType, note };
      });

      const db = admin.firestore();
      const branchSnap = await db.collection("branches").doc(branchId).get();
      if (!branchSnap.exists) {
        throw new HttpsError("not-found", "Branch not found");
      }
      const branchData = branchSnap.data() || {};
      if (branchData.archived === true || branchData.isArchived === true || ["disabled", "inactive", "archived"].includes(String(branchData.status || "").toLowerCase())) {
        throw new HttpsError("failed-precondition", "Branch is unavailable");
      }
      const branchName = branchData.name || "";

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
      const productRefs = new Map(
        [...quantitiesByProduct.keys()].map((productId) => [
          productId,
          db.collection("products").doc(productId),
        ])
      );

      const wasteOperationId = db.collection("stock").doc().id;
      const inventoryChanges = await db.runTransaction(async (transaction) => {
        // Read every product and inventory record before starting writes.
        const snapshots = new Map();
        for (const productId of quantitiesByProduct.keys()) {
          const productSnap = await transaction.get(productRefs.get(productId));
          if (!productSnap.exists) {
            throw new HttpsError("invalid-argument", `Product not found: ${productId}`);
          }
          const inventorySnap = await transaction.get(inventoryRefs.get(productId));
          if (!inventorySnap.exists) {
            throw new HttpsError("failed-precondition", `Inventory record missing for product ${productId}`);
          }
          const current = Number(inventorySnap.data()?.quantity ?? 0);
          if (!Number.isFinite(current) || current < 0) {
            throw new HttpsError("failed-precondition", "Invalid inventory quantity");
          }
          const requested = quantitiesByProduct.get(productId);
          if (requested > current) {
            throw new HttpsError("failed-precondition", "Waste quantity exceeds available stock");
          }
          snapshots.set(productId, {
            ref: inventoryRefs.get(productId),
            before: current,
            after: current - requested,
          });
        }

        const now = FieldValue.serverTimestamp();
        for (const entry of snapshots.values()) {
          transaction.update(entry.ref, {
            quantity: entry.after,
            updatedAt: now,
          });
        }

        for (const item of items) {
          const stockRef = db.collection("stock").doc();
          transaction.set(stockRef, {
            productId: item.productId,
            quantity: item.quantity,
            branchId,
            type: "waste",
            direction: "OUT",
            movementType: "WASTE",
            movementSource: "WASTE",
            source: "WASTE",
            wasteOperationId,
            wasteType: item.wasteType,
            note: item.wasteType === "other" ? item.note : "",
            businessDate,
            createdAt: now,
            userId: uid,
          });
        }

        return [...snapshots.entries()].map(([productId, entry]) => ({
          productId,
          before: entry.before,
          after: entry.after,
        }));
      });

      return {
        success: true,
        branchId,
        branchName,
        targetId: wasteOperationId,
        targetName: `Waste operation ${wasteOperationId}`,
        before: inventoryChanges.map(({ productId, before }) => ({ productId, quantity: before })),
        after: inventoryChanges.map(({ productId, after }) => ({ productId, quantity: after })),
        logDetails: {
          operationId: wasteOperationId,
          branchId,
          branchName,
          itemCount: items.length,
          totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
          businessDate,
        },
        wasteOperationId,
      };
    }
  )
);

exports.updateWaste = onCall(
  withLog(
    {
      action: "UPDATE_WASTE",
      module: "Waste",
      severity: "warning",
    },
    async (request) => {
      // ------------------------------------------
      // Authentication
      // ------------------------------------------

      const { uid, caller } = await requireRoles(request, ["owner", "supervisor"]);

      // ------------------------------------------
      // Payload
      // ------------------------------------------

      const {
        wasteOperationId,
        legacyWasteId,
        items,
        businessDate,
      } = request.data || {};

      const hasOperationId =
        typeof wasteOperationId === "string" &&
        Boolean(wasteOperationId.trim());

      const hasLegacyId =
        typeof legacyWasteId === "string" &&
        Boolean(legacyWasteId.trim());

      if (hasOperationId === hasLegacyId) {
        throw new HttpsError(
          "invalid-argument",
          "Provide one valid waste operation ID"
        );
      }

      const operationId = (
        hasOperationId
          ? wasteOperationId
          : legacyWasteId
      ).trim();

      if (
        operationId.includes("/") ||
        operationId.length > 1500
      ) {
        throw new HttpsError(
          "invalid-argument",
          "Invalid operation ID"
        );
      }

      const validBusinessDate =
        validateBusinessDate(businessDate);

      const validItems =
        normalizeWasteItems(items);

      const isLegacy = hasLegacyId;

      // ------------------------------------------
      // Locate original operation
      // ------------------------------------------

      const db = admin.firestore();
      const stockCollection = db.collection("stock");

      const legacyRef = isLegacy
        ? stockCollection.doc(operationId)
        : null;

      const operationQuery = isLegacy
        ? null
        : stockCollection.where(
            "wasteOperationId",
            "==",
            operationId
          );

      const initialSnapshot = isLegacy
        ? await legacyRef.get()
        : await operationQuery.get();

      const initialRecords = isLegacy
        ? initialSnapshot.exists
          ? [initialSnapshot]
          : []
        : initialSnapshot.docs;

      if (!initialRecords.length) {
        throw new HttpsError(
          "not-found",
          "Waste operation not found"
        );
      }

      if (initialRecords.length > 100) {
        throw new HttpsError(
          "failed-precondition",
          "Waste operation contains too many records"
        );
      }

      const originalRecords = initialRecords.map((doc) => ({
        id: doc.id,
        ref: doc.ref,
        data: doc.data(),
      }));

      if (
        originalRecords.some(
          (record) => record.data.type !== "waste"
        )
      ) {
        throw new HttpsError(
          "failed-precondition",
          "Operation contains invalid stock records"
        );
      }

      const branchIds = [
        ...new Set(
          originalRecords.map(
            (record) => record.data.branchId
          )
        ),
      ];

      if (
        branchIds.length !== 1 ||
        typeof branchIds[0] !== "string" ||
        !branchIds[0].trim() ||
        branchIds[0] === "all" ||
        branchIds[0] === "__all_assigned__"
      ) {
        throw new HttpsError(
          "failed-precondition",
          "Waste operation has invalid branch data"
        );
      }

      const branchId = branchIds[0];

      // ------------------------------------------
      // Branch authorization
      // ------------------------------------------

      assertBranchAccess(caller, branchId);

      const branchSnap = await db
        .collection("branches")
        .doc(branchId)
        .get();

      if (!branchSnap.exists) {
        throw new HttpsError(
          "failed-precondition",
          "Waste branch does not exist"
        );
      }

      const branchName =
        branchSnap.data()?.name || "";

      // ------------------------------------------
      // Atomic update
      // ------------------------------------------

      const result = await db.runTransaction(
        async (transaction) => {
          // Read current waste records again inside transaction.
          const currentSnapshot = isLegacy
            ? await transaction.get(legacyRef)
            : await transaction.get(operationQuery);

          const currentDocs = isLegacy
            ? currentSnapshot.exists
              ? [currentSnapshot]
              : []
            : currentSnapshot.docs;

          if (!currentDocs.length) {
            throw new HttpsError(
              "not-found",
              "Waste operation no longer exists"
            );
          }

          if (currentDocs.length > 100) {
            throw new HttpsError(
              "failed-precondition",
              "Waste operation contains too many records"
            );
          }

          const currentRecords = currentDocs.map((doc) => ({
            id: doc.id,
            ref: doc.ref,
            data: doc.data(),
          }));

          if (
            currentRecords.some(
              (record) =>
                record.data.type !== "waste" ||
                record.data.branchId !== branchId
            )
          ) {
            throw new HttpsError(
              "failed-precondition",
              "Waste operation changed during editing"
            );
          }

          const currentById = new Map(
            currentRecords.map((record) => [
              record.id,
              record,
            ])
          );

          // Validate submitted record IDs.
          const submittedIds = new Set();

          validItems.forEach((item) => {
            if (!item.id) return;

            if (
              !currentById.has(item.id) ||
              submittedIds.has(item.id)
            ) {
              throw new HttpsError(
                "invalid-argument",
                "Invalid or duplicate waste item ID"
              );
            }

            submittedIds.add(item.id);
          });

          // ----------------------------------------
          // Calculate old and new quantities
          // ----------------------------------------

          const oldTotals = {};
          const newTotals = {};

          currentRecords.forEach((record) => {
            const productId = record.data.productId;
            const quantity = Number(record.data.quantity);

            if (
              typeof productId !== "string" ||
              !productId ||
              !Number.isFinite(quantity) ||
              quantity <= 0
            ) {
              throw new HttpsError(
                "failed-precondition",
                "Original waste data is invalid"
              );
            }

            oldTotals[productId] =
              (oldTotals[productId] || 0) + quantity;
          });

          validItems.forEach((item) => {
            newTotals[item.productId] =
              (newTotals[item.productId] || 0) +
              item.quantity;
          });

          const productIds = [
            ...new Set([
              ...Object.keys(oldTotals),
              ...Object.keys(newTotals),
            ]),
          ];

          const newProductIds = [
            ...new Set(validItems.map((item) => item.productId)),
          ];

          const inventoryRefs = new Map(
            productIds.map((productId) => [
              productId,
              db.collection("inventory").doc(
                `${branchId}_${productId}`
              ),
            ])
          );

          const productRefs = newProductIds.map(
            (productId) =>
              db.collection("products").doc(productId)
          );

          // All reads before writes.
          const inventorySnapshots = await Promise.all(
            [...inventoryRefs.values()].map((ref) =>
              transaction.get(ref)
            )
          );

          const productSnapshots = await Promise.all(
            productRefs.map((ref) =>
              transaction.get(ref)
            )
          );

          if (
            productSnapshots.some(
              (snapshot) => !snapshot.exists
            )
          ) {
            throw new HttpsError(
              "invalid-argument",
              "One or more products do not exist"
            );
          }

          const inventoryByProduct = new Map();

          [...inventoryRefs.keys()].forEach(
            (productId, index) => {
              inventoryByProduct.set(
                productId,
                inventorySnapshots[index]
              );
            }
          );

          // Calculate the corrected inventory balance.
          const correctedBalances = new Map();

          productIds.forEach((productId) => {
            const oldQuantity =
              oldTotals[productId] || 0;

            const newQuantity =
              newTotals[productId] || 0;

            const difference =
              oldQuantity - newQuantity;

            const inventorySnapshot =
              inventoryByProduct.get(productId);

            if (Math.abs(difference) < 0.000001) {
              return;
            }

            if (!inventorySnapshot?.exists) {
              throw new HttpsError(
                "failed-precondition",
                `Inventory record missing for product ${productId}`
              );
            }

            const currentQuantity = Number(
              inventorySnapshot.data()?.quantity
            );

            if (!Number.isFinite(currentQuantity)) {
              throw new HttpsError(
                "failed-precondition",
                "Invalid inventory quantity"
              );
            }

            const nextQuantity =
              currentQuantity + difference;

            if (nextQuantity < -0.000001) {
              throw new HttpsError(
                "failed-precondition",
                "New waste quantity exceeds available stock"
              );
            }

            correctedBalances.set(
              productId,
              Math.max(0, nextQuantity)
            );
          });

          // ----------------------------------------
          // Prepare updated stock movement records
          // ----------------------------------------

          const originalUserId =
            currentRecords[0].data.userId || uid;

          const operationCreatedAt =
            currentRecords[0].data.createdAt ||
            FieldValue.serverTimestamp();

          const afterRecords = [];
          const retainedIds = new Set();

          // ----------------------------------------
          // WRITE PHASE
          // ----------------------------------------

          correctedBalances.forEach(
            (quantity, productId) => {
              transaction.update(
                inventoryRefs.get(productId),
                {
                  quantity,
                  updatedAt:
                    FieldValue.serverTimestamp(),
                }
              );
            }
          );

          validItems.forEach((item) => {
            const existing = item.id
              ? currentById.get(item.id)
              : null;

            const recordRef = existing
              ? existing.ref
              : stockCollection.doc();

            const previousData =
              existing?.data || {};

            const nextRecord = {
              ...previousData,

              productId: item.productId,
              quantity: item.quantity,

              branchId,

              type: "waste",
              direction: "OUT",
              movementType: "WASTE",
              movementSource: "WASTE",
              source: "WASTE",

              wasteOperationId: operationId,
              wasteType: item.wasteType,
              note: item.note,

              businessDate: validBusinessDate,

              createdAt:
                previousData.createdAt ||
                operationCreatedAt,

              userId:
                previousData.userId ||
                originalUserId,

              updatedAt:
                FieldValue.serverTimestamp(),

              updatedBy: uid,

              updatedByName:
                caller.name ||
                caller.displayName ||
                "",
            };

            transaction.set(recordRef, nextRecord);

            retainedIds.add(recordRef.id);

            afterRecords.push({
              id: recordRef.id,
              productId: item.productId,
              quantity: item.quantity,
              wasteType: item.wasteType,
              note: item.note,
              branchId,
              businessDate: validBusinessDate,
            });
          });

          // Remove rows deleted from the edited operation.
          // The before/after state is preserved in Audit Logs.
          currentRecords.forEach((record) => {
            if (!retainedIds.has(record.id)) {
              transaction.delete(record.ref);
            }
          });

          return {
            before: currentRecords.map((record) => ({
              id: record.id,
              productId: record.data.productId,
              quantity: record.data.quantity,
              wasteType: record.data.wasteType || null,
              note: record.data.note || "",
              branchId: record.data.branchId,
              businessDate: record.data.businessDate || null,
            })),
            after: afterRecords,
            oldItemCount: currentRecords.length,
            newItemCount: afterRecords.length,
          };
        }
      );

      return {
        success: true,

        branchId,
        branchName,

        targetId: operationId,
        targetName: `Waste operation ${operationId}`,

        before: result.before,
        after: result.after,

        logDetails: {
          operationId,
          branchId,
          branchName,
          oldItemCount: result.oldItemCount,
          newItemCount: result.newItemCount,
          businessDate: validBusinessDate,
        },
      };
    }
  )
);