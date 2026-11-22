
import { useCallback } from "react";
import { useApp } from "./store/useApp";
import { translations } from "./i18n";

export const useTranslate = () => {
  const { lang } = useApp();

  const t = useCallback((key) => {
    const keys = key.split(".");
    let value = translations[lang];

    // Nested translation keys
    for (const k of keys) {
      value = value?.[k];
    }

    // Fallback to old flat keys
    if (value === undefined) {
      for (const section in translations[lang]) {
        if (translations[lang][section]?.[key] !== undefined) {
          return translations[lang][section][key];
        }
      }
    }

    // Return title for object translations
    if (value !== undefined && typeof value === "object") {
      return value.title || key;
    }

    // English fallback
    if (value === undefined) {
      let fallback = translations.en;

      for (const k of keys) {
        fallback = fallback?.[k];
      }

      return fallback || key;
    }

    return value;
  }, [lang]);

  const tt = useCallback(
    (ar, en) => lang === "ar" ? ar : en,
    [lang]
  );

  return {
    t,
    tt,
    lang,
  };
};
