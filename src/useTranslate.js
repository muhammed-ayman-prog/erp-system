import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useApp } from "./store/useApp";

// Locale dictionaries are separate dynamic chunks. Only the selected language
// is loaded, and a previous locale is never reused after the user switches languages.
const localeLoaders = {
  ar: () => import("./i18n/ar.js"),
  en: () => import("./i18n/en.js"),
};

const dictionaryCache = new Map();
const pendingLoads = new Map();
const subscribers = new Set();
let storeVersion = 0;
let hasInitialized = false;

function notifySubscribers() {
  storeVersion += 1;
  subscribers.forEach((subscriber) => subscriber());
}

function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

function getSnapshot() {
  return storeVersion;
}

function loadLocale(locale) {
  if (dictionaryCache.has(locale)) {
    return Promise.resolve(dictionaryCache.get(locale));
  }

  if (pendingLoads.has(locale)) {
    return pendingLoads.get(locale);
  }

  const loader = localeLoaders[locale] || localeLoaders.en;
  const promise = loader()
    .then((module) => {
      const dictionary = module.translations?.[locale] || module.translations?.en;
      if (!dictionary) {
        throw new Error(`The ${locale} translation dictionary is empty.`);
      }

      dictionaryCache.set(locale, dictionary);
      hasInitialized = true;
      notifySubscribers();
      return dictionary;
    })
    .catch((error) => {
      console.error(`Failed to load ${locale} translations:`, error);
      hasInitialized = true;
      notifySubscribers();
      return null;
    })
    .finally(() => {
      pendingLoads.delete(locale);
    });

  pendingLoads.set(locale, promise);
  return promise;
}

function readNestedValue(dictionary, key) {
  if (!dictionary) return undefined;

  const keys = key.split(".");
  let value = dictionary;

  for (const segment of keys) {
    value = value?.[segment];
  }

  // Preserve support for legacy flat keys stored inside translation sections.
  if (value === undefined) {
    for (const section in dictionary) {
      if (dictionary[section]?.[key] !== undefined) {
        return dictionary[section][key];
      }
    }
  }

  if (value !== undefined && typeof value === "object") {
    return value.title || key;
  }

  return value;
}

export const useTranslate = () => {
  const { lang: storedLang } = useApp();
  const lang = storedLang === "ar" ? "ar" : "en";
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void loadLocale(lang).then((dictionary) => {
      // Keep the interface usable if the selected locale cannot be fetched.
      if (!dictionary && lang !== "en") {
        void loadLocale("en");
      }
    });
  }, [lang]);

  const t = useCallback((key) => {
    const activeDictionary = dictionaryCache.get(lang);
    const value = readNestedValue(activeDictionary, key);
    if (value !== undefined) return value;

    if (!activeDictionary && key === "common.loading") {
      return lang === "ar" ? "جاري التحميل..." : "Loading...";
    }

    // Never silently fall back to English while Arabic is selected. This makes
    // any missed key obvious in development and keeps English out of the UI.
    if (lang === "ar") {
      if (import.meta.env?.DEV) {
        console.warn(`[i18n] Missing Arabic translation: ${key}`);
      }
      return activeDictionary ? "نص غير مترجم" : "جارٍ تحميل الترجمة...";
    }

    const englishDictionary = dictionaryCache.get("en");
    if (englishDictionary) {
      const fallback = readNestedValue(englishDictionary, key);
      if (fallback !== undefined) return fallback || key;
    }

    return key;
  }, [lang]);

  const tt = useCallback(
    (ar, en) => lang === "ar" ? ar : en,
    [lang]
  );

  return {
    t,
    tt,
    lang,
    ready: hasInitialized,
    languageReady: dictionaryCache.has(lang),
  };
};
