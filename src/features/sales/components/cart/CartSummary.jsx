import {
  useCartContext
} from "../../context/useCartContext";

import {
  useSalesContext
} from "../../context/useSalesContext";
import { useAuth } from "../../../../store/useAuth";
import { PERMISSIONS } from "../../../../constants/permissions";
import { hasPermission } from "../../../../utils/permissions";

export default function CartSummary() {
  const {
  subtotal,
  total
} = useCartContext();

const {
  theme,
  t,
  checkoutState
} = useSalesContext();

const {
  discount,
  setDiscount
} = checkoutState;
const { user } = useAuth();
const canApplyDiscount = hasPermission(user, PERMISSIONS.SALES_DISCOUNT);

  return (
    <div className="cart-footer">

      {/* Subtotal */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        marginBottom: "6px"
      }}>
        <span style={{ color: "var(--aps-text-secondary)" }}>
          {t("cart.subtotal")}
        </span>

        <span>
          {subtotal} EGP
        </span>
      </div>

      {/* Discount */}
      {canApplyDiscount && discount > 0 && (
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "8px"
        }}>
          <span style={{ color: "var(--aps-text-secondary)" }}>
            {t("cart.discount")}
          </span>

          <span>
            - {discount} EGP
          </span>
        </div>
      )}

      {/* Divider */}
      <div style={{
        height: "1px",
        background: "var(--aps-surface-soft)",
        margin: "8px 0"
      }} />

      {/* Discount visibility is permission-based and validated again by the server. */}
      {canApplyDiscount && (
        <input
          type="number"
          min="0"
          max={subtotal}
          step="0.01"
          placeholder={t("cart.discount")}
          value={discount === 0 ? "" : discount}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            setDiscount(Math.min(subtotal, Math.max(0, Number.isFinite(parsed) ? parsed : 0)));
          }}
          style={{
            width: "100%",
            padding: "10px",
            marginBottom: "10px",
            borderRadius: "10px",
            border: `1px solid ${theme.colors.border}`
          }}
        />
      )}

      {/* Total */}
      <div style={{
        display: "flex",
        justifyContent: "space-between"
      }}>

        <span style={{
          fontWeight: "700",
          fontSize: "16px"
        }}>
          {t("cart.total")}
        </span>

        <span style={{
          fontWeight: "700",
          fontSize: "18px",
          color: "var(--aps-success)"
        }}>
          {total} EGP
        </span>

      </div>

    </div>
  );
}