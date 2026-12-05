import { useRef } from "react";
import { CalendarDays, Search, X } from "lucide-react";

import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";

export default function HistoryFilters({
  search,
  setSearch,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
}) {
  const { t, lang } = useTranslate();
  const fromRef = useRef(null);
  const toRef = useRef(null);
  const hasFilters = Boolean(search || fromDate || toDate);

  const openPicker = (ref) => {
    if (ref.current?.showPicker) ref.current.showPicker();
    else ref.current?.focus();
  };

  const clearFilters = () => {
    setSearch("");
    setFromDate("");
    setToDate("");
  };

  const dateField = (label, value, setValue, ref) => (
    <label style={{ display: "grid", gap: 7, minWidth: 0 }}>
      <span style={{ color: theme.colors.textSecondary, fontSize: 11, fontWeight: 750 }}>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, height: 44, padding: "0 11px", border: `1px solid ${theme.colors.border}`, borderRadius: 11, background: theme.colors.background }}>
        <CalendarDays size={16} color={theme.colors.primary} style={{ flexShrink: 0, cursor: "pointer" }} onClick={() => openPicker(ref)} />
        <input
          ref={ref}
          type="date"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label={label}
          style={{ minWidth: 0, width: "100%", border: 0, outline: 0, background: "transparent", color: theme.colors.text, fontSize: 12, direction: lang === "ar" ? "rtl" : "ltr" }}
        />
      </span>
    </label>
  );

  return (
    <section
      className="purchase-history-filters"
      dir={lang === "ar" ? "rtl" : "ltr"}
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(220px, 1.5fr) repeat(2, minmax(150px, 1fr)) auto",
        alignItems: "end",
        gap: 12,
        padding: 15,
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 17,
        background: theme.colors.card,
        boxShadow: "0 7px 24px color-mix(in srgb, var(--aps-text) 3%, transparent)",
      }}
    >
      <label style={{ display: "grid", gap: 7, minWidth: 0 }}>
        <span style={{ color: theme.colors.textSecondary, fontSize: 11, fontWeight: 750 }}>{t("common.search")}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 9, height: 44, padding: "0 12px", border: `1px solid ${theme.colors.border}`, borderRadius: 11, background: theme.colors.background }}>
          <Search size={17} color={theme.colors.primary} style={{ flexShrink: 0 }} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("common.search")}
            aria-label={t("common.search")}
            style={{ minWidth: 0, width: "100%", border: 0, outline: 0, background: "transparent", color: theme.colors.text, fontSize: 13 }}
          />
        </span>
      </label>

      {dateField(t("common.from"), fromDate, setFromDate, fromRef)}
      {dateField(t("common.to"), toDate, setToDate, toRef)}

      <button
        type="button"
        onClick={clearFilters}
        disabled={!hasFilters}
        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, height: 44, padding: "0 13px", border: `1px solid ${theme.colors.border}`, borderRadius: 11, background: hasFilters ? theme.colors.cardSoft : "transparent", color: hasFilters ? theme.colors.text : theme.colors.textSecondary, fontSize: 12, fontWeight: 750, cursor: hasFilters ? "pointer" : "not-allowed", opacity: hasFilters ? 1 : 0.55, whiteSpace: "nowrap" }}
      >
        <X size={15} />
        {t("common.clear")}
      </button>

      <style>{`
        .purchase-history-filters input[type="date"]::-webkit-calendar-picker-indicator { cursor: pointer; }
        @media (max-width: 760px) {
          .purchase-history-filters { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .purchase-history-filters > label:first-child { grid-column: 1 / -1; }
          .purchase-history-filters > button { grid-column: 1 / -1; }
        }
      `}</style>
    </section>
  );
}
