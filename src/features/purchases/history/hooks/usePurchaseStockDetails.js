import { useEffect, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../../../../firebase";

export default function usePurchaseStockDetails(purchaseId, branchId) {
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(Boolean(purchaseId));
  const [error, setError] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    if (!purchaseId) {
      setMovements([]);
      setLoading(false);
      setError(null);
      setUnavailable(true);
      return undefined;
    }

    if (typeof branchId !== "string" || !branchId.trim() || branchId === "all") {
      setMovements([]);
      setLoading(false);
      setError(null);
      setUnavailable(true);
      return undefined;
    }

    setLoading(true);
    setError(null);
    setUnavailable(false);
    const stock = collection(db, "stock");
    Promise.all([
      getDocs(query(
        stock,
        where("referenceId", "==", purchaseId),
        where("branchId", "==", branchId),
        limit(100)
      )),
      getDocs(query(
        stock,
        where("purchaseId", "==", purchaseId),
        where("branchId", "==", branchId),
        limit(100)
      )),
    ])
      .then((snapshots) => {
        if (!active) return;
        const byId = new Map();
        snapshots.forEach((snapshot) => snapshot.docs.forEach((movementDoc) => {
          const movement = { id: movementDoc.id, ...movementDoc.data() };
          if (
            movement.type === "purchase" ||
            movement.type === "undo_purchase" ||
            (movement.type === "purchase_undo" && movement.movementSource === "PURCHASE")
          ) byId.set(movement.id, movement);
        }));
        setMovements([...byId.values()].sort((a, b) => {
          const aTime = a.createdAt?.seconds || 0;
          const bTime = b.createdAt?.seconds || 0;
          return bTime - aTime;
        }));
      })
      .catch((loadError) => {
        if (active) setError(loadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [purchaseId, branchId]);

  return { movements, loading, error, unavailable };
}
