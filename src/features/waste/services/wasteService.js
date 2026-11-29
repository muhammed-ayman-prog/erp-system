import {
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { db } from "../../../firebaseDb";
import { functions } from "../../../firebaseFunctions";
import { httpsCallable } from "firebase/functions";
import {
  isValidBusinessDate,
} from "../../expenses/utils/businessDate";
// ==================================================
// Products
// ==================================================

export const getWasteProducts = async () => {
  const snapshot = await getDocs(
    collection(db, "products")
  );

  return snapshot.docs.map((productDoc) => ({
    id: productDoc.id,
    ...productDoc.data(),
  }));
};

// ==================================================
// Realtime Stock
// ==================================================

export const subscribeToWasteStock = ({
  branchId,
  isOwner,
  onData,
  onError,
}) => {
  if (!branchId) {
    return () => {};
  }

  const stockQuery =
    isOwner && branchId === "all"
      ? query(
          collection(db, "inventory")
        )
      : query(
          collection(db, "inventory"),
          where(
            "branchId",
            "==",
            branchId
          )
        );

  return onSnapshot(
    stockQuery,
    (snapshot) => {
      const stockMap = {};

      snapshot.docs.forEach(
        (stockDoc) => {
          const data =
            stockDoc.data();

          const quantity =
            Number(
              data.quantity
            ) || 0;

          if (
            data.type === "sale" ||
            data.type === "waste"
          ) {
            stockMap[
              data.productId
            ] =
              (
                stockMap[
                  data.productId
                ] || 0
              ) - quantity;
          } else {
            stockMap[
              data.productId
            ] =
              (
                stockMap[
                  data.productId
                ] || 0
              ) + quantity;
          }
        }
      );

      onData(stockMap);
    },
    onError
  );
};

// ==================================================
// Waste History
// ==================================================

export const subscribeToWasteHistory = ({
  branchId,
  isOwner,
  branchIds = [],
  onData,
  onError,
}) => {
  if (!branchId) {
    onData([]);
    return () => {};
  }

  const stockCollection = collection(db, "stock");
  let wasteQueries = [];

  // Owner: كل الفروع
  if (isOwner && branchId === "all") {
    wasteQueries = [query(stockCollection)];
  }
  // Supervisor: كل الفروع المخصصة له
  else if (branchId === "__all_assigned__") {
    const uniqueBranchIds = [
      ...new Set(branchIds.filter(Boolean)),
    ];

    if (!uniqueBranchIds.length) {
      onData([]);
      return () => {};
    }

    // Firestore "in" supports up to 30 values per query.
    for (let i = 0; i < uniqueBranchIds.length; i += 30) {
      const chunk = uniqueBranchIds.slice(i, i + 30);

      wasteQueries.push(
        query(
          stockCollection,
          where("branchId", "in", chunk)
        )
      );
    }
  }
  // فرع واحد
  else {
    wasteQueries = [
      query(
        stockCollection,
        where("branchId", "==", branchId)
      ),
    ];
  }

  const snapshots = new Map();
  const unsubscribers = [];

  const emitWasteHistory = () => {
    // ننتظر وصول أول Snapshot من كل Query
    if (snapshots.size !== wasteQueries.length) return;

    const records = new Map();

    snapshots.forEach((snapshot) => {
      snapshot.docs.forEach((wasteDoc) => {
        const item = {
          id: wasteDoc.id,
          ...wasteDoc.data(),
        };

        if (item.type === "waste") {
          records.set(item.id, item);
        }
      });
    });

    const data = Array.from(records.values()).sort(
      (a, b) =>
        (b.createdAt?.seconds || 0) -
        (a.createdAt?.seconds || 0)
    );

    onData(data);
  };

  wasteQueries.forEach((wasteQuery, index) => {
    const unsubscribe = onSnapshot(
      wasteQuery,
      (snapshot) => {
        snapshots.set(index, snapshot);
        emitWasteHistory();
      },
      onError
    );

    unsubscribers.push(unsubscribe);
  });

  return () => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
};

// ==================================================
// Create Waste Transaction
// ==================================================

export const createWasteTransaction = async ({
  branchId,
  userId,
  items,
  businessDate,
}) => {
  // Keep the existing service contract for the page, but identity and
  // authorization are now derived from Firebase Auth inside the callable.
  if (!branchId || !userId) {
    throw new Error("WASTE_INVALID_DATA");
  }

  if (!Array.isArray(items) || !items.length) {
    throw new Error("WASTE_NO_ITEMS");
  }

  if (!isValidBusinessDate(businessDate)) {
    throw new Error("WASTE_INVALID_DATA");
  }

  const validItems = items
    .filter((item) => item?.productId && Number(item.quantity) > 0)
    .map((item) => ({
      productId: String(item.productId),
      quantity: Number(item.quantity),
      wasteType: item.wasteType || null,
      note: item.wasteType === "other" ? String(item.note || "").trim() : "",
    }));

  if (!validItems.length) {
    throw new Error("WASTE_NO_ITEMS");
  }

  const createWaste = httpsCallable(functions, "createWaste");
  const result = await createWaste({
    branchId,
    items: validItems,
    businessDate,
  });

  return result.data;
};
export const updateWasteTransaction = async (payload) => {
  const updateWaste = httpsCallable(
    functions,
    "updateWaste"
  );

  const result = await updateWaste(payload);

  return result.data;
};