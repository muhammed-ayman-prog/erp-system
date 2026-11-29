import { useEffect, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

export default function useReturns({ branchId, allBranches = false, user } = {}) {
  const scopeKey = `${user?.uid || ""}::${user?.role || ""}::${branchId || ""}::${allBranches ? "all" : "scoped"}`;
  const hasValidScope = Boolean(user && branchId);
  const [returnsState, setReturnsState] = useState({
    scopeKey: "",
    returns: [],
    loading: true,
    error: null,
  });
  const currentState = returnsState.scopeKey === scopeKey ? returnsState : null;
  const returns = hasValidScope && currentState ? currentState.returns : [];
  const loadingReturns = hasValidScope ? !currentState || currentState.loading : false;
  const returnsError = currentState?.error || null;

  useEffect(() => {
    if (!hasValidScope) return undefined;

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "returns"),
      user,
      selectedBranch: branchId,
      onData: (rows) => {
        setReturnsState({ scopeKey, returns: rows, loading: false, error: null });
      },
      onError: (error) => {
        console.error("Error loading returns:", error);
        setReturnsState({ scopeKey, returns: [], loading: false, error });
      },
    });
  }, [branchId, allBranches, hasValidScope, scopeKey, user]);

  return { returns, loadingReturns, returnsError };
}
