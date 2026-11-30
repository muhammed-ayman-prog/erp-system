import { useCartContext } from "../../context/useCartContext";
import { useSalesContext } from "../../context/useSalesContext";

const roundMoney = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const money = (value, lang) => Number(value || 0).toLocaleString(
  lang === "ar" ? "ar-EG" : "en-EG",
  { minimumFractionDigits: 0, maximumFractionDigits: 2 }
);

export default function CartSummary() {
  const { subtotal, itemDiscountTotal, total } = useCartContext();
  const { theme, t, lang, user, checkoutState } = useSalesContext();
  const { discount, setDiscount } = checkoutState;
  const isOwner = String(user?.role || "").trim().toLowerCase() === "owner";
  const remainingAfterItemDiscount = Math.max(0, Number(subtotal || 0) - Number(itemDiscountTotal || 0));
  const invoiceDiscount = isOwner
    ? roundMoney(Math.min(remainingAfterItemDiscount, Math.max(0, Number(discount) || 0)))
    : 0;

  return (
    <div className="cart-footer">
      {/* Gross subtotal before any discounts */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        marginBottom: "6px"
      }}>
        <span style={{ color: "var(--aps-text-secondary)" }}>
          {t("cart.subtotal")}
        </span>
        <span>{money(subtotal, lang)} {t("common.currency")}</span>
      </div>

      {/* Per-piece discounts are available to POS users, capped per unit. */}
      {Number(itemDiscountTotal) > 0 && (
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "8px",
          color: "var(--aps-success)"
        }}>
          <span>{lang === "ar" ? "خصم المنتجات" : "Item discounts"}</span>
          <strong>- {money(itemDiscountTotal, lang)} {t("common.currency")}</strong>
        </div>
      )}

      {/* Owner-only invoice-level discount; no fixed EGP cap, but never below zero total. */}
      {isOwner && invoiceDiscount > 0 && (
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "8px",
          color: "var(--aps-success)"
        }}>
          <span>{lang === "ar" ? "خصم الفاتورة" : "Invoice discount"}</span>
          <strong>- {money(invoiceDiscount, lang)} {t("common.currency")}</strong>
        </div>
      )}

      <div style={{
        height: "1px",
        background: "var(--aps-surface-soft)",
        margin: "8px 0"
      }} />

      {isOwner && (
        <div style={{ marginBottom: "10px" }}>
          <label style={{
            display: "block",
            marginBottom: "6px",
            fontSize: "12px",
            fontWeight: 700,
            color: theme.colors.text
          }}>
            {lang === "ar" ? "خصم الفاتورة (للمالك فقط)" : "Invoice discount (Owner only)"}
          </label>
          <input
            type="number"
            min="0"
            max={remainingAfterItemDiscount}
            step="0.01"
            inputMode="decimal"
            placeholder={lang === "ar" ? "خصم إضافي بدون حد ثابت" : "Additional discount — no fixed cap"}
            value={invoiceDiscount > 0 ? invoiceDiscount : ""}
            onChange={(event) => {
              const parsed = event.target.value === "" ? 0 : Number(event.target.value);
              const safeValue = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
              setDiscount(roundMoney(Math.min(remainingAfterItemDiscount, safeValue)));
            }}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "10px",
              border: `1px solid ${theme.colors.border}`,
              background: theme.colors.card,
              color: theme.colors.text
            }}
          />
          <span style={{
            display: "block",
            marginTop: "5px",
            fontSize: "10px",
            color: theme.colors.textSecondary
          }}>
            {lang === "ar"
              ? "لا يوجد حد ثابت للخصم، لكن لا يمكن أن يتجاوز صافي الفاتورة بعد خصومات القطع."
              : "No fixed discount cap; it cannot exceed the remaining invoice value after item discounts."}
          </span>
        </div>
      )}

      <div style={{
        display: "flex",
        justifyContent: "space-between"
      }}>
        <span style={{ fontWeight: "700", fontSize: "16px" }}>
          {t("cart.total")}
        </span>
        <span style={{
          fontWeight: "700",
          fontSize: "18px",
          color: "var(--aps-success)"
        }}>
          {money(total, lang)} {t("common.currency")}
        </span>
      </div>
    </div>
  );
}
