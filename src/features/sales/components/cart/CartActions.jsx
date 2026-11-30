import AsyncActionButton from "../../../../components/ui/AsyncActionButton";
import {
  useCartContext
} from "../../context/useCartContext";

import {
  useSalesContext
} from "../../context/useSalesContext";
export default function CartActions({
  clearCart,
  handleCheckoutClick
}) {
  const {
  cart
} = useCartContext();

const {
  theme,
  t,
  user,
  loading,
  checkoutState
} = useSalesContext();

const {
  paymentMethod,
  loadingCheckout,
  isSplitPayment,
  splitPayments,
  total
} = checkoutState;

// التحقق من مبالغ الدفع المقسّم
const splitAmounts = ["cash", "visa", "instapay"].map(
  (method) => {
    const value = splitPayments?.[method];

    return value === "" || value == null
      ? 0
      : Number(value);
  }
);

const splitPaymentValid =
  splitAmounts.every(
    (amount) =>
      Number.isFinite(amount) && amount >= 0
  ) &&
  splitAmounts.some((amount) => amount > 0) &&
  splitAmounts.reduce(
    (sum, amount) => sum + Math.round(amount * 100),
    0
  ) === Math.round(Number(total || 0) * 100);

// تحديد صلاحية طريقة الدفع
const paymentIsValid = isSplitPayment
  ? splitPaymentValid
  : Boolean(paymentMethod);

const isCheckoutDisabled =
  loading ||
  !user ||
  loadingCheckout ||
  cart.length === 0 ||
  !paymentIsValid;

  return (
    <>

      {/* Clear */}
      <button
        onClick={clearCart}
        disabled={cart.length === 0}
        style={{
          opacity: cart.length === 0 ? 0.5 : 1,

          cursor:
            cart.length === 0
              ? "not-allowed"
              : "pointer",

          width: "100%",
          padding: "12px",
          marginTop: "10px",

          background: theme.colors.card,

          border: `1px solid ${theme.colors.border}`,

          borderRadius: "10px",

          color: theme.colors.text,

          userSelect: "none"
        }}
      >
        {t("cart.clear")}
      </button>

      {/* Checkout */}
      <AsyncActionButton
        loading={loadingCheckout}
        onClick={() => {
          if (loading || !user) return;
          return handleCheckoutClick();
        }}
        disabled={isCheckoutDisabled || !user}

        style={{
          width: "100%",
          padding: "14px",
          marginTop: "10px",

          background: theme.colors.primary,

          border: "none",
          borderRadius: "12px",

          color: "var(--aps-surface)",

          fontWeight: "bold",

          cursor:
            isCheckoutDisabled
              ? "not-allowed"
              : "pointer",

          opacity:
            isCheckoutDisabled
              ? 0.5
              : 1,

          boxShadow: "0 10px 25px color-mix(in srgb, var(--aps-brand-600) 30%, transparent)",
        }}

        onMouseEnter={(e) => {

          if (isCheckoutDisabled) return;

          e.currentTarget.style.transform = "scale(1.02)";
        }}

        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1)";
        }}
      >

        {loadingCheckout
          ? t("common.processing")
          : t("cart.checkout")}

      </AsyncActionButton>

    </>
  );
}