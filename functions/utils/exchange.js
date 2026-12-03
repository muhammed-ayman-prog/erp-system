'use strict';

const { createHash } = require('crypto');

const EXCHANGE_SCHEMA_VERSION = 1;
const EXCHANGE_PAYMENT_METHODS = new Set(['cash', 'visa', 'instapay']);

function asFiniteAmount(value, label) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    const error = new Error(`${label} must be a finite non-negative amount`);
    error.code = 'INVALID_EXCHANGE_AMOUNT';
    throw error;
  }
  return amount;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate the only cash movement an exchange should create.
 * The old item value is an internal exchange credit, not a cash refund.
 */
function calculateExchangeSettlement({ returnAmount, replacementAmount, method = 'cash' }) {
  const normalizedMethod = String(method || 'cash').trim().toLowerCase();
  if (!EXCHANGE_PAYMENT_METHODS.has(normalizedMethod)) {
    const error = new Error('Exchange settlement method must be cash, visa, or instapay');
    error.code = 'INVALID_EXCHANGE_PAYMENT_METHOD';
    throw error;
  }
  const returned = roundMoney(asFiniteAmount(returnAmount, 'Return amount'));
  const replacement = roundMoney(asFiniteAmount(replacementAmount, 'Replacement amount'));
  const difference = roundMoney(replacement - returned);

  return {
    returnAmount: returned,
    replacementAmount: replacement,
    differenceAmount: Math.abs(difference),
    settlementType: difference > 0 ? 'collect_cash' : difference < 0 ? 'refund_cash' : 'no_cash',
    cashAmount: Math.abs(difference),
    cashDirection: difference > 0 ? 'in' : difference < 0 ? 'out' : 'none',
    method: normalizedMethod,
  };
}

/**
 * Quantity still eligible to be returned/exchanged from a specific sale line.
 * Returns and exchanges both consume the original line's remaining quantity.
 */
function getRemainingExchangeableQuantity({ soldQuantity, returnedQuantity = 0, exchangedQuantity = 0 }) {
  const sold = asFiniteAmount(soldQuantity, 'Sold quantity');
  const returned = asFiniteAmount(returnedQuantity, 'Returned quantity');
  const exchanged = asFiniteAmount(exchangedQuantity, 'Previously exchanged quantity');

  if (returned + exchanged > sold + 0.000001) {
    const error = new Error('Returned and exchanged quantities exceed the sold quantity');
    error.code = 'EXCHANGE_QUANTITY_EXCEEDED';
    throw error;
  }

  return Math.max(0, sold - returned - exchanged);
}

/**
 * Client-generated request IDs must be stable across retries so the eventual
 * callable can use a deterministic Firestore operation document for replay
 * protection. No client-supplied financial values are trusted by this module.
 */
function validateExchangeRequestId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(value)) {
    const error = new Error('A valid exchange request ID is required');
    error.code = 'INVALID_EXCHANGE_REQUEST_ID';
    throw error;
  }
  return value;
}

/**
 * Claim a canonical invoice-line index after resolving the caller's selector.
 * This prevents duplicate selection of one source line when different client
 * selectors (for example lineId and legacy itemIndex) identify the same row.
 */
function claimUniqueExchangeSourceLine(sourceItemIndex, claimedIndexes) {
  if (!Number.isInteger(sourceItemIndex) || sourceItemIndex < 0 || !(claimedIndexes instanceof Set)) {
    const error = new Error('Invalid exchange source line selection');
    error.code = 'INVALID_EXCHANGE_SOURCE_LINE';
    throw error;
  }
  if (claimedIndexes.has(sourceItemIndex)) {
    const error = new Error('The same invoice line cannot be selected more than once in one exchange');
    error.code = 'DUPLICATE_EXCHANGE_SOURCE_LINE';
    throw error;
  }
  claimedIndexes.add(sourceItemIndex);
  return sourceItemIndex;
}

function stableNormalize(value) {
  if (Array.isArray(value)) return value.map(stableNormalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableNormalize(value[key])]));
  }
  return value;
}

/** Fingerprint the accepted request payload so a reused requestId cannot
 * silently replay a different exchange selection for the same invoice. */
function createExchangeRequestHash({ sourceInvoiceId, items, cart, employeeId, invoiceDiscount, settlementMethod }) {
  const normalized = stableNormalize({
    sourceInvoiceId,
    items,
    cart,
    employeeId: employeeId || null,
    invoiceDiscount: invoiceDiscount ?? 0,
    ...(settlementMethod ? { settlementMethod: String(settlementMethod).trim().toLowerCase() } : {}),
  });
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

module.exports = {
  EXCHANGE_SCHEMA_VERSION,
  EXCHANGE_PAYMENT_METHODS,
  calculateExchangeSettlement,
  getRemainingExchangeableQuantity,
  claimUniqueExchangeSourceLine,
  validateExchangeRequestId,
  createExchangeRequestHash,
};
