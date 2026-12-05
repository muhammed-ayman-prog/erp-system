import { useMemo } from "react";
import { useTranslate } from "../../useTranslate";
import { formatInteger } from "../../utils/numberFormat";

export default function AppNumber({
  value = 0,

  currency,

  prefix = "",

  suffix = "",


  negativeColor = false,

  locale,

  size,

  weight,

  color,

  align,

  as: Component = "span",

  style = {},

  className = "",
}) {
  const { lang } = useTranslate();
  const resolvedLocale = locale || (lang === "ar" ? "ar-EG" : "en-US");
  const number = Number(value) || 0;

  const formatted = useMemo(() => formatInteger(number, resolvedLocale), [number, resolvedLocale]);

  const textColor =
    negativeColor && number < 0
      ? "var(--aps-danger)"
      : color;

  return (
    <Component
      className={className}
      style={{
        color: textColor,
        fontSize: size,
        fontWeight: weight,
        textAlign: align,
        fontVariantNumeric:
          "tabular-nums",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {prefix}

      {formatted}

      {currency && ` ${currency}`}

      {suffix}
    </Component>
  );
}