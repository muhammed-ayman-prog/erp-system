import { theme } from "../../theme";

const sizes = {
  sm: { paddingBlock: "7px", paddingInline: "10px", fontSize: "12px" },
  md: { paddingBlock: "10px", paddingInline: "12px", fontSize: "13px" },
  lg: { paddingBlock: "12px", paddingInline: "14px", fontSize: "14px" },
};

export default function AppSelect({
  children,
  error = false,
  disabled = false,
  fullWidth = true,
  size = "md",
  style = {},
  className = "",
  onFocus,
  onBlur,
  ...props
}) {
  const currentSize = sizes[size] || sizes.md;

  return (
    <div
      className="aps-select-wrap"
      style={{ width: fullWidth ? "100%" : "auto" }}
    >
      <select
        {...props}
        disabled={disabled}
        className={`aps-select ${className}`.trim()}
        onFocus={(event) => {
          event.currentTarget.style.borderColor = error
            ? theme.colors.danger
            : theme.colors.primary;
          onFocus?.(event);
        }}
        onBlur={(event) => {
          event.currentTarget.style.borderColor = error
            ? theme.colors.danger
            : theme.colors.border;
          onBlur?.(event);
        }}
        style={{
          display: "block",
          width: "100%",
          minHeight: currentSize.paddingBlock === "7px" ? 36 : currentSize.paddingBlock === "10px" ? 42 : 48,
          boxSizing: "border-box",
          outline: "none",
          cursor: disabled ? "not-allowed" : "pointer",
          transition: theme.transition.normal,
          borderRadius: theme.radius.md,
          backgroundColor: disabled ? theme.colors.cardSoft : theme.colors.card,
          color: theme.colors.text,
          border: `1px solid ${error ? theme.colors.danger : theme.colors.border}`,
          opacity: disabled ? 0.72 : 1,
          paddingBlock: currentSize.paddingBlock,
          paddingInlineStart: currentSize.paddingInline,
          paddingInlineEnd: "36px",
          fontSize: currentSize.fontSize,
          fontFamily: theme.typography.fontFamily,
          appearance: "none",
          WebkitAppearance: "none",
          ...style,
        }}
      >
        {children}
      </select>
    </div>
  );
}
