import { useEffect, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

export default function useExchanges({ branchId, allBranches = false, user } = {}) {
  const scopeKey = `${user?.uid || ""}::${user?.role || ""}::${branchId || ""}::${allBranches ? "all" : "scoped"}`;
  const hasValidScope = Boolean(user && branchId);
  const [exchangeState, setExchangeState] = useState({
    scopeKey: "",
    exchanges: [],
    loading: true,
    error: null,
  });

  const currentState = exchangeState.scopeKey === scopeKey ? exchangeState : null;
  const exchanges = hasValidScope && currentState ? currentState.exchanges : [];
  const loadingExchanges = hasValidScope ? !currentState || currentState.loading : false;
  const exchangesError = currentState?.error || null;

  useEffect(() => {
    if (!hasValidScope) return undefined;

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "exchanges"),
      user,
      selectedBranch: branchId,
      onData: (rows) => {
        setExchangeState({ scopeKey, exchanges: rows, loading: false, error: null });
      },
      onError: (error) => {
        console.error("Error loading exchange records:", error);
        setExchangeState({ scopeKey, exchanges: [], loading: false, error });
      },
    });
  }, [branchId, allBranches, hasValidScope, scopeKey, user]);

  return { exchanges, loadingExchanges, exchangesError };
}
