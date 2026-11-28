import { theme } from "../../theme";

export default function AppCard({
  children,
  style = {},
  padding = "lg",
  radius = "lg",
  shadow = "sm",
  bordered = true,
  hover = false,
  clickable = false,
  active = false,
  accent = null,
  activeColor = "primary",
  className,
  onClick,
  onMouseEnter,
  onMouseLeave,
  ...props
}) {
  const paddingValue = theme.spacing[padding] ?? padding;
  const radiusValue = theme.radius[radius] ?? radius;
  const shadowValue = theme.shadow[shadow] ?? shadow;
  const activeBorderColor = theme.colors[activeColor] ?? theme.colors.primary;

  const handleMouseEnter = (event) => {
    if (hover) event.currentTarget.dataset.hovered = "true";
    onMouseEnter?.(event);
  };

  const handleMouseLeave = (event) => {
    if (hover) delete event.currentTarget.dataset.hovered;
    onMouseLeave?.(event);
  };

  return (
    <div
      {...props}
      className={`aps-card${hover ? " aps-card-hover" : ""}${active ? " is-active" : ""}${className ? ` ${className}` : ""}`}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: "relative",
        minWidth: 0,
        overflow: "hidden",
        background: theme.colors.card,
        padding: paddingValue,
        borderRadius: radiusValue,
        border: bordered
          ? `1px solid ${active ? activeBorderColor : theme.colors.cardBorder}`
          : "none",
        boxShadow: active ? theme.shadow.md : shadowValue,
        cursor: clickable || onClick ? "pointer" : "default",
        transition: theme.transition.normal,
        ...style,
      }}
    >
      {accent && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            insetBlockStart: 0,
            insetInline: 0,
            height: 3,
            background: theme.colors[accent] ?? theme.colors.primary,
          }}
        />
      )}
      {children}
    </div>
  );
}
