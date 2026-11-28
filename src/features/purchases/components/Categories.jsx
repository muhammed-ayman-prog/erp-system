import { memo } from "react";

import AppCard from "../../../components/ui/AppCard";
import AppButton from "../../../components/ui/AppButton";
import { theme } from "../../../theme";

import { useTranslate } from "../../../useTranslate";

import { PURCHASE_CATEGORIES } from "../constants/purchaseCategories";
import { getCustomProductCategories } from "../../../utils/productCategories";
import { usePurchaseContext } from "../context/usePurchaseContext";

function Categories() {
  const { t, lang } = useTranslate();

  const {
    selectedCategory,
    setSelectedCategory,
    products,
  } = usePurchaseContext();

  const customCategories = getCustomProductCategories(products, lang === "ar" ? "ar" : "en");
  const categories = [
    ...PURCHASE_CATEGORIES,
    ...customCategories.map((category) => ({
      id: `custom:${category.key}`,
      label: category.name,
      isCustom: true,
    })),
  ];

  return (
    <AppCard>
      <div
        style={{
          display: "flex",
          gap: theme.spacing.sm,
          flexWrap: "wrap",
        }}
      >
        {categories.map((category) => (
          <AppButton
            key={category.id}
            variant={
              selectedCategory === category.id
                ? "primary"
                : "secondary"
            }
            onClick={() =>
              setSelectedCategory(category.id)
            }
          >
            {category.isCustom ? category.label : t(category.label)}
          </AppButton>
        ))}
      </div>
    </AppCard>
  );
}

export default memo(Categories);