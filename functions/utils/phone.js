function toWesternDigits(value) {
  return String(value ?? "").replace(/[٠-٩۰-۹０-９]/g, (digit) => {
    const code = digit.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
    if (code >= 0xff10 && code <= 0xff19) return String(code - 0xff10);
    return digit;
  });
}

function digitsOnly(value) {
  return toWesternDigits(value).replace(/\D/g, "");
}

function toDigitScript(value, zeroCodePoint) {
  return String(value).replace(/\d/g, (digit) =>
    String.fromCodePoint(zeroCodePoint + Number(digit))
  );
}

function normalizeEgyptianPhone(value) {
  let digits = digitsOnly(value);

  if (digits.startsWith("0020") && digits.length === 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 && /^(10|11|12|15)/.test(digits)) {
    digits = `0${digits}`;
  }

  return /^01[0125]\d{8}$/.test(digits) ? digits : "";
}

function normalizeCustomerPhone(value) {
  const raw = String(value ?? "").trim();
  return normalizeEgyptianPhone(raw) || raw;
}

function buildPhoneSearchCandidates(value) {
  const raw = String(value ?? "").trim();
  const digits = digitsOnly(raw);
  const canonical = normalizeEgyptianPhone(raw);
  const candidates = new Set();

  for (const candidate of [raw, raw.replace(/\s+/g, ""), digits, canonical]) {
    if (candidate) candidates.add(candidate);
  }

  if (canonical) {
    const national = canonical.slice(1);
    const localPrefix = canonical.slice(0, 3);
    const localTail = canonical.slice(3);
    const international = `+20${national}`;
    const internationalDigits = `20${national}`;
    const international00 = `0020${national}`;

    for (const candidate of [
      `+20${national}`,
      internationalDigits,
      international00,
      national,
      `${localPrefix} ${localTail.slice(0, 4)} ${localTail.slice(4)}`,
      `${localPrefix}-${localTail.slice(0, 4)}-${localTail.slice(4)}`,
      `(${localPrefix}) ${localTail.slice(0, 4)}-${localTail.slice(4)}`,
      `+20 ${national.slice(0, 2)} ${national.slice(2, 6)} ${national.slice(6)}`,
      `+20-${national.slice(0, 2)}-${national.slice(2, 6)}-${national.slice(6)}`,
      `0020 ${national.slice(0, 2)} ${national.slice(2, 6)} ${national.slice(6)}`,
      toDigitScript(canonical, 0x0660),
      toDigitScript(canonical, 0x06f0),
      toDigitScript(international, 0x0660),
      toDigitScript(international, 0x06f0),
    ]) {
      if (candidate) candidates.add(candidate);
    }
  }

  // Firestore `in` queries support up to 30 comparison values.
  return [...candidates].slice(0, 30);
}

module.exports = {
  digitsOnly,
  normalizeEgyptianPhone,
  normalizeCustomerPhone,
  buildPhoneSearchCandidates,
};
