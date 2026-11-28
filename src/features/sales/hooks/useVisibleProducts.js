import { useMemo } from "react";

export function useVisibleProducts({
  productsWithStock,
  mainTab,
  subTab,
  search,
}) {
  const normalizedSearch = (search || "").trim().toLocaleLowerCase();

  return useMemo(() => {
    if (!Array.isArray(productsWithStock)) return [];

    return productsWithStock
      .filter((product) => {
        const name = String(product.name || "").toLocaleLowerCase();
        const category = String(product.category || "").toLocaleLowerCase();
        const categoryName = String(
          product.customCategoryName || product.categoryName || ""
        ).toLocaleLowerCase();

        // Search is intentionally global across all sales categories.
        if (normalizedSearch) {
          return [name, category, categoryName].some((value) =>
            value.includes(normalizedSearch)
          );
        }

        const tab = String(mainTab || "").toLocaleLowerCase();

        // Custom ready-product categories are stored on product documents,
        // so no category collection or migration is required.
        if (tab.startsWith("custom:")) {
          const categoryKey = tab.slice("custom:".length);
          return (
            String(product.type || "").toLocaleLowerCase() === "product" &&
            String(product.customCategoryKey || "") === categoryKey
          );
        }

        if (tab === "french") {
          return category.includes("french");
        }

        if (tab === "oriental") {
          if (subTab) {
            const parts = category.split("-");
            return (
              parts[0] === "oriental" &&
              parts[1] === String(subTab).toLocaleLowerCase()
            );
          }
          return category.includes("oriental");
        }

        if (tab === "body") {
          if (subTab) return category.includes(String(subTab).toLocaleLowerCase());
          return category.includes("body");
        }

        if (tab === "original") {
          return category.includes("original") || product.type === "original";
        }

        return false;
      })
      .sort((a, b) => {
        const qtyA = Number(a.quantity || 0);
        const qtyB = Number(b.quantity || 0);

        if (qtyA > 5 && qtyB <= 5) return -1;
        if (qtyA <= 5 && qtyB > 5) return 1;
        if (qtyA > 0 && qtyA <= 5 && qtyB === 0) return -1;
        if (qtyA === 0 && qtyB > 0 && qtyB <= 5) return 1;

        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [productsWithStock, mainTab, subTab, normalizedSearch]);
}
