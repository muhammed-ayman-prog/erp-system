import { formatInteger } from "../../../utils/numberFormat";
export default function ProductsHeader({
  mainTab,
  subTab,
  visibleProducts,
  theme,
  t,
  tt,
  lang = "en",
  search = "",
  customCategories = [],
}) {
  const customKey = String(mainTab || "").startsWith("custom:")
    ? String(mainTab).slice("custom:".length)
    : "";
  const customCategory = customCategories.find(
    (category) => category.key === customKey
  );

  let title = "";
  if (search.trim()) {
    title = tt("نتائج البحث الشامل", "Global search results");
  } else if (customCategory) {
    title = customCategory.name;
  } else if (mainTab === "french") {
    title = t("products.french");
  } else if (mainTab === "oriental") {
    title = `${t("products.oriental")} ${subTab?.toUpperCase() || ""}`;
  } else if (mainTab === "body") {
    title = `${t("products.body")} ${subTab || ""}`;
  } else if (mainTab === "original") {
    title = t("products.original");
  }

  const availableCount = visibleProducts.filter(
    (product) => Number(product.quantity || 0) > 0
  ).length;

  return (
    <div className="products-header">
      <div className="products-header__title">{title}</div>
      <div className="products-header__meta" style={{ color: theme.colors.textSecondary }}>
        {formatInteger(availableCount, lang)} {t("inventory.productsAvailable")}
      </div>
    </div>
  );
}
