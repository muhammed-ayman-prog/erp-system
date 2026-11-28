import { useContext } from "react";
import { SalesContext } from "./salesContexts";

export function useSalesContext() {
  const context = useContext(SalesContext);
  if (!context) throw new Error("useSalesContext must be used inside SalesProvider");
  return context;
}
