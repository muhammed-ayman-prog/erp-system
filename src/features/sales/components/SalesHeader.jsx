import { LockKeyhole, FileText, Wallet, Trash2, Package } from "lucide-react";
import PageHeader from "../../../components/ui/layout/PageHeader";
import AppButton from "../../../components/ui/AppButton";

export default function SalesHeader({
  selectedBranch,
  translateBranch,
  navigate,
  setShowReturned,
  returnedItems,
  t,
  canViewWaste
}) {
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
            المصروفات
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
                الهدر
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
            ({returnedItems.length})
          </AppButton>
        </>
      }

      style={{
        marginBottom: "16px"
      }}
    />
  );
}