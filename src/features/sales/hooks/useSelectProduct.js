import { useCallback } from "react";

export function useSelectProduct({
  mainTab,
  addToCart,
  t,
  setToastText,
  setShowToast,
  setSelectedProduct,
  setPopupStep,
  setShowPopup,
  isSelectingSecondOil,
  setIsSelectingSecondOil,
  setSecondOil,
  setSecondOilQty,
}) {
  const handleSelectProduct = useCallback((product) => {
    const category = String(product.category || "").toLocaleLowerCase();
    const subCategory = String(product.subCategory || "").toLocaleLowerCase();
    const productType = String(product.type || "").toLocaleLowerCase();

    // SECOND OIL SELECTION remains restricted to actual oil products.
    if (isSelectingSecondOil) {
      const isOil =
        category.includes("french") ||
        category.includes("oriental") ||
        category.includes("musk") ||
        subCategory === "musk" ||
        productType === "oil";

      if (!isOil) return;

      if (Number(product.quantity || 0) <= 0) {
        setToastText("الزيت غير متوفر في المخزون");
        setShowToast(true);
        return;
      }

      setSecondOil(product);
      setSecondOilQty(0);
      setIsSelectingSecondOil(false);
      setPopupStep(null);
      setShowPopup(true);
      return;
    }

    // Select behavior from the product's own type, not the currently
    // highlighted tab. This keeps global search behavior consistent.
    const isOriginalProduct = productType === "original";
    const isMuskProduct =
      category.includes("musk") ||
      subCategory === "musk" ||
      Boolean(product.muskType);
    const isBuiltInReadyBodyProduct =
      category.includes("cream") ||
      category.includes("makhmaria") ||
      subCategory.includes("cream") ||
      subCategory.includes("makhmaria");
    const isCustomReadyProduct =
      Boolean(product.customCategoryKey && product.customCategoryName);
    const isReadyProduct =
      !isMuskProduct && (
        productType === "product" ||
        isBuiltInReadyBodyProduct ||
        isCustomReadyProduct ||
        (!productType && mainTab === "body")
      );

    if (isOriginalProduct || isReadyProduct) {
      const isCream = category.includes("cream") || subCategory.includes("cream");
      const isMakhmaria = category.includes("makhmaria") || subCategory.includes("makhmaria");
      const readyCategoryName =
        product.customCategoryName ||
        product.categoryName ||
        (isCream
          ? t("products.cream")
          : isMakhmaria
            ? t("products.makhmaria")
            : product.category || t("products.ready"));

      const name = addToCart({
        ...product,
        size: isOriginalProduct
          ? t("products.standard")
          : t("products.ready"),
        containerType: isOriginalProduct ? "original" : "Ready",
        containerName: isOriginalProduct
          ? t("products.original")
          : readyCategoryName,
        containerId: null,
        oilQty: 0,
        // `price` is the checkout field; fall back to the stored selling price
        // for legacy ready products that have not mirrored it into `price` yet.
        price: product.price ?? product.sellingPrice ?? 0,
      });

      if (name) {
        setToastText(`${name} ${t("cart.added")}`);
        setShowToast(true);
      }
      return;
    }

    // Oils keep the normal popup flow (size/container/oil quantity).
    setSelectedProduct(product);
    setPopupStep(null);
    setShowPopup(true);
  }, [
    mainTab,
    addToCart,
    t,
    setToastText,
    setShowToast,
    setSelectedProduct,
    setPopupStep,
    setShowPopup,
    isSelectingSecondOil,
    setIsSelectingSecondOil,
    setSecondOil,
    setSecondOilQty,
  ]);

  return { handleSelectProduct };
}
