import { CalendarClock, MessageSquareText, UserRound } from "lucide-react";

import { theme } from "../../../theme";

function toDate(value) {
  if (!value) return null;

  try {
    if (typeof value.toDate === "function") {
      const date = value.toDate();
      return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
    }
    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) ? value : null;
    }
    if (typeof value === "string" || typeof value === "number") {
      const date = new Date(value);
      return Number.isFinite(date.getTime()) ? date : null;
    }
  } catch {
    return null;
  }

  return null;
}

export default function CancellationDetails({ record, lang = "ar" }) {
  if (!record) return null;

  const isArabic = lang === "ar";
  const actor = String(record.cancelledByName || "").trim();
  const reason = String(record.cancellationReason || "").trim();
  const cancelledAt = toDate(record.cancelledAt);
  const locale = isArabic ? "ar-EG" : "en-GB";
  const formattedDate = cancelledAt
    ? cancelledAt.toLocaleString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      style={{
        display: "grid",
        gap: 4,
        marginTop: 6,
        maxWidth: 240,
        minWidth: 150,
        whiteSpace: "normal",
        overflowWrap: "anywhere",
        color: theme.colors.textSecondary,
        fontSize: 11,
        lineHeight: 1.5,
      }}
      dir={isArabic ? "rtl" : "ltr"}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 5 }}>
        <UserRound size={12} style={{ flex: "0 0 auto", marginTop: 2 }} />
        <span>
          {isArabic ? "ألغاه:" : "Cancelled by:"} {" "}
          <strong style={{ color: theme.colors.text, fontWeight: 700 }}>
            {actor || (isArabic ? "الاسم غير متاح" : "Name unavailable")}
          </strong>
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "flex-start", gap: 5 }}>
        <MessageSquareText size={12} style={{ flex: "0 0 auto", marginTop: 2 }} />
        <span>
          {isArabic ? "السبب:" : "Reason:"} {" "}
          <strong style={{ color: theme.colors.text, fontWeight: 600 }}>
            {reason || (isArabic ? "لم يُسجل سبب" : "No reason recorded")}
          </strong>
        </span>
      </div>

      {formattedDate && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 5 }}>
          <CalendarClock size={12} style={{ flex: "0 0 auto", marginTop: 2 }} />
          <span>
            {isArabic ? "تاريخ الإلغاء:" : "Cancelled at:"} {formattedDate}
          </span>
        </div>
      )}
    </div>
  );
}
