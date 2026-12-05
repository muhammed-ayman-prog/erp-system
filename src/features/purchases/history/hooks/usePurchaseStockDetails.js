import { useEffect, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../../../../firebaseDb";

export default function usePurchaseStockDetails(purchaseId, branchId, reloadKey = 0) {
  const [result, setResult] = useState({ key: "", movements: [], error: null, loading: false, unavailable: true });
  const key = `${purchaseId || ""}::${branchId || ""}::${reloadKey}`;
  const validRequest = Boolean(
    purchaseId && typeof branchId === "string" && branchId.trim() && branchId !== "all"
  );
  const current = result.key === key
    ? result
    : { key, movements: [], error: null, loading: validRequest, unavailable: !validRequest };

  useEffect(() => {
    if (!validRequest) return undefined;
    let active = true;
    const stock = collection(db, "stock");
    Promise.all([
      getDocs(query(stock, where("referenceId", "==", purchaseId), where("branchId", "==", branchId), limit(500))),
      getDocs(query(stock, where("purchaseId", "==", purchaseId), where("branchId", "==", branchId), limit(500))),
    ])
      .then((snapshots) => {
        if (!active) return;
        const byId = new Map();
        snapshots.forEach((snapshot) => snapshot.docs.forEach((movementDoc) => {
          const movement = { id: movementDoc.id, ...movementDoc.data() };
          if (movement.type === "purchase" || movement.type === "undo_purchase" ||
            movement.type === "purchase_edit_increase" || movement.type === "purchase_edit_decrease" ||
            (movement.type === "purchase_undo" && movement.movementSource === "PURCHASE")) {
            byId.set(movement.id, movement);
          }
        }));
        setResult({
          key,
          movements: [...byId.values()].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
          error: null,
          loading: false,
          unavailable: false,
        });
      })
      .catch((error) => {
        if (active) setResult({ key, movements: [], error, loading: false, unavailable: false });
      });
    return () => { active = false; };
  }, [key, validRequest, purchaseId, branchId, reloadKey]);

  return { movements: current.movements, loading: current.loading, error: current.error, unavailable: current.unavailable };
}
