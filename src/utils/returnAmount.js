/**
 * Returns the monetary value represented by one `returns` document.
 *
 * Current APS refund documents store the whole returned-line amount in `price`
 * (not a per-unit price). New documents also write `amount` and
 * `priceBasis: "line_total"` explicitly. Older `type: "refund"` documents
 * follow the same line-total convention. The quantity multiplier is retained
 * only for genuinely legacy records that have no line-total marker.
 */
export function getReturnAmount(record) {
  if (!record || typeof record !== "object") return 0;

  for (const field of ["amount", "refundAmount", "refundedAmount"]) {
    const raw = record[field];
    if (raw !== undefined && raw !== null && raw !== "") {
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    }
  }

  const rawPrice = record.price;
  if (rawPrice === undefined || rawPrice === null || rawPrice === "") return 0;

  const price = Number(rawPrice);
  if (!Number.isFinite(price)) return 0;

  const priceBasis = String(record.priceBasis || "").trim().toLowerCase();
  const type = String(record.type || "").trim().toLowerCase();
  const isLineTotal = priceBasis === "line_total" || type === "refund" || record.isInvoiceCancellation === true;
  if (isLineTotal) return Math.max(0, price);

  const quantity = Number(record.quantity ?? 1);
  return Math.max(0, price) * (Number.isFinite(quantity) && quantity > 0 ? quantity : 1);
}
