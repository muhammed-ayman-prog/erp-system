import { createPortal } from "react-dom";
import { localizeNotificationError, localizeNotificationMessage } from "../utils/notificationLocalization";

export default function AppToast({
  mounted,
  showToast,
  toastText,
  lang,
  theme
}) {

  if (!mounted || !showToast) {
    return null;
  }

  return createPortal(

    <div
      style={{
        position: "fixed",

        bottom: "30px",

        left: "50%",

        direction:
          lang === "ar"
            ? "rtl"
            : "ltr",

        textAlign:
          lang === "ar"
            ? "right"
            : "left",

        transform:
          "translateX(-50%)",

        background:
          theme.colors.primary,

        padding: "12px 20px",

        borderRadius: "12px",

        color: "var(--aps-surface)",

        fontSize: "14px",

        boxShadow:
          "0 10px 30px color-mix(in srgb, var(--aps-text) 40%, transparent)",

        border:
          "1px solid color-mix(in srgb, var(--aps-surface) 20%, transparent)",

        zIndex: 9999,

        animation:
          "fadeSlide 0.3s ease"
      }}
    >

      {toastText instanceof Error || (toastText && typeof toastText === "object" && typeof toastText.message === "string")
            ? localizeNotificationError(toastText, lang)
            : localizeNotificationMessage(toastText, lang)}

    </div>,

    document.body
  );
}