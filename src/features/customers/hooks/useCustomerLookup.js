import { useCallback, useEffect, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";
import { normalizeEgyptianPhone, isValidEgyptianMobilePhone } from "../../../utils/phone";
import { resolveCustomerTier } from "../utils/customerTier";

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

    const normalized = normalizeEgyptianPhone(nextValue);
    if (!normalized) setCustomerName("");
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
  const normalizedPhone = normalizeEgyptianPhone(debouncedPhone);
  const canLookupCustomer = isValidEgyptianMobilePhone(normalizedPhone)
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
        const response = await lookupCustomer({ phone: debouncedPhone, branchId });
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
 }, [canLookupCustomer, lookupKey, normalizedPhone, branchId, debouncedPhone]);

  const getCustomerTier = (customer) => {
    const { label, background, color, border } = resolveCustomerTier(customer);
    return { label, background, color, border };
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