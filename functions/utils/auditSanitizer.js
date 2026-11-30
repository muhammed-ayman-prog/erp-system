'use strict';

const MAX_STRING_LENGTH = 2000;
const MAX_COLLECTION_ITEMS = 50;
const MAX_DEPTH = 5;

const PRIVATE_FIELDS = new Set([
  'password',
  'passwd',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'apikey',
  'serviceaccountkey',
  'privatekey',
  'secret',
  'clientsecret',
  'clientcredential',
  'credentials',
  'authorization',
  'cookie',
  'setcookie',
  'cardnumber',
  'cvv',
  'cvc',
  'securitycode',
  'pin',
  'cost',
  'costprice',
  'unitcost',
  'totalcost',
  'oilcost',
  'oilcostperml',
  'containercost',
  'overheadcost',
  'profit',
  'totalprofit',
  'margin',
  'overallmargin',
]);

function normalizeFieldName(key) {
  return String(key || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function isPrivateFieldName(key) {
  const normalized = normalizeFieldName(key);
  return PRIVATE_FIELDS.has(normalized) ||
    /(cost|profit|margin)/i.test(normalized) ||
    /(password|passwd|token|secret|credential|privatekey|apikey|authorization|cookie)/i.test(normalized);
}

function isPhoneFieldName(key) {
  const normalized = normalizeFieldName(key);
  return normalized === 'tel' ||
    normalized.includes('phone') ||
    normalized.includes('mobile') ||
    normalized.includes('telephone') ||
    normalized.includes('whatsapp');
}

/**
 * Keep only the last four digits of phone-like fields.
 * The original formatting and country prefix are intentionally not retained.
 */
function maskPhoneNumber(value) {
  if (value === null || value === undefined || value === '') return value ?? null;

  if (Array.isArray(value)) {
    return value.slice(0, MAX_COLLECTION_ITEMS).map(maskPhoneNumber);
  }

  if (typeof value !== 'string' && typeof value !== 'number') {
    return '[masked]';
  }

  const digits = String(value).replace(/\D/g, '');
  if (digits.length <= 4) return '[masked]';
  return `••••${digits.slice(-4)}`;
}

/**
 * Recursively prepares values for audit storage.
 * - Removes private credentials and cost/profit/margin fields.
 * - Masks phone-like fields while preserving their last four digits.
 * - Bounds strings, arrays, object keys and recursion depth.
 * - Converts Date and Firestore Timestamp values to ISO strings.
 */
function sanitizeAuditValue(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return null;
  if (depth > MAX_DEPTH) return '[truncated]';

  if (typeof value === 'string') {
    return value.slice(0, MAX_STRING_LENGTH);
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'boolean') return value;

  if (typeof value === 'bigint') return value.toString();

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  // Firestore Timestamp instances expose toDate(). Avoid serializing their
  // internal implementation fields into an audit record.
  if (value && typeof value.toDate === 'function') {
    try {
      const date = value.toDate();
      return date instanceof Date && !Number.isNaN(date.getTime())
        ? date.toISOString()
        : null;
    } catch {
      return null;
    }
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) return '[circular]';
    seen.add(value);
    const result = value
      .slice(0, MAX_COLLECTION_ITEMS)
      .map((entry) => sanitizeAuditValue(entry, depth + 1, seen));
    seen.delete(value);
    return result;
  }

  if (typeof value === 'object') {
    if (seen.has(value)) return '[circular]';
    seen.add(value);

    const output = {};
    for (const [key, entry] of Object.entries(value).slice(0, MAX_COLLECTION_ITEMS)) {
      if (isPrivateFieldName(key)) continue;

      const safeKey = String(key).slice(0, 100);
      output[safeKey] = isPhoneFieldName(key)
        ? maskPhoneNumber(entry)
        : sanitizeAuditValue(entry, depth + 1, seen);
    }

    seen.delete(value);
    return output;
  }

  return String(value).slice(0, MAX_STRING_LENGTH);
}

module.exports = {
  isPhoneFieldName,
  isPrivateFieldName,
  maskPhoneNumber,
  sanitizeAuditValue,
};
