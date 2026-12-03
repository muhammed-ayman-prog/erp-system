import { Pencil, CalendarDays, Tag, Wallet, Ban, LockKeyhole } from "lucide-react";

import AppBadge from "../../../components/ui/AppBadge";
import AppButton from "../../../components/ui/AppButton";
import AppTable from "../../../components/ui/AppTable";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";
import { useAuth } from "../../../store/useAuth";
import { PERMISSIONS } from "../../../constants/permissions";
import { hasPermission } from "../../../utils/permissions";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../utils/businessDay";
import { isCancelledFinancialRecord } from "../utils/recordStatus.mjs";
import CancellationDetails from "../components/CancellationDetails";

const getOperationDate = (row, lang) => {
  const locale = lang === "ar" ? "ar-EG" : "en-GB";
  const businessDate = getRecordBusinessDate(row, ["createdAt"]);
  const date = businessDateKeyToUtcDate(businessDate);
  return date
    ? date.toLocaleDateString(locale, { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" })
    : "-";
};

export default function ExpensesTable({
  tableSort,
  handleTableSort,
  filteredExpenses,
  branches = [],
  sortItems,
  formatMoney,
  setEditingExpense,
  setEditAmount,
  setEditNote,
  setEditCategory,
  setCustomCategory,
  onDeleteExpense,
  deletingExpenseId,
  isRecordDayOpen = () => false,
}) {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const canEdit = hasPermission(user, PERMISSIONS.EXPENSES_EDIT);
  const role = String(user?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const canCancel = ["owner", "supervisor", "branch_manager", "manager"].includes(role);

  const sortIcon = (key) => tableSort.key !== key ? "" : (tableSort.direction === "asc" ? " ▲" : " ▼");
  const columns = [
    { key: "amount", title: t("expenses.amount") + sortIcon("amount"), onClick: () => handleTableSort("amount") },
    { key: "category", title: t("expenses.category") + sortIcon("category"), onClick: () => handleTableSort("category") },
    { key: "note", title: t("expenses.note") },
    { key: "branch", title: t("common.branch") },
    { key: "date", title: t("common.date") + sortIcon("date"), onClick: () => handleTableSort("date") },
    { key: "status", title: t("expenses.status"), width: 250 },
    { key: "actions", title: t("common.actions"), align: "center", width: 140 },
  ];

  return (
    <AppTable
      stickyHeader hover striped columns={columns}
      rows={sortItems(filteredExpenses)}
      emptyText={t("expenses.noExpenses")}
      renderCell={(row, col) => {
        switch (col.key) {
          case "amount":
            return <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: theme.colors.danger, whiteSpace: "nowrap" }}><Wallet size={16} />{formatMoney(row.amount)} {t("common.currency")}</div>;
          case "category":
            return <AppBadge size="sm" color="primary" icon={<Tag size={12} />}>{row.category || "-"}</AppBadge>;
          case "note":
            return <span style={{ color: row.note ? theme.colors.text : theme.colors.textSecondary }}>{row.note || "-"}</span>;
          case "branch":
            return row.branchName || branches.find((branch) => branch.id === row.branchId)?.name || row.branchId || "-";
          case "date":
            return <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.textSecondary, whiteSpace: "nowrap" }}><CalendarDays size={15} />{getOperationDate(row, lang)}</div>;
          case "status": {
            return isCancelledFinancialRecord(row)
              ? (
                <div style={{ display: "grid", justifyItems: "start", gap: 2 }}>
                  <AppBadge size="sm" color="danger">{t("expenses.cancelledRecord")}</AppBadge>
                  <CancellationDetails record={row} lang={lang} />
                </div>
              )
              : <AppBadge size="sm" color="success">{t("expenses.activeRecord")}</AppBadge>;
          }
          case "actions": {
            if (isCancelledFinancialRecord(row)) return null;
            const allowedToAct = canEdit || canCancel;
            if (!allowedToAct) return null;
            const dayState = isRecordDayOpen(row);
            const dayOpen = dayState === true;
            const statusReady = typeof dayState === "boolean";
            const actionDisabled = !dayOpen;
            const title = statusReady ? t("expenses.closedDayActionsDisabled") : t("expenses.businessDayStatusChecking");
            return (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                {canEdit && <AppButton size="sm" variant="secondary" title={dayOpen ? t("common.edit") : title} disabled={actionDisabled} leftIcon={<Pencil size={14} />} onClick={(e) => { e.stopPropagation(); setEditingExpense(row); setCustomCategory(""); setEditAmount(row.amount || ""); setEditNote(row.note || ""); setEditCategory(row.category || ""); }} />}
                {canCancel && <AppButton size="sm" variant="danger" title={dayOpen ? t("expenses.cancelRecord") : title} disabled={actionDisabled || Boolean(deletingExpenseId)} loading={deletingExpenseId === row.id} leftIcon={<Ban size={14} />} onClick={(e) => { e.stopPropagation(); onDeleteExpense?.(row); }}>{t("expenses.cancelRecord")}</AppButton>}
                {statusReady && !dayOpen && <span title={title} style={{ display: "inline-flex", color: theme.colors.textSecondary }}><LockKeyhole size={14} /></span>}
              </div>
            );
          }
          default: return row[col.key];
        }
      }}
    />
  );
}
