import { useEffect } from "react";

export function useReturnedCart() {
  useEffect(() => {
    // useSales merges the hand-off data in its lazy cart initializer.
    // This effect only clears the consumed external marker.
    localStorage.removeItem("returnedCart");
  }, []);
}
