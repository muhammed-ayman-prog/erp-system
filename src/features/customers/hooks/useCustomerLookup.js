import { useCallback, useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

export function useCustomerLookup(branchId) {

  const [customerName, setCustomerName] =
    useState("");

  const [customerPhone, setCustomerPhoneState] =
    useState("");

  const setCustomerPhone = useCallback((nextPhone) => {
    const nextValue = typeof nextPhone === "function"
      ? nextPhone(customerPhone)
      : nextPhone;
    setCustomerPhoneState(nextValue);

    const normalized = String(nextValue || "")
      .replace(/\s/g, "")
      .replace(/^\+2/, "")
      .trim();
    if (normalized.length < 10) setCustomerName("");
  }, [customerPhone]);

  const [customerDataState, setCustomerDataState] = useState({
    lookupKey: "",
    customer: null,
  });

  const [debouncedPhone, setDebouncedPhone] =
    useState("");

  // debounce
  useEffect(() => {

    const timeout = setTimeout(() => {

      setDebouncedPhone(customerPhone);

    }, 400);

    return () => clearTimeout(timeout);

  }, [customerPhone]);

  // Fetch only the minimum customer information needed by POS.
  // The request is debounced and cancelled logically to prevent stale results
  // from overwriting a newer phone/branch selection.
  const normalizedPhone = String(debouncedPhone || "")
    .replace(/\s/g, "")
    .replace(/^\+2/, "")
    .trim();
  const canLookupCustomer = normalizedPhone.length >= 10
    && Boolean(branchId)
    && !["all", "__all_assigned__"].includes(branchId);
  const lookupKey = `${branchId || ""}::${normalizedPhone}`;
  const customerData = canLookupCustomer && customerDataState.lookupKey === lookupKey
    ? customerDataState.customer
    : null;

  const requestSequence = useRef(0);
  useEffect(() => {
    const sequence = ++requestSequence.current;
    let active = true;

    if (!canLookupCustomer) {
      return () => { active = false; };
    }

    const fetchCustomer = async () => {
      try {
        const lookupCustomer = httpsCallable(functions, "lookupCustomerForSale");
        const response = await lookupCustomer({ phone: normalizedPhone, branchId });
        if (!active || sequence !== requestSequence.current) return;

        const customer = response.data?.customer || null;
        setCustomerDataState({ lookupKey, customer });
        setCustomerName(customer?.name || "");
      } catch (err) {
        if (!active || sequence !== requestSequence.current) return;
        console.warn("Customer lookup unavailable:", err);
        setCustomerDataState({ lookupKey, customer: null });
      }
    };

    fetchCustomer();
    return () => { active = false; };
  }, [canLookupCustomer, lookupKey, normalizedPhone, branchId]);

  const getCustomerTier = (
    customer
  ) => {

    const spent =
      customer?.totalSpent || 0;

    const orders =
      customer?.ordersCount || 0;

    if (
      spent >= 50000 &&
      orders >= 25
    ) {

      return {
        label: "Elite ",
        background: "var(--aps-surface-soft)"
      };
    }

    if (
      spent >= 15000 &&
      orders >= 10
    ) {

      return {
        label: "VIP ",
        background: "var(--aps-brand-100)"
      };
    }

    if (
      orders >= 5 ||
      spent >= 6000
    ) {

      return {
        label: "Loyal ",
        background: "var(--aps-surface-soft)"
      };
    }

    return {
      label: "New",
      background: "var(--aps-surface-soft)"
    };
  };

  return {
    customerName,
    setCustomerName,

    customerPhone,
    setCustomerPhone,

    customerData,

    getCustomerTier
  };
}