import { useTranslate } from "../../../useTranslate";

import AppCard from "../../../components/ui/AppCard";
import AppInput from "../../../components/ui/AppInput";
import AppSelect from "../../../components/ui/AppSelect";
import AppButton from "../../../components/ui/AppButton";
import { PackagePlus } from "lucide-react";
import {
  CUSTOM_PRODUCT_CATEGORY_OPTION,
  CUSTOM_READY_PRODUCT_TYPE_OPTION,
} from "../../../utils/productCategories";
export default function AddProductSection({

  activeAction,

  newProductName,
  setNewProductName,

  newProductType,
  setNewProductType,

  newProductCategory,
  setNewProductCategory,
  customCategories = [],
  newCustomCategoryName,
  setNewCustomCategoryName,

  newOilCategory,
  setNewOilCategory,

  newProductSubCategory,
  setNewProductSubCategory,

  newPricingTier,
  setNewPricingTier,

  newProductCost,
  setNewProductCost,

  newProductPrice,
  setNewProductPrice,

  createLoading,

  handleCreateProduct

}) {
const { t, tt } = useTranslate();
  return (

    <>

      <div
                  style={{
                    maxHeight:
                      activeAction === "addProduct"
                        ? "1200px"
                        : "0px",

                    opacity:
                      activeAction === "addProduct"
                        ? 1
                        : 0,

                    transform:
                       activeAction === "addProduct"
                        ? "translateY(0)"
                        : "translateY(-10px)",

                    overflow: "hidden",

                    transition:
                      "max-height 0.35s ease, opacity 0.25s ease, transform 0.3s ease"
                  }}
                >

                  <AppCard
  padding="lg"
  radius="lg"
  shadow="sm"
  style={{
    marginTop: "20px",
    width: "100%",
    boxSizing: "border-box",
  }}
>
  <h3
  style={{
    margin: 0,
    marginBottom: "15px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "18px",
    fontWeight: "700",
  }}
>
  <PackagePlus size={18} />
  <span>{t("products.addProduct")}</span>
</h3>

  <div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  }}
