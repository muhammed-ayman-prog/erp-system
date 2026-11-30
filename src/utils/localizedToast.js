import hotToast from "react-hot-toast";
import { useApp } from "../store/useApp";
import {
  localizeNotificationError,
  localizeNotificationMessage,
} from "./notificationLocalization";

function getLanguage() {
  return useApp.getState()?.lang === "ar" ? "ar" : "en";
}

function localizePayload(value, lang) {
  if (value instanceof Error || (value && typeof value === "object" && typeof value.message === "string")) {
    return localizeNotificationError(value, lang);
  }
  if (typeof value === "string") return localizeNotificationMessage(value, lang);
  return value;
}

function localizeOptions(options, lang) {
  if (!options || typeof options !== "object") return options;
  return {
    ...options,
    style: {
      direction: lang === "ar" ? "rtl" : "ltr",
      textAlign: lang === "ar" ? "right" : "left",
      ...options.style,
    },
  };
}

function localizedToast(message, options) {
  const lang = getLanguage();
  return hotToast(
    localizePayload(message, lang),
    localizeOptions(options, lang)
  );
}

for (const method of ["success", "error", "loading"]) {
  localizedToast[method] = (message, options) => {
    const lang = getLanguage();
    return hotToast[method](
      localizePayload(message, lang),
      localizeOptions(options, lang)
    );
  };
}

localizedToast.dismiss = (...args) => hotToast.dismiss(...args);
localizedToast.remove = (...args) => hotToast.remove(...args);
localizedToast.custom = (renderer, options) => {
  const lang = getLanguage();
  return hotToast.custom(renderer, localizeOptions(options, lang));
};
localizedToast.promise = (promise, messages, options) => {
  const lang = getLanguage();
  const localizedMessages = Object.fromEntries(
    Object.entries(messages || {}).map(([key, value]) => [
      key,
      typeof value === "function"
        ? (result) => localizePayload(value(result), getLanguage())
        : localizePayload(value, lang),
    ])
  );
  return hotToast.promise(promise, localizedMessages, localizeOptions(options, lang));
};

export default localizedToast;
