import { formatInteger } from "../../../utils/numberFormat";
import InvoiceStatsSection from "./InvoiceStatsSection";
import { useTranslate } from "../../../useTranslate";
import { buildInvoiceFinancialSummary } from "../utils/invoiceFinancialSummary";

const PAYMENT_LABEL_KEYS = {
  cash: "common.cash",
  visa: "common.visa",
  instapay: "common.instapay",
};

export default function InvoiceCards({ totals, t }) {
  const { lang } = useTranslate();
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const summary = buildInvoiceFinancialSummary(totals);
  const formatNumber = (value) => formatInteger(value || 0, locale);
  const formatMoney = (value) =>
    `${formatNumber(value)} ${t("common.currency")}`;
  const formatSignedMoney = (value) =>
    `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatMoney(Math.abs(value))}`;

  const highlights = [
    {
      key: "salesTotal",
      label: t("sales.totalSales"),
      value: formatMoney(summary.highlights.salesTotal),
      tone: "sales",
    },
    {
      key: "refundTotal",
      label: t("returns.totalRefunds"),
      value: formatMoney(summary.highlights.refundTotal),
      tone: "refunds",
    },
    {
      key: "netRevenue",
      label: t("reports.netRevenue"),
      value: formatMoney(summary.highlights.netRevenue),
      tone: "net",
    },
    {
      key: "exchangeCount",
      label: t("invoices.exchangeCount"),
      value: formatNumber(summary.highlights.exchangeCount),
      tone: "exchanges",
    },
  ];

  const exchangeDetails = [
    {
      key: "returnCredit",
      label: t("invoices.exchangeReturnCreditTotal"),
      value: formatMoney(summary.exchange.returnCredit),
    },
    {
      key: "replacementValue",
      label: t("invoices.exchangeReplacementTotal"),
      value: formatMoney(summary.exchange.replacementValue),
    },
    {
      key: "collected",
      label: t("invoices.exchangeCashCollected"),
      value: formatMoney(summary.exchange.collected),
    },
    {
      key: "refunded",
      label: t("invoices.exchangeCashRefunded"),
      value: formatMoney(summary.exchange.refunded),
    },
    {
      key: "netDifference",
      label: t("invoices.exchangeNetDifference"),
      value: formatSignedMoney(summary.exchange.netDifference),
      emphasis: true,
    },
  ];

  return (
    <InvoiceStatsSection title={t("invoices.financialSummary")}>
      <div className="aps-invoice-financial-summary">
        <style>{`
          .aps-invoice-financial-summary { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
          .aps-invoice-financial-summary__highlights { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
          .aps-invoice-financial-summary__highlight { min-width: 0; padding: 14px 16px; border: 1px solid var(--aps-border, #e8e1d8); border-radius: 12px; background: var(--aps-surface-soft, #faf9f6); }
          .aps-invoice-financial-summary__label { display: block; color: var(--aps-muted, #77808d); font-size: 12px; line-height: 1.5; margin-bottom: 7px; }
          .aps-invoice-financial-summary__value { display: block; color: var(--aps-text, #202733); font-size: 20px; line-height: 1.35; font-weight: 750; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
          .aps-invoice-financial-summary__highlight--sales .aps-invoice-financial-summary__value,
          .aps-invoice-financial-summary__highlight--net .aps-invoice-financial-summary__value { color: var(--aps-success, #11864b); }
          .aps-invoice-financial-summary__highlight--refunds .aps-invoice-financial-summary__value { color: var(--aps-danger, #c9342b); }
          .aps-invoice-financial-summary__subheading { margin: 0 0 10px; color: var(--aps-text, #202733); font-size: 14px; font-weight: 700; }
          .aps-invoice-financial-summary__table-wrap { width: 100%; overflow-x: auto; border: 1px solid var(--aps-border, #e8e1d8); border-radius: 12px; }
          .aps-invoice-financial-summary__table { width: 100%; min-width: 720px; border-collapse: collapse; font-size: 12px; }
          .aps-invoice-financial-summary__table th,
          .aps-invoice-financial-summary__table td { padding: 11px 12px; text-align: start; white-space: nowrap; border-bottom: 1px solid var(--aps-border, #eee8df); font-variant-numeric: tabular-nums; }
          .aps-invoice-financial-summary__table thead th { color: var(--aps-muted, #77808d); background: var(--aps-surface-soft, #faf9f6); font-weight: 650; }
          .aps-invoice-financial-summary__table tbody tr:last-child td { border-bottom: 0; }
          .aps-invoice-financial-summary__table tfoot td { border-top: 1px solid var(--aps-border, #e8e1d8); border-bottom: 0; background: var(--aps-surface-soft, #faf9f6); font-weight: 750; }
          .aps-invoice-financial-summary__method { font-weight: 700; color: var(--aps-text, #202733); }
          .aps-invoice-financial-summary__number { color: var(--aps-text, #202733); }
          .aps-invoice-financial-summary__number--positive { color: var(--aps-success, #11864b); }
          .aps-invoice-financial-summary__number--negative { color: var(--aps-danger, #c9342b); }
          .aps-invoice-financial-summary__exchange { padding: 14px 16px; border: 1px solid var(--aps-border, #e8e1d8); border-radius: 12px; }
          .aps-invoice-financial-summary__exchange-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
          .aps-invoice-financial-summary__exchange-item { min-width: 0; }
          .aps-invoice-financial-summary__exchange-item .aps-invoice-financial-summary__label { margin-bottom: 5px; }
          .aps-invoice-financial-summary__exchange-item .aps-invoice-financial-summary__value { font-size: 14px; }
          .aps-invoice-financial-summary__note { margin: 9px 0 0; color: var(--aps-muted, #77808d); font-size: 11px; line-height: 1.6; }
          @media (max-width: 900px) {
            .aps-invoice-financial-summary__highlights { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .aps-invoice-financial-summary__exchange-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          }
          @media (max-width: 520px) {
            .aps-invoice-financial-summary { gap: 14px; }
            .aps-invoice-financial-summary__highlight { padding: 11px 12px; }
            .aps-invoice-financial-summary__value { font-size: 17px; }
            .aps-invoice-financial-summary__exchange-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          }
        `}</style>

        <div className="aps-invoice-financial-summary__highlights">
          {highlights.map((item) => (
            <div
              className={`aps-invoice-financial-summary__highlight aps-invoice-financial-summary__highlight--${item.tone}`}
              key={item.key}
            >
              <span className="aps-invoice-financial-summary__label">{item.label}</span>
              <strong className="aps-invoice-financial-summary__value">{item.value}</strong>
            </div>
          ))}
        </div>

        <section>
          <h4 className="aps-invoice-financial-summary__subheading">
            {t("invoices.paymentBreakdown")}
          </h4>
          <div className="aps-invoice-financial-summary__table-wrap">
            <table className="aps-invoice-financial-summary__table">
              <thead>
                <tr>
                  <th>{t("invoices.paymentMethod")}</th>
                  <th>{t("invoices.ordinarySales")}</th>
                  <th>{t("returns.totalRefunds")}</th>
                  <th>{t("invoices.exchangeCollectedByMethod")}</th>
                  <th>{t("invoices.exchangeRefundedByMethod")}</th>
                  <th>{t("reports.netRevenue")}</th>
                </tr>
              </thead>
              <tbody>
                {summary.paymentRows.map((row) => (
                  <tr key={row.method}>
                    <td className="aps-invoice-financial-summary__method">
                      {t(PAYMENT_LABEL_KEYS[row.method])}
                    </td>
                    <td className="aps-invoice-financial-summary__number">{formatMoney(row.ordinarySales)}</td>
                    <td className="aps-invoice-financial-summary__number">{formatMoney(row.ordinaryRefunds)}</td>
                    <td className="aps-invoice-financial-summary__number aps-invoice-financial-summary__number--positive">{formatMoney(row.exchangeCollected)}</td>
                    <td className="aps-invoice-financial-summary__number aps-invoice-financial-summary__number--negative">{formatMoney(row.exchangeRefunded)}</td>
                    <td className={`aps-invoice-financial-summary__number ${row.netMovement < 0 ? "aps-invoice-financial-summary__number--negative" : "aps-invoice-financial-summary__number--positive"}`}>
                      {formatSignedMoney(row.netMovement)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t("invoices.total")}</td>
                  <td>{formatMoney(summary.paymentTotals.ordinarySales)}</td>
                  <td>{formatMoney(summary.paymentTotals.ordinaryRefunds)}</td>
                  <td>{formatMoney(summary.paymentTotals.exchangeCollected)}</td>
                  <td>{formatMoney(summary.paymentTotals.exchangeRefunded)}</td>
                  <td>{formatSignedMoney(summary.paymentTotals.netMovement)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="aps-invoice-financial-summary__note">
            {t("invoices.paymentBreakdownNote")}
          </p>
        </section>

        <section className="aps-invoice-financial-summary__exchange">
          <h4 className="aps-invoice-financial-summary__subheading">
            {t("invoices.exchangeMerchandiseSummary")}
          </h4>
          <div className="aps-invoice-financial-summary__exchange-grid">
            {exchangeDetails.map((item) => (
              <div className="aps-invoice-financial-summary__exchange-item" key={item.key}>
                <span className="aps-invoice-financial-summary__label">{item.label}</span>
                <strong className={`aps-invoice-financial-summary__value ${item.emphasis ? (summary.exchange.netDifference < 0 ? "aps-invoice-financial-summary__number--negative" : "aps-invoice-financial-summary__number--positive") : ""}`}>
                  {item.value}
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </InvoiceStatsSection>
  );
}