>

    {/* Product Name */}
    <AppInput
      type="text"
      placeholder={t("products.productName")}
      value={newProductName}
      onChange={(e) =>
        setNewProductName(e.target.value)
      }
    />

    {/* Product Type */}
    <AppSelect
      value={newProductType}
      onChange={(e) => {
        const nextType = e.target.value;
        setNewProductType(nextType);
        setNewProductCategory(
          nextType === CUSTOM_READY_PRODUCT_TYPE_OPTION
            ? CUSTOM_PRODUCT_CATEGORY_OPTION
            : ""
        );
        setNewCustomCategoryName("");
      }}
    >
      <option value="">
        {t("products.selectType")}
      </option>

      <option value="oil">
        {t("products.types.oil")}
      </option>

      <option value="container">
        {t("products.types.container")}
      </option>

      <option value="product">
        {t("products.types.product")}
      </option>

      <option value={CUSTOM_READY_PRODUCT_TYPE_OPTION}>
        {tt("إضافة تصنيف جديد (منتج جاهز)", "Add new category (ready product)")}
      </option>

      <option value="original">
        {t("products.types.original")}
      </option>

      <option value="packaging">
        {t("products.types.packaging")}
      </option>
    </AppSelect>

    {/* Container Sub Category */}
    {newProductType === "container" && (
      <AppSelect
        value={newProductSubCategory}
        onChange={(e) =>
          setNewProductSubCategory(
            e.target.value
          )
        }
      >
        <option value="">
          {t("products.selectSubCategory")}
        </option>

        <option value="bottle">
          {t("products.subCategories.bottle")}
        </option>

        <option value="box">
          {t("products.subCategories.box")}
        </option>

        <option value="sample">
          {t("products.subCategories.sample")}
        </option>
      </AppSelect>
    )}

    {/* Legacy body-product categories and custom subcategories. */}
    {newProductType === "product" && (
      <>
        <AppSelect
          value={newProductCategory}
          onChange={(e) => {
            setNewProductCategory(e.target.value);
            if (e.target.value !== CUSTOM_PRODUCT_CATEGORY_OPTION) {
              setNewCustomCategoryName("");
            }
          }}
        >
          <option value="">
            {t("products.selectCategory")}
          </option>

          <option value="Cream">
            {t("products.subCategories.cream")}
          </option>

          <option value="Makhmaria">
            {t("products.categories.makhmaria")}
          </option>

          {customCategories.map((category) => (
            <option key={category.key} value={`custom:${category.key}`}>
              {category.name}
            </option>
          ))}

          <option value={CUSTOM_PRODUCT_CATEGORY_OPTION}>
            {tt("إضافة تصنيف جديد", "Add new category")}
          </option>
        </AppSelect>

        {newProductCategory === CUSTOM_PRODUCT_CATEGORY_OPTION && (
          <div className="custom-product-category-field">
            <AppInput
              type="text"
              maxLength={32}
              placeholder={tt("اسم التصنيف الجديد، مثال: بخور", "New category name, e.g. Incense")}
              value={newCustomCategoryName}
              onChange={(e) => setNewCustomCategoryName(e.target.value)}
            />
            <p
              className="custom-product-category-hint"
              style={{ margin: "7px 2px 0", color: "var(--text-secondary)", fontSize: "12px", lineHeight: 1.6 }}
            >
              {tt(
                "سيظهر التصنيف كقسم مستقل في المبيعات والمخزون بعد إنشاء المنتج.",
                "This category will appear as a separate section in Sales and Inventory after the product is created."
              )}
            </p>
          </div>
        )}
      </>
    )}

    {/* A generic ready product with a brand-new POS category (e.g. incense). */}
    {newProductType === CUSTOM_READY_PRODUCT_TYPE_OPTION && (
      <div className="custom-product-category-field">
        <AppInput
          type="text"
          maxLength={32}
          placeholder={tt("اسم التصنيف الجديد، مثال: بخور", "New category name, e.g. Incense")}
          value={newCustomCategoryName}
          onChange={(e) => setNewCustomCategoryName(e.target.value)}
        />
        <p
          className="custom-product-category-hint"
          style={{ margin: "7px 2px 0", color: "var(--text-secondary)", fontSize: "12px", lineHeight: 1.6 }}
        >
          {tt(
            "المنتج سيُسجّل كمنتج جاهز، والتصنيف سيظهر كقسم مستقل في المبيعات والتسعير والمخزون.",
            "The item is saved as a ready product. Its category appears as a separate section in Sales, Pricing, and Inventory."
          )}
        </p>
      </div>
    )}

    {/* Original Category */}
    {newProductType === "original" && (
      <AppSelect
        value={newProductCategory}
        onChange={(e) =>
          setNewProductCategory(
            e.target.value
          )
        }
      >
        <option value="">
          {t("products.selectCategory")}
        </option>

        <option value="Original">
          {t("products.categories.original")}
        </option>
      </AppSelect>
    )}

    {/* Oil Category */}
    {newProductType === "oil" && (
      <>
        <AppSelect
          value={newOilCategory}
          onChange={(e) =>
            setNewOilCategory(
              e.target.value
            )
          }
        >
          <option value="">
            {t("products.selectOilCategory")}
          </option>

          <option value="French">
            {t("products.oilCategories.french")}
          </option>

          <option value="Oriental">
            {t("products.oilCategories.oriental")}
          </option>

          <option value="Musk">
            {t("products.oilCategories.musk")}
          </option>
        </AppSelect>

        <AppSelect
          value={newPricingTier}
          onChange={(e) =>
            setNewPricingTier(
              e.target.value
            )
          }
        >
          <option value="">
            {t("products.selectPricingTier")}
          </option>

          {newOilCategory === "French" && (
            <option value="French">
              {t("products.pricing.french")}
            </option>
          )}

          {newOilCategory === "Oriental" && (
            <>
              <option value="A">
                {t("products.pricing.orientalA")}
              </option>

              <option value="B">
                {t("products.pricing.orientalB")}
              </option>

              <option value="C">
                {t("products.pricing.orientalC")}
              </option>
            </>
          )}

          {newOilCategory === "Musk" && (
            <>
              <option value="tahara">
                {t("products.pricing.tahara")}
              </option>

              <option value="rumman">
                {t("products.pricing.rumman")}
              </option>

              <option value="crystal">
                {t("products.pricing.crystal")}
              </option>
            </>
          )}
        </AppSelect>
      </>
    )}

    {/* Cost */}
    <AppInput
      type="number"
      placeholder={t("products.costPrice")}
      value={newProductCost}
      onChange={(e) =>
        setNewProductCost(e.target.value)
      }
    />

    {/* Selling Price */}
    {(
      newProductType === "product" ||
      newProductType === CUSTOM_READY_PRODUCT_TYPE_OPTION ||
      newProductType === "original"
    ) && (
      <AppInput
        type="number"
        placeholder={t("products.sellingPrice")}
        value={newProductPrice}
        onChange={(e) =>
          setNewProductPrice(e.target.value)
        }
      />
    )}

    {/* Create */}
    <AppButton
  type="button"
  fullWidth
  size="lg"
  loading={createLoading}
  onClick={handleCreateProduct}
  variant="primary"
  style={{
    marginTop: "4px",
  }}
>
  {t("products.createProduct")}
</AppButton>

  </div>
</AppCard>
                </div>

    </>

  );

}