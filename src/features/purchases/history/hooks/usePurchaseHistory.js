import { useEffect, useMemo, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../../firebaseDb";
import usePurchaseBranch from "../../hooks/usePurchaseBranch";
import usePurchaseCatalog from "./usePurchaseCatalog";
import { useAuth } from "../../../../store/useAuth";
import { subscribeBranchScopedCollection } from "../../../../constants/branches";
import { getRecordBusinessDate } from "../../../../utils/businessDay";

const EMPTY_PURCHASES = Object.freeze([]);

export default function usePurchaseHistory() {
  const { branchId, isOwner } = usePurchaseBranch();
  const { user } = useAuth();
  const { productsMap } = usePurchaseCatalog();
  const scopeKey = `${user?.uid || ""}::${user?.role || ""}::${branchId || ""}::${isOwner ? "owner" : "branch"}`;
  const hasValidScope = Boolean(user && branchId && (isOwner || branchId !== "all"));
  const [historyState, setHistoryState] = useState({
    scopeKey: "",
    purchases: [],
    loading: true,
    error: null,
  });
  const currentState = historyState.scopeKey === scopeKey ? historyState : null;
  const purchases = hasValidScope && currentState ? currentState.purchases : EMPTY_PURCHASES;
  const loading = hasValidScope ? !currentState || currentState.loading : false;
  const error = currentState?.error || null;

  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (!hasValidScope) return undefined;

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "purchases"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (rows) => {
        setHistoryState({ scopeKey, purchases: rows, loading: false, error: null });
      },
      onError: (loadError) => {
        console.error("Failed to load purchase history", loadError);
        setHistoryState({ scopeKey, purchases: [], loading: false, error: loadError });
      },
    });
  }, [branchId, hasValidScope, scopeKey, user]);

  const filteredPurchases = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return purchases.filter((purchase) => {
      const matchesSearch = !searchText || [
        purchase.id,
        purchase.referenceId,
        purchase.branchName,
        purchase.branchId,
        purchase.userName,
        purchase.userId,
        ...(purchase.items || []).flatMap((item) => [
          item.productId,
          item.name,
          productsMap[item.productId]?.name,
        ]),
      ].some((value) => String(value || "").toLowerCase().includes(searchText));

      const purchaseBusinessDate = getRecordBusinessDate(purchase, ["createdAt"]);
      const matchesDate = Boolean(
        purchaseBusinessDate &&
        (!fromDate || purchaseBusinessDate >= fromDate) &&
        (!toDate || purchaseBusinessDate <= toDate)
      );

      return matchesSearch && matchesDate;
    });
  }, [purchases, productsMap, search, fromDate, toDate]);

  return {
    loading,
    error,
    purchases: filteredPurchases,
    productsMap,
    search,
    setSearch,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    openId,
    setOpenId,
  };
}
