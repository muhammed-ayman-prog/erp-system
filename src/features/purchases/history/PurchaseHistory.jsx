import { useCallback, useMemo, useState } from "react";
import { ClipboardList, History, Package, TrendingUp } from "lucide-react";

import PageHeader from "../../../components/ui/layout/PageHeader";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";
import usePurchaseHistory from "./hooks/usePurchaseHistory";
import HistoryFilters from "./components/HistoryFilters";
import HistoryTable from "./components/HistoryTable";
import PurchaseMovementTimeline from "./components/PurchaseMovementTimeline";
import PurchaseInvoiceModal from "./components/PurchaseInvoiceModal";

export default function PurchaseHistory() {
  const { t, lang } = useTranslate();
  const [activeView, setActiveView] = useState("history");
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const {
    loading,
    error,
    purchases,
    productsMap,
    search,
    setSearch,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
  } = usePurchaseHistory();

  const totalLines = useMemo(
    () => purchases.reduce((sum, purchase) => sum + (purchase.items || []).length, 0),
    [purchases]
  );
  const totalQuantity = useMemo(
    () => purchases.reduce((sum, purchase) => sum + (purchase.items || []).reduce((itemSum, item) => itemSum + Number(item.quantity || 0), 0), 0),
    [purchases]
  );
  const closeInvoice = useCallback(() => setSelectedPurchase(null), []);
  const updateSelectedPurchase = useCallback((updates) => {
    setSelectedPurchase((current) => current ? { ...current, ...updates } : current);
  }, []);

  const tabs = [
    { id: "history", label: t("stockEntry.history"), Icon: ClipboardList },
    { id: "timeline", label: t("purchaseMovement.timeline"), Icon: History },
  ];

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="purchase-history-page" style={{ display: "grid", gap: 18, minWidth: 0 }}>
      <PageHeader
        title={t("stockEntry.history")}
        subtitle={t("stockEntry.historySubtitle")}
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: 5, borderRadius: 14, background: theme.colors.cardSoft, border: `1px solid ${theme.colors.border}` }}>
          {tabs.map(({ id, label, Icon }) => {
            const selected = activeView === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveView(id)}
                style={{ minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "0 15px", border: 0, borderRadius: 10, background: selected ? theme.colors.card : "transparent", color: selected ? theme.colors.primary : theme.colors.textSecondary, boxShadow: selected ? theme.shadow.sm : "none", fontSize: 12, fontWeight: 800, cursor: "pointer", transition: "all .16s ease" }}
              >
                <Icon size={16} />{label}
              </button>
            );
          })}
        </div>
        {activeView === "history" && !loading && !error && (
          <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>{purchases.length.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")} {t("stockEntry.invoicesCount")}</span>
        )}
      </div>

      {activeView === "history" && (
        <>
          <HistoryFilters
            search={search}
            setSearch={setSearch}
            fromDate={fromDate}
            setFromDate={setFromDate}
            toDate={toDate}
            setToDate={setToDate}
          />

          <div className="purchase-history-stat-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
            <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: 15, border: `1px solid ${theme.colors.border}`, borderRadius: 15, background: theme.colors.card }}>
              <div style={{ width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0, borderRadius: 12, color: theme.colors.primary, background: theme.colors.primarySoft }}><ClipboardList size={19} /></div>
              <div style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 11, color: theme.colors.textSecondary }}>{t("stockEntry.invoicesCount")}</span><strong style={{ display: "block", marginTop: 4, color: theme.colors.text, fontSize: 20 }}>{purchases.length.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong></div>
            </div>
            <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: 15, border: `1px solid ${theme.colors.border}`, borderRadius: 15, background: theme.colors.card }}>
              <div style={{ width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0, borderRadius: 12, color: theme.colors.primary, background: theme.colors.primarySoft }}><Package size={19} /></div>
              <div style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 11, color: theme.colors.textSecondary }}>{t("stockEntry.items")}</span><strong style={{ display: "block", marginTop: 4, color: theme.colors.text, fontSize: 20 }}>{totalLines.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong></div>
            </div>
            <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: 15, border: `1px solid ${theme.colors.border}`, borderRadius: 15, background: theme.colors.card }}>
              <div style={{ width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0, borderRadius: 12, color: theme.colors.success, background: theme.colors.successSoft }}><TrendingUp size={19} /></div>
              <div style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 11, color: theme.colors.textSecondary }}>{t("stockEntry.totalQuantity")}</span><strong style={{ display: "block", marginTop: 4, color: theme.colors.success, fontSize: 20 }}>{totalQuantity.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</strong></div>
            </div>
          </div>

          {error && <div role="alert" style={{ padding: 14, borderRadius: 13, color: "var(--aps-danger)", background: "var(--aps-danger-soft)" }}>{t("purchaseMovement.historyError")}</div>}
          {loading && <div role="status" style={{ padding: 20, textAlign: "center", color: theme.colors.textSecondary }}>{t("common.loading")}</div>}
          {!loading && !error && purchases.length > 0 && (
            <HistoryTable
              purchases={purchases}
              onSelectPurchase={setSelectedPurchase}
            />
          )}
          {!loading && !error && purchases.length === 0 && (
            <div style={{ display: "grid", justifyItems: "center", gap: 8, padding: "42px 20px", border: `1px dashed ${theme.colors.border}`, borderRadius: 18, background: theme.colors.card }}>
              <span style={{ width: 50, height: 50, display: "grid", placeItems: "center", borderRadius: 16, background: theme.colors.cardSoft, color: theme.colors.primary }}><ClipboardList size={23} /></span>
              <strong style={{ color: theme.colors.text, fontSize: 14 }}>{t("purchaseHistory.noHistory")}</strong>
              <span style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{t("stockEntry.historyEmptyHint")}</span>
            </div>
          )}
        </>
      )}

      {activeView === "timeline" && <PurchaseMovementTimeline productsMap={productsMap} />}

      {selectedPurchase && (
        <PurchaseInvoiceModal
          purchase={selectedPurchase}
          productsMap={productsMap}
          onClose={closeInvoice}
          onPurchaseUpdated={updateSelectedPurchase}
        />
      )}

      <style>{`
        @media (max-width: 700px) {
          .purchase-history-stat-grid { grid-template-columns: 1fr !important; gap: 9px !important; }
          .purchase-history-page { gap: 14px !important; }
        }
      `}</style>
    </div>
  );
}
