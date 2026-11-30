/**
 * User-facing unit and currency labels that follow the selected UI language.
 * Keep persisted values and business logic units (ML/PCS/EGP) unchanged.
 */
export const localeFor = (lang) => (lang === "ar" ? "ar-EG" : "en-US");
export const currencyLabel = (lang) => (lang === "ar" ? "ج.م" : "EGP");
export const volumeUnitLabel = (lang, { long = false } = {}) => (
  lang === "ar" ? (long ? "ملليلتر" : "مل") : (long ? "milliliters" : "ml")
);
export const pieceUnitLabel = (lang, { long = false } = {}) => (
  lang === "ar" ? "قطعة" : (long ? "pieces" : "pcs")
);
