const toWesternDigits = (value) => String(value ?? "").replace(/[٠-٩۰-۹０-９]/g, (digit) => {
  const code = digit.charCodeAt(0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  if (code >= 0xff10 && code <= 0xff19) return String(code - 0xff10);
  return digit;
});

export const normalizeEgyptianPhone = (value) => {
  let digits = toWesternDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0020") && digits.length === 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 && /^(10|11|12|15)/.test(digits)) {
    digits = `0${digits}`;
  }

  return /^01[0125]\d{8}$/.test(digits) ? digits : "";
};

export const isValidEgyptianMobilePhone = (value) => Boolean(normalizeEgyptianPhone(value));
