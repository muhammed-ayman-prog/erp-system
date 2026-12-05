/**
 * Shared display formatter for all numeric values shown in APS.
 * Values remain unchanged in storage and calculations; rounding happens only in presentation.
 */
export function resolveNumberLocale(languageOrLocale = "en") {
  const value = String(languageOrLocale || "en").trim();
  if (value === "ar" || /^ar(?:-|$)/i.test(value)) return "ar-EG";
  if (value === "en" || /^en(?:-|$)/i.test(value)) return "en-US";
  return value || "en-US";
}

export function formatInteger(value, languageOrLocale = "en") {
  if (value === null || value === undefined || value === "") return "0";
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  // Avoid displaying a negative zero for values that round to zero.
  const displayValue = Math.abs(numeric) < 0.5 ? 0 : numeric;
  return new Intl.NumberFormat(resolveNumberLocale(languageOrLocale), {
    useGrouping: true,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(displayValue);
}

export function formatPercent(value, languageOrLocale = "en") {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `${formatInteger(value, languageOrLocale)}%`;
}
