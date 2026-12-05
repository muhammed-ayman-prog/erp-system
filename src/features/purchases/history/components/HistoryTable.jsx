import { formatInteger } from "../../../../utils/numberFormat";
import { CalendarDays, ChevronLeft, ChevronRight, Eye, Package, Store, UserRound } from "lucide-react";

import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../../utils/businessDay";

function getPurchaseDate(purchase, locale) {
  const businessDate = getRecordBusinessDate(purchase, ["createdAt"]);
  const date = businessDateKeyToUtcDate(businessDate);
  if (date) {
    return date.toLocaleDateString(locale, {
      timeZone: "UTC",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  const timestamp = purchase.createdAt?.toDate?.() ||
    (purchase.createdAt?.seconds ? new Date(purchase.createdAt.seconds * 1000) : null);
  return timestamp
    ? timestamp.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" })
    : "—";
}

function getTotalQuantity(purchase) {
  return (purchase.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

export default function HistoryTable({ purchases = [], onSelectPurchase }) {
  const { t, lang } = useTranslate();
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const isRTL = lang === "ar";
  const DirectionIcon = isRTL ? ChevronLeft : ChevronRight;

  if (!purchases.length) return null;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div className="purchase-history-table-wrap" style={{ border: `1px solid ${theme.colors.border}`, borderRadius: 18, overflow: "hidden", background: theme.colors.card, boxShadow: "0 8px 28px color-mix(in srgb, var(--aps-text) 4%, transparent)" }}>
        <div className="purchase-history-table-scroll" style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: 760, borderCollapse: "collapse", textAlign: isRTL ? "right" : "left" }}>
            <thead>
              <tr style={{ background: theme.colors.cardSoft }}>
                {[t("stockEntry.invoice"), t("common.date"), t("common.branch"), t("stockEntry.items"), t("stockEntry.totalQuantity"), t("common.user"), t("common.status"), ""].map((label, index) => (
                  <th key={`${label}-${index}`} style={{ padding: "14px 15px", color: theme.colors.textSecondary, fontSize: 11, fontWeight: 850, whiteSpace: "nowrap", textAlign: index === 7 ? "center" : "inherit" }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => {
                const itemCount = (purchase.items || []).length;
                const quantity = getTotalQuantity(purchase);
                const shortId = String(purchase.id || "").slice(0, 9).toUpperCase();
                return (
                  <tr
                    key={purchase.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => onSelectPurchase?.(purchase)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectPurchase?.(purchase);
                      }
                    }}
                    className="purchase-history-row"
                    style={{ cursor: "pointer", borderTop: `1px solid ${theme.colors.border}`, transition: "background .16s ease" }}
                  >
                    <td style={{ padding: "15px", minWidth: 140 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", borderRadius: 11, background: theme.colors.primarySoft, color: theme.colors.primary, flexShrink: 0 }}><Package size={16} /></span>
                        <span style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", color: theme.colors.text, fontSize: 12, direction: "ltr", textAlign: isRTL ? "right" : "left" }}>#{shortId || "—"}</strong>
                          <span style={{ display: "block", marginTop: 3, color: theme.colors.textSecondary, fontSize: 10 }}>{t("stockEntry.purchaseInvoice")}</span>
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: "15px", color: theme.colors.text, fontSize: 12, whiteSpace: "nowrap" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CalendarDays size={13} color={theme.colors.textSecondary} />{getPurchaseDate(purchase, locale)}</span>
                    </td>
                    <td style={{ padding: "15px", color: theme.colors.text, fontSize: 12, whiteSpace: "nowrap" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Store size={13} color={theme.colors.textSecondary} />{purchase.branchName || purchase.branchId || "—"}</span>
                    </td>
                    <td style={{ padding: "15px", color: theme.colors.text, fontSize: 12, fontWeight: 750 }}>{formatInteger(itemCount, locale)}</td>
                    <td style={{ padding: "15px", color: theme.colors.primary, fontSize: 13, fontWeight: 900 }}>{formatInteger(quantity, locale)}</td>
                    <td style={{ padding: "15px", color: theme.colors.textSecondary, fontSize: 12, whiteSpace: "nowrap" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><UserRound size={13} />{purchase.userName || "—"}</span>
                    </td>
                    <td style={{ padding: "15px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, borderRadius: 99, padding: "5px 9px", whiteSpace: "nowrap", fontSize: 10, fontWeight: 850, color: purchase.undone ? "var(--aps-danger)" : "var(--aps-success)", background: purchase.undone ? "var(--aps-danger-soft)" : "var(--aps-success-soft)" }}>
                        {purchase.undone ? t("purchaseHistory.undone") : t("purchaseHistory.active")}
                      </span>
                    </td>
                    <td style={{ padding: "15px", textAlign: "center" }}>
                      <span style={{ width: 31, height: 31, borderRadius: 10, display: "inline-grid", placeItems: "center", background: theme.colors.cardSoft, color: theme.colors.primary }}><DirectionIcon size={16} /></span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="purchase-history-mobile-list" style={{ display: "none", gap: 10 }}>
        {purchases.map((purchase) => {
          const itemCount = (purchase.items || []).length;
          const quantity = getTotalQuantity(purchase);
          const shortId = String(purchase.id || "").slice(0, 9).toUpperCase();
          return (
            <button key={purchase.id} type="button" onClick={() => onSelectPurchase?.(purchase)} style={{ width: "100%", textAlign: "start", border: `1px solid ${theme.colors.border}`, borderRadius: 16, padding: 14, background: theme.colors.card, color: theme.colors.text, display: "grid", gap: 12, boxShadow: "0 6px 20px color-mix(in srgb, var(--aps-text) 4%, transparent)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                  <span style={{ width: 36, height: 36, display: "grid", placeItems: "center", borderRadius: 12, background: theme.colors.primarySoft, color: theme.colors.primary }}><Package size={17} /></span>
                  <span style={{ minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: 13, direction: "ltr", textAlign: isRTL ? "right" : "left" }}>#{shortId}</strong>
                    <span style={{ display: "block", color: theme.colors.textSecondary, fontSize: 10, marginTop: 3 }}>{getPurchaseDate(purchase, locale)}</span>
                  </span>
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, borderRadius: 99, padding: "5px 8px", fontSize: 10, fontWeight: 850, color: purchase.undone ? "var(--aps-danger)" : "var(--aps-success)", background: purchase.undone ? "var(--aps-danger-soft)" : "var(--aps-success-soft)" }}>{purchase.undone ? t("purchaseHistory.undone") : t("purchaseHistory.active")}</span>
              </div>
              <div style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{t("common.branch")}: <strong style={{ color: theme.colors.text }}>{purchase.branchName || purchase.branchId || "—"}</strong></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, paddingTop: 10, borderTop: `1px solid ${theme.colors.border}` }}>
                <div><span style={{ display: "block", fontSize: 10, color: theme.colors.textSecondary }}>{t("stockEntry.items")}</span><strong style={{ display: "block", marginTop: 4, fontSize: 14 }}>{formatInteger(itemCount, locale)}</strong></div>
                <div><span style={{ display: "block", fontSize: 10, color: theme.colors.textSecondary }}>{t("stockEntry.totalQuantity")}</span><strong style={{ display: "block", marginTop: 4, fontSize: 14, color: theme.colors.primary }}>{formatInteger(quantity, locale)}</strong></div>
                <div><span style={{ display: "block", fontSize: 10, color: theme.colors.textSecondary }}>{t("common.user")}</span><strong style={{ display: "block", marginTop: 4, fontSize: 11 }}>{purchase.userName || "—"}</strong></div>
              </div>
              <span style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 800, color: theme.colors.primary }}><Eye size={15} />{t("stockEntry.openInvoice")} <DirectionIcon size={15} /></span>
            </button>
          );
        })}
      </div>
      <style>{`
        .purchase-history-row:hover { background: color-mix(in srgb, var(--aps-primary) 5%, var(--aps-surface)) !important; }
        .purchase-history-row:focus-visible { outline: 2px solid var(--aps-primary); outline-offset: -2px; }
        @media(max-width: 760px) {
          .purchase-history-table-wrap { display: none !important; }
          .purchase-history-mobile-list { display: grid !important; }
        }
      `}</style>
    </section>
  );
}
