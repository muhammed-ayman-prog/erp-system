/** Translate system fallback labels without changing user-entered names. */
export function localizeUnknownValue(value, t) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["", "unknown", "unknown action", "unknown module", "unknown value", "n/a"].includes(normalized)) {
    return t("common.unknown");
  }
  return value;
}

export function localizeTranslationKey(key, fallbackValue, t) {
  const translated = t(key);
  const isMissing = !translated
    || translated === key
    || translated === "نص غير مترجم"
    || translated === "Untranslated text";

  return isMissing
    ? localizeUnknownValue(fallbackValue, t)
    : translated;
}


// Translate only known system-generated labels. User-entered names remain untouched.
const SYSTEM_VALUE_TRANSLATIONS = {
  "branch daily target": "expenses.branchDailyTarget",
};

export function localizeSystemValue(value, t) {
  const normalized = String(value ?? "").trim().toLowerCase();
  const translationKey = SYSTEM_VALUE_TRANSLATIONS[normalized];

  if (translationKey) {
    const translated = t(translationKey);
    if (translated && translated !== translationKey) return translated;
  }

  return localizeUnknownValue(value, t);
}
