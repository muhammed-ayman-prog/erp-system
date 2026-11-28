import { SalesContext } from "./salesContexts";

export function SalesProvider({ children, value }) {
  return <SalesContext.Provider value={value}>{children}</SalesContext.Provider>;
}
