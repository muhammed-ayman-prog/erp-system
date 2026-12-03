import { useApp } from "../store/useApp";
import {
  localizeNotificationError,
  localizeNotificationMessage,
} from "./notificationLocalization";

function getLanguage() {
  return useApp.getState()?.lang === "ar" ? "ar" : "en";
}

function localize(value) {
  const lang = getLanguage();
  if (value instanceof Error || (value && typeof value === "object" && typeof value.message === "string")) {
    return localizeNotificationError(value, lang);
  }
  return localizeNotificationMessage(String(value ?? ""), lang);
}

export function localizedAlert(message) {
  if (typeof window !== "undefined" && typeof window.alert === "function") {
    window.alert(localize(message));
  }
}

export function localizedConfirm(message) {
  if (typeof window === "undefined" || typeof window.confirm !== "function") {
    return false;
  }
  return window.confirm(localize(message));
}

export function localizedPrompt(message, defaultValue = "") {
  if (typeof window === "undefined" || typeof window.prompt !== "function") {
    return null;
  }
  return window.prompt(localize(message), defaultValue);
}
