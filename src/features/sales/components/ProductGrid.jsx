import ProductCard from "./ProductCard";
import { memo } from "react";

function ProductGrid({
  productsWithStock,
  onSelectProduct,
  theme,
  t,
}) {
  
  const isRTL = t("dir") === "rtl";

  if (!productsWithStock.length) {

  return (
    <div
  className="products-empty"

  style={{
    color: theme.colors.textSecondary
  }}
>
      {t("products.noProducts")}
    </div>
  );
}
  return (
    
    <div className="products-grid">
      
          {productsWithStock.map((p) => (

  <ProductCard
    key={p.id}

    p={p}

    isRTL={isRTL}

    onSelectProduct={
      onSelectProduct
    }

    theme={theme}

    t={t}
  />
))
        }
    </div>
  );
}
export default memo(ProductGrid);