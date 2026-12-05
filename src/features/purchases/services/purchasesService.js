import { httpsCallable } from "firebase/functions";
import { functions } from "../../../firebaseFunctions";

export const createPurchaseService = async (payload) => {
  const fn = httpsCallable(functions, "createPurchase");
  const result = await fn(payload);
  return result.data;
};

export const updatePurchaseService = async (payload) => {
  const fn = httpsCallable(functions, "updatePurchase");
  const result = await fn(payload);
  return result.data;
};
