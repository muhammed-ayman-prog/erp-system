'use strict';

/**
 * Read the money represented by one returns document.
 * New APS refund rows store the complete line amount in `amount` and the
 * compatibility `price` field. Existing rows with type=refund also store the
 * complete line amount in `price`; only unmarked legacy rows are unit-priced.
 */
function getReturnAmount(record) {
  if (!record || typeof record !== 'object') return 0;

  for (const field of ['amount', 'refundAmount', 'refundedAmount']) {
    const raw = record[field];
    if (raw !== undefined && raw !== null && raw !== '') {
      const parsed = Number(raw);
      return parsed;
    }
  }

  const rawPrice = record.price;
  if (rawPrice === undefined || rawPrice === null || rawPrice === '') return 0;
  const price = Number(rawPrice);
  if (!Number.isFinite(price)) return Number.NaN;

  const priceBasis = String(record.priceBasis || '').trim().toLowerCase();
  const type = String(record.type || '').trim().toLowerCase();
  const isLineTotal = priceBasis === 'line_total' || type === 'refund' || record.isInvoiceCancellation === true;
  if (isLineTotal) return price;

  const quantity = Number(record.quantity ?? 1);
  return price * quantity;
}

module.exports = { getReturnAmount };
