import { theme } from "../../theme";

const semantic = {
  primary: { bg: theme.colors.primarySoft, text: theme.colors.primary, border: theme.colors.primaryBorder },
  success: { bg: theme.colors.successSoft, text: theme.colors.success, border: theme.colors.successBorder },
  warning: { bg: theme.colors.warningSoft, text: theme.colors.warning, border: theme.colors.warningBorder },
  danger: { bg: theme.colors.dangerSoft, text: theme.colors.danger, border: theme.colors.dangerBorder },
  info: { bg: theme.colors.infoSoft, text: theme.colors.info, border: theme.colors.infoBorder },
  purple: { bg: theme.colors.purpleSoft, text: theme.colors.purple, border: theme.colors.purpleBorder },
  gray: { bg: theme.colors.graySoft, text: theme.colors.gray, border: theme.colors.border },
};

export default function AppBadge({
  children,
  color = "primary",
  variant = "soft",
  size = "md",
  icon,
  rounded = true,
  dot = false,
  onClick,
}) {
  const current = semantic[color] || semantic.primary;
  const sizeMap = {
    sm: { padding: "3px 8px", fontSize: 11, minHeight: 22 },
    md: { padding: "4px 9px", fontSize: 12, minHeight: 26 },
    lg: { padding: "6px 12px", fontSize: 13, minHeight: 30 },
  };
  const currentSize = sizeMap[size] || sizeMap.md;
  const solid = variant === "solid";

  return (
    <span
      onClick={onClick}
      className={`aps-badge aps-badge-${color}`}
      style={{
        display: "inline-flex",
        minHeight: currentSize.minHeight,
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        padding: currentSize.padding,
        border: `1px solid ${current.border}`,
        borderRadius: rounded ? theme.radius.full : theme.radius.md,
        background: solid ? current.text : current.bg,
        color: solid ? theme.colors.white : current.text,
        fontSize: currentSize.fontSize,
        fontWeight: 750,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        cursor: onClick ? "pointer" : "default",
        userSelect: "none",
      }}
    >
      {dot && (
        <span
          style={{
            width: 6,
            height: 6,
            flex: "0 0 6px",
            borderRadius: "50%",
            background: solid ? theme.colors.white : current.text,
          }}
        />
      )}
      {icon}
      {children}
    </span>
  );
}
