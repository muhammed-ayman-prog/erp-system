import { useState } from "react";
import { currencyLabel, volumeUnitLabel } from "../../../../utils/localeLabels";
import { localizeProductCategory } from "../../../../utils/productLabels";
import { useTranslate } from "../../../../useTranslate";
import {
  Plus,
  Minus,
  Trash2,
  Pencil
} from "lucide-react";

const btnStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "6px",
  borderRadius: "8px",
  border: "none",
  background: "var(--aps-surface-soft)",
  cursor: "pointer",
  transition: "all 0.2s ease"
};

export default function CartItemCard({
  item,
  theme,
  increaseQty,
  decreaseQty,
  removeItem,
  updateItemDiscount,
  productsWithStock,
  popupActions,
  lang = "ar"
}) {
  const { t } = useTranslate();
  const {
    setSelectedProduct,
    setSelectedSize,
    setContainerType,
    setOilQty,
    setSecondOil,
    setSecondOilQty,
    setShowPopup,
    setEditingItem
  } = popupActions;
  const [discountDraft, setDiscountDraft] = useState("");
  const [isDiscountEditing, setIsDiscountEditing] = useState(false);
  const committedDiscount = Number(item.unitDiscount) > 0
    ? String(item.unitDiscount)
    : "";

  // دعم الخلطات الجديدة والفواتير القديمة ذات الزيت الواحد
  const oilComponents =
    item.containerType !== "oil"
      ? (
          Array.isArray(item.oilComponents) &&
          item.oilComponents.length > 0
            ? item.oilComponents
            : Number(item.oilQty) > 0
              ? [{
                  oilId: item.oilId || item.id,
                  oilName: item.oilName || item.name,
                  oilCategory: item.oilCategory || "",
                  quantityML: Number(item.oilQty),
                  costPerML: Number(item.oilCostPerML) || 0,
                  cost: Number(item.oilCost) || 0
                }]
              : []
        )
      : [];

  const handleEdit = () => {
    const product = productsWithStock.find(
      p => String(p.id) === String(item.id)
    );

    if (!product) return;

    // الزيت الثاني إن وجد
    const secondOilComponent = oilComponents[1];

    const secondOilProduct = secondOilComponent
      ? productsWithStock.find(
          p =>
            String(p.id) ===
            String(
              secondOilComponent.oilId ||
              secondOilComponent.id
            )
        ) || {
            id:
              secondOilComponent.oilId ||
              secondOilComponent.id,
            name: secondOilComponent.oilName || "الزيت الثاني",
            category: secondOilComponent.oilCategory || "",
            cost: Number(secondOilComponent.costPerML) || 0
          }
      : null;

    setEditingItem(item);

    setSelectedProduct(product);

    setSelectedSize({
      id: item.containerId || item.size,
      name: item.sizeLabel || item.containerName || item.size,
      size: item.size,
      cost: Number(item.containerCost) || 0,
      price: Number(item.unitPrice ?? item.price) || 0,
      sellingPrice: Number(item.unitPrice ?? item.price) || 0
    });

    setContainerType(item.containerType);

    // استرجاع كمية الزيت الأول
    setOilQty(
      Number(
        item.oilQty ??
        oilComponents[0]?.quantityML ??
        item.selectedMl ??
        0
      )
    );

    // استرجاع الزيت الثاني وكميته
    setSecondOil(secondOilProduct);

    setSecondOilQty(
      Number(
        secondOilComponent?.quantityML ??
        secondOilComponent?.oilQty ??
        0
      )
    );

    // لا نحذف العنصر من السلة عند فتح التعديل
    setShowPopup(true);
  };

  return (
    <div
      style={{
        border: `1px solid ${theme.colors.border}`,
        borderRadius: "16px",
        padding: "14px",
        minHeight: "90px",
        marginBottom: "10px",
        background: theme.colors.card,
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        transition: "all 0.2s ease"
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = "scale(1.02)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = "scale(1)";
      }}
    >
      {/* Product Name and Price */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <div
          style={{
            fontWeight: "700",
            fontSize: "14px"
          }}
        >
          {item.name}
        </div>

        <div
          style={{
            fontWeight: "700",
            color: theme.colors.primary
          }}
        >
          {
            item.containerType === "oil"
              ? (
                  (item.pricePerMl || 0) *
                  (item.selectedMl ?? item.oilQty)
                ).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
              : (
                  (item.price || 0) * (item.qty || 1)
                ).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")
          } {currencyLabel(lang)}
        </div>
      </div>

      {/* Container Details */}
      <div
        style={{
          fontSize: "12px",
          color: theme.colors.textSecondary
        }}
      >
        {localizeProductCategory(item.containerName || item.containerType, t)}

        {item.containerType === "oil" && (
          <div>
            {item.selectedMl ?? item.oilQty} {volumeUnitLabel(lang)}
          </div>
        )}
      </div>

      {/* Oil Blend Details */}
      {oilComponents.length > 0 && (
        <div
          style={{
            padding: "9px 10px",
            borderRadius: "10px",
            background: theme.colors.cardSoft,
            display: "flex",
            flexDirection: "column",
            gap: "6px"
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: "12px",
              color: theme.colors.text
            }}
          >
            {lang === "ar" ? "تركيبة الزيوت" : "Oil composition"}
          </div>

          {oilComponents.map((component, index) => (
            <div
              key={`${component.oilId || component.id || index}_${index}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "8px",
                fontSize: "12px"
              }}
            >
              <span>
                {component.oilName || `الزيت ${index + 1}`}
              </span>

              <strong>
                {Number(
                  component.quantityML ??
                  component.oilQty ??
                  0
                 )} {volumeUnitLabel(lang)}
              </strong>
            </div>
          ))}
        </div>
      )}

      {/* Optional per-piece discount. The callable validates the same EGP 50 cap. */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          padding: "9px 10px",
          borderRadius: "10px",
          background: theme.colors.cardSoft,
          border: `1px solid ${theme.colors.border}`
        }}
      >
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "3px" }}>
          <strong style={{ fontSize: "12px", color: theme.colors.text }}>
            {lang === "ar" ? "خصم القطعة" : "Item discount"}
          </strong>
          <span style={{ fontSize: "10px", color: theme.colors.textSecondary }}>
            {lang === "ar" ? "اختياري · بحد أقصى 50 جنيه للقطعة" : "Optional · Max EGP 50 per piece"}
          </span>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
          <input
            type="number"
            min="0"
            max="50"
            step="0.01"
            inputMode="decimal"
            aria-label={lang === "ar" ? `خصم القطعة ${item.name}` : `Item discount for ${item.name}`}
            placeholder="0"
            value={isDiscountEditing ? discountDraft : committedDiscount}
            onFocus={() => {
              setDiscountDraft(committedDiscount);
              setIsDiscountEditing(true);
            }}
            onChange={(event) => {
              const nextValue = event.target.value;
              const parsedValue = nextValue === "" ? 0 : Number(nextValue);
              const currentUnitPrice = item.containerType === "oil"
                ? Number(item.pricePerMl || 0) * Number(item.selectedMl ?? item.oilQty ?? 0)
                : Number(item.price || 0);
              const maximumDiscount = Math.min(50, Math.max(0, currentUnitPrice));
              const safeDraft = nextValue === ""
                ? ""
                : Number.isFinite(parsedValue)
                  ? String(Math.min(maximumDiscount, Math.max(0, parsedValue)))
                  : nextValue;
              setDiscountDraft(safeDraft);
              updateItemDiscount?.(item, safeDraft);
            }}
            onBlur={() => {
              setIsDiscountEditing(false);
            }}
            style={{
              width: "76px",
              height: "34px",
              padding: "0 7px",
              borderRadius: "8px",
              border: `1px solid ${theme.colors.border}`,
              background: theme.colors.card,
              color: theme.colors.text,
              textAlign: "center",
              fontSize: "13px",
              fontWeight: 700
            }}
          />
          <span style={{ fontSize: "10px", color: theme.colors.textSecondary }}>{currencyLabel(lang)}</span>
        </label>
      </div>
      {Number(item.unitDiscount) > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--aps-success)" }}>
          <span>{lang === "ar" ? "إجمالي خصم السطر" : "Line discount total"}</span>
          <strong>{(Number(item.unitDiscount) * (item.containerType === "oil" ? 1 : Number(item.qty || 1))).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} {currencyLabel(lang)}</strong>
        </div>
      )}

      {/* Quantity Controls */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            border: `1px solid ${theme.colors.border}`,
            borderRadius: "10px",
            padding: "4px 8px"
          }}
        >
          <button
            onClick={() => decreaseQty(item)}
            style={btnStyle}
          >
            <Minus size={16} />
          </button>

          <span>
            {item.containerType === "oil"
              ? `${item.selectedMl ?? item.oilQty} ${volumeUnitLabel(lang)}`
              : item.qty}
          </span>

          <button
            onClick={() => increaseQty(item)}
            style={btnStyle}
          >
            <Plus size={16} />
          </button>
        </div>

        {/* Actions */}
        <div
          style={{
            display: "flex",
            gap: "6px"
          }}
        >
          <button
            onClick={() => removeItem(item)}
            style={{
              ...btnStyle,
              color: "var(--aps-danger)"
            }}
          >
            <Trash2 size={16} />
          </button>

          {!item.isReturned && (
            <button
              onClick={handleEdit}
              style={btnStyle}
            >
              <Pencil size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}