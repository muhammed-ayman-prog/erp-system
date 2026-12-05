import { formatInteger } from "../../../utils/numberFormat";
import { LockKeyhole, FileText, Wallet, Trash2, Package } from "lucide-react";
import PageHeader from "../../../components/ui/layout/PageHeader";
import AppButton from "../../../components/ui/AppButton";
import { useTranslate } from "../../../useTranslate";

export default function SalesHeader({
  selectedBranch,
  translateBranch,
  navigate,
  setShowReturned,
  returnedItems,
  t,
  canViewWaste
}) {
  const { tt, lang } = useTranslate();
  return (
    <PageHeader
      className="sales-page-header"
      title={t("navigation.sales")}

      subtitle={
        `${t("branches.title")}: ${
          selectedBranch
            ? translateBranch(selectedBranch)
            : "—"
        }`
      }

      actions={
        <>
        {/* Daily Closing */}
<AppButton
  className="sales-header-action"
  size="md"
  variant="success"
  leftIcon={<LockKeyhole size={16} />}
  onClick={() => navigate("/daily-closing")}
>
  {t("dailyClosing.title")}
</AppButton>
          {/* Invoices */}
          <AppButton
            className="sales-header-action"
            size="md"
            onClick={() =>
              navigate("/invoices")
            }
            leftIcon={<FileText size={16} />}
            variant="outlinePrimary"
          >
            {t("invoices.title")}
          </AppButton>
        

          {/* Expenses */}
          <AppButton
            className="sales-header-action"
            size="md"
            variant="secondary"
            onClick={() =>
              navigate("/expenses")
            }
            leftIcon={<Wallet size={16} />}
          >
            {tt("المصروفات", "Expenses")}
          </AppButton>

          {/* Waste */}
            {canViewWaste && (
              <AppButton
                className="sales-header-action"
                size="md"
                variant="secondary"
                onClick={() => navigate("/waste")}
                leftIcon={<Trash2 size={16} />}
              >
                {tt("الهدر", "Waste")}
              </AppButton>
            )}

          {/* Returned Items */}
          <AppButton
            className="sales-header-action sales-header-action-wide"
            size="md"
            variant="secondary"
            onClick={() =>
              setShowReturned(true)
            }
            leftIcon={<Package size={16} />}
          >
            {t("returns.title")}
            {" "}
            ({formatInteger(returnedItems.length, lang)})
          </AppButton>
        </>
      }

      style={{
        marginBottom: "16px"
      }}
    />
  );
}