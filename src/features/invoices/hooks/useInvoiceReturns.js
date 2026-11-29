import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../../../firebaseDb";

const EMPTY_RETURN_ITEMS = Object.freeze([]);

export default function useInvoiceReturns(selectedInvoice) {
  const invoiceKey = selectedInvoice
    ? `${selectedInvoice.id || ""}::${selectedInvoice.branchId || ""}::${selectedInvoice.employeeId || ""}`
    : "";
  const [returnsState, setReturnsState] = useState({ key: "", items: [] });
  const previousReturns = returnsState.key === invoiceKey && invoiceKey
    ? returnsState.items
    : EMPTY_RETURN_ITEMS;

  const setPreviousReturns = useCallback((updater) => {
    if (!invoiceKey) return;
    setReturnsState((current) => {
      const currentItems = current.key === invoiceKey ? current.items : [];
      const nextItems = typeof updater === "function" ? updater(currentItems) : updater;
      return { key: invoiceKey, items: nextItems };
    });
  }, [invoiceKey]);

  useEffect(() => {
    if (!selectedInvoice || !invoiceKey) return undefined;

    let active = true;
    const loadReturns = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, "returns"),
            where("invoiceDocId", "==", selectedInvoice.id),
            where("branchId", "==", selectedInvoice.branchId),
            ...(selectedInvoice.employeeId
              ? [where("employeeId", "==", selectedInvoice.employeeId)]
              : [])
          )
        );

        if (active) {
          setReturnsState({
            key: invoiceKey,
            items: snap.docs.map((document) => document.data()),
          });
        }
      } catch (error) {
        console.error("Failed to load invoice returns", error);
        if (active) setReturnsState({ key: invoiceKey, items: [] });
      }
    };

    loadReturns();
    return () => { active = false; };
  }, [selectedInvoice, invoiceKey]);

  const groupedReturns = useMemo(() => {
    const groups = {};

    previousReturns.forEach((item) => {
      const id = item.returnId || item.id;
      if (!groups[id]) {
        groups[id] = {
          returnId: id,
          performedByName: item.performedByName,
          refundDate: item.refundDate,
          items: [],
        };
      }
      groups[id].items.push(item);
    });

    return Object.values(groups);
  }, [previousReturns]);

  return {
    previousReturns,
    setPreviousReturns,
    groupedReturns,
    liveReturns: previousReturns,
  };
}
