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
  return translated && translated !== key
    ? translated
    : localizeUnknownValue(fallbackValue, t);
}
