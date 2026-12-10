import { Search } from "lucide-react";

import AppFilterBar from "../../../components/ui/AppFilterBar";
import AppFormField from "../../../components/ui/AppFormField";
import AppInput from "../../../components/ui/AppInput";
import AppSelect from "../../../components/ui/AppSelect";
import AppButton from "../../../components/ui/AppButton";
import { getInvoiceDatePresetRanges } from "../utils/invoiceDatePresets.js";

export default function InvoiceFilters(props) {
  const {
    fromDate,
    setFromDate,

    toDate,
    setToDate,

    search,
    setSearch,

    paymentFilter,
    setPaymentFilter,

    selectedSeller,
    setSelectedSeller,

    sellers,

    invoiceStatusFilter,
    setInvoiceStatusFilter,

    showBranchFilter,
    branchFilter,
    setBranchFilter,
    branches,

    t,
    tt,
    lang,
  } = props;

  const datePresets = getInvoiceDatePresetRanges();
  const presetLabels = {
    today: tt("اليوم", "Today"),
    yesterday: tt("أمس", "Yesterday"),
    last7Days: tt("آخر 7 أيام", "Last 7 days"),
    last30Days: tt("آخر 30 يوم", "Last 30 days"),
    thisMonth: tt("هذا الشهر", "This month"),
    lastMonth: tt("الشهر الماضي", "Last month"),
  };

  return (
    <AppFilterBar>
      <div
        dir={lang === "ar" ? "rtl" : "ltr"}
        style={{
          gridColumn: "1 / -1",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "flex-start",
          gap: 8,
          width: "100%",
        }}
        aria-label={tt("اختصارات الفترة", "Date range shortcuts")}
      >
        {datePresets.map((preset) => {
          const isActive =
            fromDate === preset.fromDate && toDate === preset.toDate;

          return (
            <AppButton
              key={preset.key}
              type="button"
              size="sm"
              variant={isActive ? "outlinePrimary" : "secondary"}
              aria-pressed={isActive}
              onClick={() => {
                setFromDate(preset.fromDate);
                setToDate(preset.toDate);
              }}
              style={{
                minHeight: 36,
                padding: "8px 14px",
                borderRadius: 11,
                fontSize: 12,
                boxShadow: isActive ? "0 2px 8px color-mix(in srgb, var(--aps-primary) 10%, transparent)" : "none",
              }}
            >
              {presetLabels[preset.key]}
            </AppButton>
          );
        })}
      </div>
      <AppFormField
        label={tt("بحث في الفواتير والأصناف", "Search invoices and items")}
        style={{
          gridColumn: "1 / -1",
        }}
      >
        <AppInput
          value={search}
          startIcon={<Search size={18} />}
          placeholder={tt(
            "رقم الفاتورة أو اسم المنتج أو نوعه أو الزيت المباع...",
            "Invoice number, product, product type, or sold oil..."
          )}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />
      </AppFormField>

      <AppFormField
        label={t("common.from")}
      >
        <AppInput
          type="date"
          value={fromDate}
          onChange={(e) =>
            setFromDate(e.target.value)
          }
        />
      </AppFormField>

      <AppFormField
        label={t("common.to")}
      >
        <AppInput
          type="date"
          value={toDate}
          onChange={(e) =>
            setToDate(e.target.value)
          }
        />
      </AppFormField>

      {showBranchFilter && (
        <AppFormField
          label={t("branches.branch")}
        >
          <AppSelect
            value={branchFilter}
            onChange={(e) =>
              setBranchFilter(
                e.target.value
              )
            }
          >
            <option value="all">
              {t("common.all")}
            </option>

            {branches.map((branch) => (
              <option
                key={branch.id}
                value={branch.id}
              >
                {branch.name}
              </option>
            ))}
          </AppSelect>
        </AppFormField>
      )}

      <AppFormField
        label={t("common.status")}
      >
        <AppSelect
          value={invoiceStatusFilter}
          onChange={(e) =>
            setInvoiceStatusFilter(
              e.target.value
            )
          }
        >
          <option value="all">
            {t("common.all")}
          </option>

          <option value="completed">
            {t("invoices.completed")}
          </option>

          <option value="partial">
            {t("invoices.partialReturnStatus")}
          </option>

          <option value="refunded">
            {t("invoices.refunded")}
          </option>

          <option value="exchanged">
            {t("invoices.exchanged")}
          </option>

          <option value="cancelled">
            {t("invoices.cancelled")}
          </option>
        </AppSelect>
      </AppFormField>

      <AppFormField
        label={t("users.sales")}
      >
        <AppSelect
          value={selectedSeller}
          onChange={(e) =>
            setSelectedSeller(e.target.value)
          }
        >
          <option value="all">
            {t("common.all")}
          </option>

          {sellers.map((seller) => (
            <option
              key={seller}
              value={seller}
            >
              {seller}
            </option>
          ))}
        </AppSelect>
      </AppFormField>

      <AppFormField
        label={t("payment.method")}
      >
        <AppSelect
          value={paymentFilter}
          onChange={(e) =>
            setPaymentFilter(e.target.value)
          }
        >
          <option value="all">
            {t("common.all")}
          </option>

          <option value="cash">
            {t("common.cash")}
          </option>

          <option value="visa">
            {t("common.visa")}
          </option>

          <option value="instapay">
            {t("common.instapay")}
          </option>

          <option value="exchange">
            {t("payment.exchange")}
          </option>
        </AppSelect>
      </AppFormField>
    </AppFilterBar>
  );
}