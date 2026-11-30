import { theme } from "../../theme";
import { useTranslate } from "../../useTranslate";
import useAsyncActionLock from "../../hooks/useAsyncActionLock";
import "./actionPending.css";

const variants = {
  primary: {
    background: theme.colors.primary,
    color: theme.colors.white,
    border: `1px solid ${theme.colors.primary}`,
    boxShadow: "0 5px 14px color-mix(in srgb, var(--aps-primary) 18%, transparent)",
  },
  secondary: {
    background: theme.colors.secondary,
    color: theme.colors.text,
    border: `1px solid ${theme.colors.border}`,
  },
  outlinePrimary: {
    background: theme.colors.card,
    color: theme.colors.primary,
    border: `1px solid ${theme.colors.primaryBorder}`,
  },
  danger: {
    background: theme.colors.danger,
    color: theme.colors.white,
    border: `1px solid ${theme.colors.danger}`,
  },
  success: {
    background: theme.colors.success,
    color: theme.colors.white,
    border: `1px solid ${theme.colors.success}`,
  },
  ghost: {
    background: "transparent",
    color: theme.colors.text,
    border: "1px solid transparent",
  },
};

const sizes = {
  sm: { minHeight: 34, padding: "7px 11px", fontSize: 12, borderRadius: theme.radius.sm },
  md: { minHeight: 42, padding: "10px 15px", fontSize: 13, borderRadius: theme.radius.md },
  lg: { minHeight: 48, padding: "12px 18px", fontSize: 14, borderRadius: theme.radius.lg },
};

export default function AppButton({
  children,
  onClick,
  variant = "primary",
  size = "md",
  fullWidth = false,
  block = false,
  disabled = false,
  loading = false,
  leftIcon,
  startIcon,
  rightIcon,
  justify = "center",
  style = {},
  type = "button",
  className = "",
  ...props
}) {
  const { t } = useTranslate();
  const { pending, run } = useAsyncActionLock(onClick, {
    disabled: disabled || loading,
  });
  const isBusy = loading || pending;
  const resolvedFullWidth = Boolean(fullWidth || block);
  const resolvedLeftIcon = leftIcon ?? startIcon;
  const variantStyles = variants[variant] || variants.primary;
  const sizeStyles = sizes[size] || sizes.md;

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      onClick={onClick ? run : undefined}
      className={`aps-button aps-button-${variant} ${className}${isBusy ? " aps-action-pending" : ""}`.trim()}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: justify,
        gap: 8,
        width: resolvedFullWidth ? "100%" : "auto",
        minHeight: sizes[size]?.minHeight ?? sizes.md.minHeight,
        fontFamily: theme.typography.fontFamily,
        fontWeight: 700,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        transition: theme.transition.normal,
        ...variantStyles,
        ...sizeStyles,
        ...style,
        opacity: isBusy ? 0.68 : disabled ? 0.55 : (style.opacity ?? 1),
        cursor: isBusy ? "progress" : disabled ? "not-allowed" : (style.cursor ?? "pointer"),
      }}
    >
      {!isBusy && resolvedLeftIcon}
      {isBusy ? (
        <>
          <span className="aps-action-pending-indicator" aria-hidden="true">
            <span className="aps-action-spinner" />
          </span>
          {t("common.loading")}
        </>
      ) : children}
      {!isBusy && rightIcon}
    </button>
  );
}
