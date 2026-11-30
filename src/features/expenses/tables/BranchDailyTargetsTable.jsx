import { useMemo } from "react";
import { CalendarDays, Pencil, Target, Wallet } from "lucide-react";
import AppBadge from "../../../components/ui/AppBadge";
import AppButton from "../../../components/ui/AppButton";
import AppTable from "../../../components/ui/AppTable";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";
import { useAuth } from "../../../store/useAuth";
import { PERMISSIONS } from "../../../constants/permissions";
import { hasPermission } from "../../../utils/permissions";
import { businessDateKeyToUtcDate, getRecordBusinessDate } from "../../../utils/businessDay";

const formatOperationDate = (record, lang) => {
  const key = getRecordBusinessDate(record, ["createdAt"]);
  const date = businessDateKeyToUtcDate(key);
  return date
    ? date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "UTC",
      })
    : "-";
};

export default function BranchDailyTargetsTable({
  targets = [],
  branches = [],
  formatMoney,
  onEdit,
}) {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const canEdit = hasPermission(user, PERMISSIONS.EXPENSES_EDIT);

  const branchNamesById = useMemo(
    () => new Map(
      branches
        .filter((branch) => branch?.id && typeof branch.name === "string")
        .map((branch) => [branch.id, branch.name])
    ),
    [branches]
  );

  const columns = [
    { key: "branch", title: t("common.branch") },
    { key: "amount", title: t("common.amount") },
    { key: "note", title: t("common.note") },
    { key: "date", title: t("expenses.operationDate") },
    ...(canEdit ? [{ key: "actions", title: t("common.actions"), align: "center", width: 76 }] : []),
  ];

  return (
    <div style={{ marginTop: 14 }}>
      <AppTable
        stickyHeader
        hover
        striped
        columns={columns}
        rows={targets}
        emptyText={t("expenses.noBranchDailyTargets")}
        renderCell={(row, column) => {
          switch (column.key) {
            case "branch":
              return (
                <AppBadge size="sm" color="info" icon={<Target size={12} />}>
                  {branchNamesById.get(row.branchId) || row.branchName || row.branchId || "-"}
                </AppBadge>
              );
            case "amount":
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.success, fontWeight: 700, whiteSpace: "nowrap" }}>
                  <Wallet size={16} />
                  {formatMoney(row.amount)} {t("common.currency")}
                </div>
              );
            case "note":
              return <span style={{ color: row.note ? theme.colors.text : theme.colors.textSecondary }}>{row.note || "-"}</span>;
            case "date":
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.textSecondary, whiteSpace: "nowrap" }}>
                  <CalendarDays size={15} />
                  {formatOperationDate(row, lang)}
                </div>
              );
            case "actions":
              return canEdit ? (
                <AppButton
                  size="sm"
                  variant="secondary"
                  title={t("common.edit")}
                  leftIcon={<Pencil size={15} />}
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit?.(row);
                  }}
                />
              ) : null;
            default:
              return row[column.key];
          }
        }}
      />
    </div>
  );
}
