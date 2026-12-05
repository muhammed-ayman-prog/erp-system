import { formatInteger } from "../../../../utils/numberFormat";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Repeat2, User } from "lucide-react";

import AppCard from "../../../../components/ui/AppCard";
import AppBadge from "../../../../components/ui/AppBadge";

const asNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

function money(value, lang) {
  return formatInteger(asNumber(value), lang);
}

export default function ExchangeActivityCard({ exchange, formatDateTime, theme, t, lang = "en" }) {
  const settlement = exchange.settlement || {};
  const cashAmount = asNumber(settlement.cashAmount);
  const cashDirection = settlement.cashDirection || "none";
  const paymentMethod = String(settlement.method || settlement.paymentMethod || "cash").toLowerCase();
  const paymentMethodLabel = t(`common.${paymentMethod}`);
  const currency = t("common.currency");

  return (
    <AppCard
      bordered
      style={{ marginBottom: theme.spacing.lg, borderColor: theme.colors.primary }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 9, marginBottom: theme.spacing.md }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, color: theme.colors.primary, fontWeight: 800 }}>
          <Repeat2 size={16} />
          {t("invoices.exchangeHistoryTitle")} #{exchange.sequenceNumber || "-"}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: theme.colors.textSecondary, fontSize: 12 }}>
          <CalendarDays size={14} />
          {formatDateTime(exchange.createdAt)}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, color: theme.colors.textSecondary, fontSize: 12, marginBottom: theme.spacing.md }}>
        <User size={14} />
        {exchange.performedByName || "-"}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: theme.spacing.md }}>
        <div style={{ minWidth: 0, padding: 10, borderRadius: theme.radius.md, background: theme.colors.cardSoft }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: theme.colors.warning, fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
            <ArrowDownLeft size={15} /> {t("invoices.exchangeReturnedItems")}
          </div>
          {(exchange.returnedItems || []).map((item, index) => (
            <div key={`${item.sourceLineId || item.sourceItemIndex || index}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 6, marginTop: 6, borderTop: `1px solid ${theme.colors.border}`, fontSize: 11 }}>
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: "block", color: theme.colors.text }}>{item.productName || "-"}</strong>
                <span style={{ color: theme.colors.textSecondary }}>{formatInteger(item.quantity, lang)} · {[item.containerType, item.size].filter(Boolean).join(" / ")}</span>
              </span>
              <strong style={{ color: theme.colors.warning, whiteSpace: "nowrap" }}>{money(item.amount, lang)} {currency}</strong>
            </div>
          ))}
        </div>

        <div style={{ minWidth: 0, padding: 10, borderRadius: theme.radius.md, background: theme.colors.cardSoft }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: theme.colors.success, fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
            <ArrowUpRight size={15} /> {t("invoices.exchangeReplacementItems")}
          </div>
          {(exchange.replacementItems || []).map((item, index) => (
            <div key={item.saleLineId || index} style={{ display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 6, marginTop: 6, borderTop: `1px solid ${theme.colors.border}`, fontSize: 11 }}>
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: "block", color: theme.colors.text }}>{item.productName || "-"}</strong>
                <span style={{ color: theme.colors.textSecondary }}>{formatInteger(item.quantity, lang)} · {[item.containerType, item.size].filter(Boolean).join(" / ")}</span>
              </span>
              {asNumber(item.unitDiscount) > 0 && (
                <span style={{ color: theme.colors.textSecondary, whiteSpace: "nowrap" }}>{t("invoices.exchangeItemDiscount")}: {money(item.unitDiscount, lang)}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))", gap: 8, marginTop: theme.spacing.md }}>
        <SummaryCell label={t("invoices.exchangeReturnCredit")} value={`${money(exchange.returnAmount, lang)} ${currency}`} theme={theme} />
        <SummaryCell label={t("invoices.exchangeReplacementValue")} value={`${money(exchange.replacementAmount, lang)} ${currency}`} theme={theme} />
        <SummaryCell
          label={cashDirection === "in" ? t("invoices.exchangeCustomerPays") : cashDirection === "out" ? t("invoices.exchangeCashRefund") : t("invoices.exchangeNoCashDifference")}
          value={`${money(cashAmount, lang)} ${currency}`}
          theme={theme}
          valueColor={cashDirection === "in" ? theme.colors.success : cashDirection === "out" ? theme.colors.warning : theme.colors.text}
        />
        {cashDirection !== "none" && (
          <SummaryCell label={t("invoices.exchangeSettlementMethod")} value={paymentMethodLabel} theme={theme} />
        )}
      </div>

      {exchange.replacementInvoiceNumber && (
        <div style={{ marginTop: theme.spacing.md, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 11, color: theme.colors.textSecondary }}>
          <span>{t("invoices.exchangeReplacementInvoice")}: <strong style={{ color: theme.colors.text }}>{exchange.replacementInvoiceNumber}</strong></span>
          <AppBadge variant="primary">{t("invoices.exchange")}</AppBadge>
        </div>
      )}
    </AppCard>
  );
}

function SummaryCell({ label, value, valueColor, theme }) {
  return (
    <div style={{ minWidth: 0, padding: 10, borderRadius: theme.radius.md, background: theme.colors.background }}>
      <div style={{ fontSize: 10, color: theme.colors.textSecondary }}>{label}</div>
      <div style={{ marginTop: 4, fontSize: 12, fontWeight: 800, color: valueColor || theme.colors.text, direction: "ltr", overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}
