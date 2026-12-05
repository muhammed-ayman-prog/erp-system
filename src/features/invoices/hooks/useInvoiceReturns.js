import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../../../firebaseDb";

const EMPTY_RETURN_ITEMS = Object.freeze([]);
const EMPTY_EXCHANGES = Object.freeze([]);
const EMPTY_LINKED_INVOICES = Object.freeze({});

export default function useInvoiceReturns(selectedInvoice) {
  const rootInvoiceId = selectedInvoice?.exchangeRootInvoiceId || selectedInvoice?.id || "";
  const invoiceKey = selectedInvoice
    ? `${selectedInvoice.id || ""}::${selectedInvoice.branchId || ""}::${selectedInvoice.employeeId || ""}::${rootInvoiceId}`
    : "";
  const [returnsState, setReturnsState] = useState({
    key: "",
    items: [],
    exchangeHistory: [],
    linkedInvoices: {},
  });

  const stateIsCurrent = Boolean(invoiceKey && returnsState.key === invoiceKey);
  const previousReturns = stateIsCurrent ? returnsState.items : EMPTY_RETURN_ITEMS;
  const exchangeHistory = stateIsCurrent ? returnsState.exchangeHistory : EMPTY_EXCHANGES;
  const linkedInvoices = stateIsCurrent ? returnsState.linkedInvoices : EMPTY_LINKED_INVOICES;

  const setPreviousReturns = useCallback((updater) => {
    if (!invoiceKey) return;
    setReturnsState((current) => {
      const currentItems = current.key === invoiceKey ? current.items : [];
      const nextItems = typeof updater === "function" ? updater(currentItems) : updater;
      return {
        key: invoiceKey,
        items: nextItems,
        exchangeHistory: current.key === invoiceKey ? current.exchangeHistory : [],
        linkedInvoices: current.key === invoiceKey ? current.linkedInvoices : {},
      };
    });
  }, [invoiceKey]);

  useEffect(() => {
    if (!selectedInvoice || !invoiceKey || !selectedInvoice.branchId) return undefined;

    let active = true;
    const loadReturnsAndExchanges = async () => {
      const returnFilters = [
        where("invoiceDocId", "==", selectedInvoice.id),
        where("branchId", "==", selectedInvoice.branchId),
      ];
      if (selectedInvoice.employeeId) {
        returnFilters.push(where("employeeId", "==", selectedInvoice.employeeId));
      }

      const exchangeFilters = [
        where("rootInvoiceId", "==", rootInvoiceId),
        where("branchId", "==", selectedInvoice.branchId),
      ];
      if (selectedInvoice.employeeId) {
        exchangeFilters.push(where("employeeId", "==", selectedInvoice.employeeId));
      }

      const [returnsResult, exchangesResult] = await Promise.allSettled([
        getDocs(query(collection(db, "returns"), ...returnFilters)),
        getDocs(query(collection(db, "exchanges"), ...exchangeFilters)),
      ]);

      if (!active) return;

      const items = returnsResult.status === "fulfilled"
        ? returnsResult.value.docs.map((document) => ({ id: document.id, ...document.data() }))
        : [];
      const history = exchangesResult.status === "fulfilled"
        ? exchangesResult.value.docs
            .map((document) => ({ id: document.id, ...document.data() }))
            .sort((a, b) => Number(a.sequenceNumber || 0) - Number(b.sequenceNumber || 0))
        : [];

      if (returnsResult.status === "rejected") {
        console.error("Failed to load invoice returns", returnsResult.reason);
      }
      if (exchangesResult.status === "rejected") {
        console.error("Failed to load invoice exchange history", exchangesResult.reason);
      }

      // Load linked replacement invoices so the detail card can show the
      // current value of the complete exchange chain without changing the
      // historical total stored on the original invoice.
      const replacementIds = [...new Set(history
        .map((exchange) => String(exchange?.replacementInvoiceId || "").trim())
        .filter(Boolean))];
      const linkedResults = await Promise.all(replacementIds.map(async (replacementId) => {
        try {
          const snapshot = await getDoc(doc(db, "sales", replacementId));
          return [replacementId, snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null];
        } catch (error) {
          console.warn(`Failed to load replacement invoice ${replacementId}:`, error);
          return [replacementId, null];
        }
      }));

      if (!active) return;
      const linked = Object.fromEntries(linkedResults.filter(([, invoice]) => invoice));
      setReturnsState({ key: invoiceKey, items, exchangeHistory: history, linkedInvoices: linked });
    };

    loadReturnsAndExchanges().catch((error) => {
      console.error("Failed to load invoice activity", error);
      if (active) setReturnsState({ key: invoiceKey, items: [], exchangeHistory: [], linkedInvoices: {} });
    });

    return () => { active = false; };
  }, [selectedInvoice, invoiceKey, rootInvoiceId]);

  const groupedReturns = useMemo(() => {
    const groups = {};

    previousReturns.forEach((item) => {
      // Exchange returns are displayed in their dedicated exchange history card.
      if (item?.isExchange || item?.type === "exchange" || item?.exchangeId) return;
      const id = item.returnId || item.id;
      if (!groups[id]) {
        groups[id] = {
          returnId: id,
          performedByName: item.performedByName,
          refundDate: item.refundDate,
          status: item.status || "returned",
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
    exchangeHistory,
    linkedInvoices,
  };
}
