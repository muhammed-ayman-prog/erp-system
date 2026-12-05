import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";

import { db } from "../../../../firebaseDb";

function timestampValue(value) {
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function usePurchaseAuditHistory(purchaseId, reloadKey = 0) {
  const [state, setState] = useState({
    key: "",
    entries: [],
    loading: false,
    error: null,
  });
  const key = `${purchaseId || ""}::${reloadKey}`;
  const current = state.key === key
    ? state
    : { key, entries: [], loading: Boolean(purchaseId), error: null };

  useEffect(() => {
    if (!purchaseId) return undefined;

    let active = true;

    getDocs(query(
      collection(db, "logs"),
      where("targetId", "==", purchaseId)
    ))
      .then((snapshot) => {
        if (!active) return;
        const entries = snapshot.docs
          .map((document) => ({ id: document.id, ...document.data() }))
          .filter((entry) => entry.action === "UPDATE_PURCHASE_ITEM")
          .sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt));
        setState({ key, entries, loading: false, error: null });
      })
      .catch((error) => {
        if (!active) return;
        console.error("Failed to load purchase audit history", error);
        setState({ key, entries: [], loading: false, error });
      });

    return () => { active = false; };
  }, [key, purchaseId]);

  return {
    entries: current.entries,
    loading: current.loading,
    error: current.error,
  };
}
