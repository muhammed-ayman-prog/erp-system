import { useCallback, useEffect, useState } from "react";
import { collection } from "firebase/firestore";

import { db } from "../../../firebaseDb";
import { subscribeBranchScopedCollection } from "../../../constants/branches";

export default function useInvoices({ branchId, allBranches = false, user }) {
  const scopeKey = `${user?.uid || ""}::${user?.role || ""}::${branchId || ""}::${allBranches ? "all" : "scoped"}`;
  const hasValidScope = Boolean(user && branchId);
  const [invoiceState, setInvoiceState] = useState({
    scopeKey: "",
    invoices: [],
    loading: true,
    error: null,
  });
  const currentState = invoiceState.scopeKey === scopeKey ? invoiceState : null;
  const invoices = hasValidScope && currentState ? currentState.invoices : [];
  const loading = hasValidScope ? !currentState || currentState.loading : false;
  const error = currentState?.error || null;

  const setInvoices = useCallback((updater) => {
    setInvoiceState((current) => {
      const currentInvoices = current.scopeKey === scopeKey ? current.invoices : [];
      const nextInvoices = typeof updater === "function" ? updater(currentInvoices) : updater;
      return {
        scopeKey,
        invoices: nextInvoices,
        loading: current.scopeKey === scopeKey ? current.loading : false,
        error: current.scopeKey === scopeKey ? current.error : null,
      };
    });
  }, [scopeKey]);

  useEffect(() => {
    if (!hasValidScope) return undefined;

    return subscribeBranchScopedCollection({
      collectionRef: collection(db, "sales"),
      user,
      selectedBranch: branchId,
      orderByField: "createdAt",
      onData: (data) => {
        setInvoiceState({ scopeKey, invoices: data, loading: false, error: null });
      },
      onError: (loadError) => {
        setInvoiceState({ scopeKey, invoices: [], loading: false, error: loadError });
      },
    });
  }, [branchId, allBranches, hasValidScope, scopeKey, user]);

  return { invoices, loading, error, setInvoices };
}
