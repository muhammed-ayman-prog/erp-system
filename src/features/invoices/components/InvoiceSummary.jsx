import AppBadge from "../../../components/ui/AppBadge";
import AppCard from "../../../components/ui/AppCard";
import { theme } from "../../../theme";

import InvoiceInfoCards from "./InvoiceInfoCards";
import InvoiceItemsTable from "./InvoiceItemsTable";
import InvoiceTotalCard from "./InvoiceTotalCard";

export default function InvoiceSummary(props) {
  const {
    selectedInvoice,
    branchName,
    branchNameMap,
    t,
    lang,
    isFullyRefunded,
    netTotal,
    currentInvoiceValue,
    hasExchangeContext,
    getKey,
  } = props;

  const refunded = Number(selectedInvoice.refundedQty || 0);
  const refundedMl = Number(selectedInvoice.refundedMl || 0);
  const exchanged = Math.min(refunded, Number(selectedInvoice.exchangedQty || 0));
  const exchangedMl = Math.min(refundedMl, Number(selectedInvoice.exchangedMl || 0));
  const hasExchange = exchanged > 0 || exchangedMl > 0;
  const hasCashRefund = refunded - exchanged > 0 || refundedMl - exchangedMl > 0;

  const totalProducts =
    selectedInvoice.items
      ?.filter(
        (i) =>
          (i.containerType || "")
            .toLowerCase() !== "oil"
      )
      .reduce(
        (sum, i) => sum + i.qty,
        0
      ) || 0;

  const totalMl =
    selectedInvoice.items
      ?.filter(
        (i) =>
          (i.containerType || "")
            .toLowerCase() === "oil"
      )
      .reduce(
        (sum, i) =>
          sum + Number(i.selectedMl ?? (i.oilQty || 0) * (i.qty || 0)),
        0
      ) || 0;

  const fullyRefunded =
    isFullyRefunded(
      refunded,
      refundedMl,
      totalProducts,
      totalMl
    );

  const saleTypeVariant =
    selectedInvoice.saleType === "EXCHANGE_REPLACEMENT"
      ? "info"
      : selectedInvoice.saleType === "RETURN_RESALE"
        ? "warning"
        : selectedInvoice.saleType === "MIXED"
          ? "purple"
          : "success";

  const saleTypeText =
    selectedInvoice.saleType === "EXCHANGE_REPLACEMENT"
      ? t("invoices.exchangeReplacement")
      : selectedInvoice.saleType === "RETURN_RESALE"
        ? t("invoices.returnResale")
        : selectedInvoice.saleType === "MIXED"
          ? t("invoices.mixed")
          : t("invoices.sale");

  let statusVariant = "success";
  let statusText = t(
    "invoices.completed"
  );

  if (["cancelled", "canceled"].includes(String(selectedInvoice.status || "").toLowerCase())) {
    statusVariant = "gray";
    statusText = t(
      "invoices.cancelled"
    );
  } else if (hasExchange && hasCashRefund) {
    statusVariant = "warning";
    statusText = t("invoices.returnedAndExchanged");
  } else if (fullyRefunded && hasExchange) {
    statusVariant = "info";
    statusText = t("invoices.exchanged");
  } else if (fullyRefunded) {
    statusVariant = "danger";
    statusText = t("invoices.refunded");
  } else if (hasExchange) {
    statusVariant = "info";
    statusText = t("invoices.partiallyExchanged");
  } else if (hasCashRefund) {
    statusVariant = "warning";
    statusText = t("invoices.partialRefunded");
  }

  return (
    <AppCard
      padding="xl"
      hover
      style={{
        marginTop: theme.spacing.lg,
      }}
    >
      <InvoiceInfoCards
        selectedInvoice={selectedInvoice}
        t={t}
        lang={lang}
        branchName={branchName}
        branchNameMap={branchNameMap}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: theme.spacing.sm,
          marginBottom:
            theme.spacing.xl,
        }}
      >
        <AppBadge
          color={saleTypeVariant}
        >
          {saleTypeText}
        </AppBadge>

        <AppBadge
          color={statusVariant}
        >
          {statusText}
        </AppBadge>
      </div>

      <InvoiceTotalCard
        selectedInvoice={selectedInvoice}
        netTotal={netTotal}
        currentInvoiceValue={currentInvoiceValue}
        hasExchangeContext={hasExchangeContext}
        lang={lang}
      />

      <div
        style={{
          marginTop:
            theme.spacing.xxl,
          paddingTop:
            theme.spacing.xl,
          borderTop: `1px solid ${theme.colors.border}`,
        }}
      >
        <InvoiceItemsTable
          selectedInvoice={
            selectedInvoice
          }
          theme={theme}
          t={t}
          lang={lang}
          getKey={getKey}
        />
      </div>
    </AppCard>
  );
}