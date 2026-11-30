import { useSalesContext } from "../../context/useSalesContext";
import { localizeProductCategory } from "../../../../utils/productLabels";

export default function PopupHeader({
  selectedProduct,
  theme
}) {
  const { t } = useSalesContext();

  if (!selectedProduct) {
    return null;
  }

  return (
    <div
      style={{
        marginBottom: "16px"
      }}
    >
      <div
        style={{
          fontSize: "22px",
          fontWeight: "700",
          color:
            theme.colors.textPrimary
        }}
      >
        {selectedProduct.name}
      </div>

      <div
        style={{
          marginTop: "4px",
          fontSize: "13px",
          color:
            theme.colors.textSecondary
        }}
      >
        {localizeProductCategory(selectedProduct.category, t)}
      </div>
    </div>
  );
}