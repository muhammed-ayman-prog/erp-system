import AppModal from "../../../components/ui/AppModal";
import AppInput from "../../../components/ui/AppInput";
import AppSelect from "../../../components/ui/AppSelect";
import AppButton from "../../../components/ui/AppButton";
import { Pencil, Save } from "lucide-react";

export default function EditProductModal({
  editingProduct,

  editProductData,
  setEditProductData,

  setEditingProduct,

  handleSaveProductEdit,

  t,
}) {
  if (!editingProduct || !editProductData) {
    return null;
  }

  const fieldGroupStyle = {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    marginBottom: "12px",
  };

  const fieldLabelStyle = {
    display: "block",
    fontSize: "12px",
    fontWeight: 700,
    lineHeight: 1.4,
    color: "var(--text-secondary, #64748b)",
  };

  const closeModal = () => {
    setEditingProduct(null);
  };

  return (
    <AppModal
      open={!!editingProduct}
      onClose={closeModal}
      width="550px"
    >
      <div
        style={{
          maxHeight: "80vh",
          overflowY: "auto",
          padding: "4px",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Pencil size={17} />
              {t("products.editProduct")}
            </span>
          </h3>
        </div>

        {/* NAME */}
        <div style={fieldGroupStyle}>
          <label htmlFor="edit-product-name" style={fieldLabelStyle}>
            {t("products.productName")}
          </label>
          <AppInput
            id="edit-product-name"
            type="text"
            placeholder={t("products.productName")}
            value={editProductData.name || ""}
            onChange={(e) =>
              setEditProductData((prev) => ({
                ...prev,
                name: e.target.value,
              }))
            }
          />
        </div>

        {/* TYPE */}
        <div style={fieldGroupStyle}>
          <label htmlFor="edit-product-type" style={fieldLabelStyle}>
            {t("products.productType")}
          </label>
          <AppSelect
            id="edit-product-type"
            value={editProductData.type || ""}
            onChange={(e) => {
              const type = e.target.value;

              setEditProductData((prev) => ({
                ...prev,
                type,
                category:
                  type === "original"
                    ? "Original"
                    : prev.category,
              }));
            }}
          >
            <option value="product">
              {t("products.types.product")}
            </option>

            <option value="original">
              {t("products.types.original")}
            </option>

            <option value="oil">
              {t("products.types.oil")}
            </option>

            <option value="container">
              {t("products.types.container")}
            </option>
          </AppSelect>
        </div>

        {/* OIL */}
        {editProductData.type === "oil" && (
          <>
            <div style={fieldGroupStyle}>
              <label htmlFor="edit-product-oil-category" style={fieldLabelStyle}>
                {t("products.oilCategory")}
              </label>
              <AppSelect
                id="edit-product-oil-category"
                value={
                  editProductData.oilCategory || ""
                }
                onChange={(e) =>
                  setEditProductData((prev) => ({
                    ...prev,
                    oilCategory: e.target.value,
                  }))
                }
              >
                <option value="">
                  {t("products.selectOilCategory")}
                </option>

                <option value="French">
                  {t(
                    "products.oilCategories.french"
                  )}
                </option>

                <option value="Oriental">
                  {t(
                    "products.oilCategories.oriental"
                  )}
                </option>

                <option value="Musk">
                  {t(
                    "products.oilCategories.musk"
                  )}
                </option>
              </AppSelect>
            </div>

            {(editProductData.oilCategory ===
              "Oriental" ||
              editProductData.oilCategory ===
                "Musk") && (
              <div style={fieldGroupStyle}>
                <label htmlFor="edit-product-pricing-tier" style={fieldLabelStyle}>
                  {t("products.pricingTier")}
                </label>
                <AppSelect
                  id="edit-product-pricing-tier"
                  value={
                    editProductData.pricingTier ||
                    ""
                  }
                  onChange={(e) =>
                    setEditProductData((prev) => ({
                      ...prev,
                      pricingTier:
                        e.target.value,
                    }))
                  }
                >
                  <option value="">
                    {t(
                      "products.selectPricingTier"
                    )}
                  </option>

                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                </AppSelect>
              </div>
            )}
          </>
        )}

        {/* CONTAINER */}
        {editProductData.type === "container" && (
          <div style={fieldGroupStyle}>
            <label htmlFor="edit-product-container-type" style={fieldLabelStyle}>
              {t("products.containerType")}
            </label>
            <AppSelect
              id="edit-product-container-type"
              value={
                editProductData.subCategory || ""
              }
              onChange={(e) =>
                setEditProductData((prev) => ({
                  ...prev,
                  subCategory: e.target.value,
                }))
              }
            >
              <option value="">
                {t("products.containerType")}
              </option>

              <option value="bottle">
                {t(
                  "products.subCategories.bottle"
                )}
              </option>

              <option value="box">
                {t(
                  "products.subCategories.box"
                )}
              </option>

              <option value="sample">
                {t(
                  "products.subCategories.sample"
                )}
              </option>
            </AppSelect>
          </div>
        )}

        {/* PRODUCT */}
        {editProductData.type === "product" && (
          <div style={fieldGroupStyle}>
            <label htmlFor="edit-product-category" style={fieldLabelStyle}>
              {t("products.category")}
            </label>
            <AppSelect
              id="edit-product-category"
              value={
                editProductData.category || ""
              }
              onChange={(e) =>
                setEditProductData((prev) => ({
                  ...prev,
                  category: e.target.value,
                }))
              }
            >
              <option value="">
                {t("products.selectCategory")}
              </option>

              <option value="Cream">
                {t(
                  "products.subCategories.cream"
                )}
              </option>

              <option value="Makhmaria">
                {t(
                  "products.categories.makhmaria"
                )}
              </option>
            </AppSelect>
          </div>
        )}

        {/* COST */}
        <div style={fieldGroupStyle}>
          <label htmlFor="edit-product-cost-price" style={fieldLabelStyle}>
            {t("products.costPrice")}
          </label>
          <AppInput
            id="edit-product-cost-price"
            type="number"
            placeholder={t("products.costPrice")}
            value={editProductData.costPrice ?? ""}
            onChange={(e) =>
              setEditProductData((prev) => ({
                ...prev,
                costPrice:
                  Number(e.target.value),
              }))
            }
          />
        </div>

        {/* SELLING PRICE */}
        <div style={fieldGroupStyle}>
          <label htmlFor="edit-product-selling-price" style={fieldLabelStyle}>
            {t("products.sellingPrice")}
          </label>
          <AppInput
            id="edit-product-selling-price"
            type="number"
            placeholder={t(
              "products.sellingPrice"
            )}
            value={
              editProductData.sellingPrice ?? ""
            }
            onChange={(e) =>
              setEditProductData((prev) => ({
                ...prev,
                sellingPrice:
                  Number(e.target.value),
              }))
            }
          />
        </div>

        {/* MIN STOCK */}
        <div style={fieldGroupStyle}>
          <label htmlFor="edit-product-min-stock" style={fieldLabelStyle}>
            {t("products.minStock")}
          </label>
          <AppInput
            id="edit-product-min-stock"
            type="number"
            placeholder={t("products.minStock")}
            value={
              editProductData.minStock ?? ""
            }
            onChange={(e) =>
              setEditProductData((prev) => ({
                ...prev,
                minStock:
                  Number(e.target.value),
              }))
            }
          />
        </div>

        {/* SAVE */}
        <AppButton
          type="button"
          fullWidth
          size="lg"
          variant="primary"
          onClick={handleSaveProductEdit}
          style={{
            marginTop: "8px",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><Save size={15} />{t("common.save")}</span>
        </AppButton>
      </div>
    </AppModal>
  );
}