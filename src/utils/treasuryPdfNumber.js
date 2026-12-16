const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Formats treasury amounts for PDF output using an explicit LTR number run.
 * Movement columns use a leading sign so + and - are always unambiguous in RTL reports.
 */
export function formatTreasuryPdfNumber(value, { signed = false, zeroAsDash = false } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";

  const normalized = Math.abs(amount) < 0.005 ? 0 : amount;
  if (normalized === 0 && zeroAsDash) return "—";

  const digits = numberFormatter.format(Math.abs(normalized));
  if (signed && normalized > 0) return `+${digits}`;
  if (normalized < 0) return `-${digits}`;
  return digits;
}
