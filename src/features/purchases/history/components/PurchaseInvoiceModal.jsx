import { useEffect } from "react";
import { CheckCircle2, FileText, X } from "lucide-react";

import AppButton from "../../../../components/ui/AppButton";
import { theme } from "../../../../theme";
import { useTranslate } from "../../../../useTranslate";
import PurchaseDetails from "./PurchaseDetails";

export default function PurchaseInvoiceModal({ purchase, productsMap, onClose, onPurchaseUpdated }) {
  const { t, lang } = useTranslate();
  const isUndone = purchase?.undone === true;
  const shortId = String(purchase?.id || "").slice(0, 10).toUpperCase();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="purchase-invoice-overlay"
      dir={lang === "ar" ? "rtl" : "ltr"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
        background: "color-mix(in srgb, var(--aps-text) 48%, transparent)",
        backdropFilter: "blur(5px)",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("stockEntry.purchaseInvoice")}
        className="purchase-invoice-dialog"
        style={{
          width: "min(980px, calc(100vw - 36px))",
          maxHeight: "min(92dvh, 960px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: 22,
          border: `1px solid ${theme.colors.border}`,
          background: theme.colors.background,
          boxShadow: "0 28px 90px color-mix(in srgb, var(--aps-text) 28%, transparent)",
        }}
      >
        <header style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, padding: "17px 22px", borderBottom: `1px solid ${theme.colors.border}`, background: theme.colors.card }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div style={{ width: 44, height: 44, display: "grid", placeItems: "center", flexShrink: 0, borderRadius: 14, background: theme.colors.primarySoft, color: theme.colors.primary }}>
              <FileText size={21} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 900, color: theme.colors.text }}>{t("stockEntry.purchaseInvoice")}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 3 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textSecondary, direction: "ltr" }}>#{shortId}</span>
                <span style={{ width: 3, height: 3, borderRadius: 99, background: theme.colors.textSecondary }} />
                <span style={{ fontSize: 11, color: theme.colors.textSecondary }}>{purchase?.branchName || "—"}</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, fontWeight: 800, borderRadius: 99, padding: "4px 8px", background: isUndone ? "var(--aps-danger-soft)" : "var(--aps-success-soft)", color: isUndone ? "var(--aps-danger)" : "var(--aps-success)" }}>
                  <CheckCircle2 size={12} />
                  {t(isUndone ? "purchaseHistory.undone" : "purchaseHistory.active")}
                </span>
              </div>
            </div>
          </div>
          <AppButton variant="secondary" onClick={onClose} aria-label={lang === "ar" ? "إغلاق" : "Close"} style={{ width: 40, minWidth: 40, height: 40, padding: 0, flexShrink: 0 }}>
            <X size={19} />
          </AppButton>
        </header>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: 20, WebkitOverflowScrolling: "touch" }}>
          <PurchaseDetails
            purchase={purchase}
            productsMap={productsMap}
            onPurchaseUpdated={onPurchaseUpdated}
          />
        </div>
      </section>
      <style>{`
        @media (max-width: 700px) {
          .purchase-invoice-overlay { padding: 0 !important; align-items: stretch !important; }
          .purchase-invoice-dialog { width: 100% !important; height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important; border: 0 !important; }
        }
        @media (max-width: 560px) {
          .purchase-invoice-dialog > div:last-child { padding: 13px !important; }
          .purchase-invoice-meta-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
