import AppButton from "../../../components/ui/AppButton";
import AppCard from "../../../components/ui/AppCard";
import { theme } from "../../../theme";

import InvoiceActivityTimeline from "./InvoiceActivityTimeline/InvoiceActivityTimeline";
import InvoiceActionsDropdown from "./InvoiceActionsDropdown";
import InvoiceHeader from "./InvoiceHeader";
import InvoiceSummary from "./InvoiceSummary";
import { getInvoiceAvailableReturnLines } from "../utils/exchangePreview";
import { getCurrentInvoiceChainValue } from "../utils/invoiceChainValue";

export default function InvoiceDetails(props) {
  const {
    selectedInvoice,

    isMobile,
    showDetails,
    setShowDetails,
    isFullyRefunded,

    t,
    lang,

    dropdownOpen,
    setDropdownOpen,

    cancelling,

    setRefundItems,
    setShowRefundPopup,
    setShowExchangePopup,
    canExchange,
    canReverse = false,
    setShowReverseModal,
    exchangeHistory,
    linkedInvoices,
    previousReturns,
    setAction,
    setShowConfirm,

    handlePrint,

    formatDateTime,
    formatDate,

    netTotal,

    groupedReturns,

    branchName,
    branchNameMap,

    getKey,
  } = props;

  const availableLines = getInvoiceAvailableReturnLines(
    selectedInvoice,
    previousReturns || [],
    getKey
  );
  const hasAvailableItems = availableLines.some((line) => line.availableQuantity > 0);
  const hasReturnActivity =
    (previousReturns || []).length > 0 ||
    (groupedReturns || []).length > 0 ||
    (exchangeHistory || []).length > 0 ||
    selectedInvoice?.hasRefund === true ||
    selectedInvoice?.hasExchange === true ||
    Number(selectedInvoice?.refundedQty || 0) > 0 ||
    Number(selectedInvoice?.refundedMl || 0) > 0 ||
    Number(selectedInvoice?.refundedAmount || 0) > 0 ||
    Number(selectedInvoice?.exchangedQty || 0) > 0 ||
    Number(selectedInvoice?.exchangedMl || 0) > 0 ||
    Number(selectedInvoice?.exchangedAmount || 0) > 0;
  const isExchangeReplacement = selectedInvoice?.saleType === "EXCHANGE_REPLACEMENT" || selectedInvoice?.isExchangeReplacement === true;
  // Keep visible actions aligned with cancelInvoice/partialRefund callable role guards.
  const canCancelInvoice = Boolean(canExchange) && !hasReturnActivity && !isExchangeReplacement;
  const canRefundInvoice = Boolean(canExchange) && hasAvailableItems;
  const canExchangeInvoice = Boolean(canExchange) && hasAvailableItems;
  const isFullyRefundedForReverse = Number(selectedInvoice?.total || 0) > 0 &&
    Number(selectedInvoice?.refundedAmount || selectedInvoice?.returnedTotal || 0) >= Number(selectedInvoice?.total || 0) - 0.01;
  const canReverseInvoice = Boolean(canReverse) &&
    selectedInvoice?.status === "completed" &&
    selectedInvoice?.hasRefund === true &&
    isFullyRefundedForReverse &&
    !isExchangeReplacement &&
    selectedInvoice?.hasExchange !== true;
  const hasExchangeContext =
    isExchangeReplacement ||
    (exchangeHistory || []).some((exchange) => String(exchange?.sourceInvoiceId || "") === String(selectedInvoice?.id || ""));
  const currentInvoiceValue = hasExchangeContext
    ? getCurrentInvoiceChainValue(selectedInvoice, exchangeHistory || [], linkedInvoices || {})
    : netTotal;

  return (
    <>
      {isMobile && (
        <AppButton
          fullWidth
          style={{
            marginBottom:
              theme.spacing.md,
          }}
          onClick={() =>
            setShowDetails(
              (prev) => !prev
            )
          }
        >
          {showDetails
            ? t("common.hide")
            : t("common.show")}
        </AppButton>
      )}

      {(!isMobile || showDetails) && (
        <AppCard
          id="invoice-print"
          className="invoice-print"
          padding="xl"
          style={{
            position: "relative",
          }}
        >
          <div
            style={{
              position: "relative",
            }}
          >
            <InvoiceHeader
              selectedInvoice={
                selectedInvoice
              }
              formatDateTime={
                formatDateTime
              }
              formatDate={formatDate}
              isMobile={isMobile}
              t={t}
              setDropdownOpen={
                setDropdownOpen
              }
            />

            <InvoiceActionsDropdown
              dropdownOpen={
                dropdownOpen
              }
              selectedInvoice={
                selectedInvoice
              }
              cancelling={
                cancelling
              }
              setRefundItems={
                setRefundItems
              }
              setShowRefundPopup={
                setShowRefundPopup
              }
              setShowExchangePopup={setShowExchangePopup}
              canRefund={canRefundInvoice}
              canExchange={canExchangeInvoice}
              canCancel={canCancelInvoice}
              canReverse={canReverseInvoice}
              setShowReverseModal={setShowReverseModal}
              setAction={setAction}
              setShowConfirm={
                setShowConfirm
              }
              handlePrint={
                handlePrint
              }
              setDropdownOpen={
                setDropdownOpen
              }
              theme={theme}
              t={t}
            />
          </div>

          <InvoiceSummary
            selectedInvoice={
              selectedInvoice
            }
            branchName={branchName}
            branchNameMap={
              branchNameMap
            }
            t={t}
            lang={lang}
            isFullyRefunded={
              isFullyRefunded
            }
            netTotal={netTotal}
            currentInvoiceValue={currentInvoiceValue}
            hasExchangeContext={hasExchangeContext}
            getKey={getKey}
          />

          <InvoiceActivityTimeline
            groupedReturns={
              groupedReturns
            }
            exchangeHistory={exchangeHistory}
            lang={lang}
            selectedInvoice={
              selectedInvoice
            }
            formatDateTime={
              formatDateTime
            }
            theme={theme}
            t={t}
          />
        </AppCard>
      )}
    </>
  );
}