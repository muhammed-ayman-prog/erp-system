import { useContext } from "react";
import { PurchaseContext } from "./purchaseContext";

export function usePurchaseContext() {
  const context = useContext(PurchaseContext);
  if (!context) {
    throw new Error("usePurchaseContext must be used inside PurchaseProvider");
  }
  return context;
}
