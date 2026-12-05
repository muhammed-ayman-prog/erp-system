import { createPortal } from "react-dom";
import AsyncActionButton from "../../../components/ui/AsyncActionButton";
import AppButton from "../../../components/ui/AppButton";

export default function ReverseTransactionModal({
  open,
  invoice,
  reason,
  setReason,
  loading,
  onClose,
  onConfirm,
  theme,
  t,
  lang = "ar",
}) {
  if (!open || !invoice) return null;

  const label = (ar, en) => (lang === "ar" ? ar : en);
  const amount = Number(invoice.total || 0).toLocaleString(
    lang === "ar" ? "ar-EG" : "en-US"
  );

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "color-mix(in srgb, var(--aps-text) 55%, transparent)",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reverse-transaction-title"
        style={{
          width: "min(100%, 460px)",
          borderRadius: 16,
          padding: 22,
          background: theme.colors.card,
          color: theme.colors.text,
          boxShadow: "0 24px 70px color-mix(in srgb, var(--aps-text) 30%, transparent)",
        }}
      >
        <h3 id="reverse-transaction-title" style={{ margin: "0 0 8px" }}>
          {t("invoices.reverseTransaction")}
        </h3>
        <p style={{ color: theme.colors.textSecondary, fontSize: 13, lineHeight: 1.7, margin: "0 0 14px" }}>
          {t("invoices.reverseTransactionWarning")}
        </p>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: theme.colors.cardSoft,
            marginBottom: 14,
            fontSize: 13,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 5 }}>
            {invoice.invoiceNumber || invoice.id}
          </div>
          <div>{label("قيمة الفاتورة والمرتجع", "Invoice and refund amount")}: {amount} {t("common.currency")}</div>
          <div style={{ color: theme.colors.textSecondary, marginTop: 4 }}>
            {label("سيتم عكس البيع والمرتجع معًا، وليس إنشاء رد أموال جديد.", "The sale and its refund will be reversed together. No new payment will be issued.")}
          </div>
        </div>

        <label htmlFor="reverse-transaction-reason" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}>
          {t("invoices.reverseReason")}
        </label>
        <textarea
          id="reverse-transaction-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          maxLength={500}
          placeholder={t("invoices.reverseReasonPlaceholder")}
          disabled={loading}
          style={{
            boxSizing: "border-box",
            width: "100%",
            resize: "vertical",
            padding: 11,
            borderRadius: 10,
            border: `1px solid ${theme.colors.border}`,
            background: theme.colors.background,
            color: theme.colors.text,
            font: "inherit",
            marginBottom: 16,
          }}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <AppButton variant="secondary" disabled={loading} onClick={onClose}>
            {t("common.cancel")}
          </AppButton>
          <AsyncActionButton
            type="button"
            disabled={!reason.trim() || loading}
            onClick={onConfirm}
            style={{
              background: theme.colors.danger,
              color: "var(--aps-surface)",
              border: 0,
              padding: "9px 14px",
            }}
          >
            {loading ? label("جارٍ العكس...", "Reversing...") : t("invoices.confirmReverse")}
          </AsyncActionButton>
        </div>
      </section>
    </div>,
    document.body
  );
}
