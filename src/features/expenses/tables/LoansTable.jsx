import { useMemo } from "react";
import { Pencil, CalendarDays, User, Wallet, Ban, LockKeyhole } from "lucide-react";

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

export default function LoansTable({
  employeeLoans = [], branches = [], sortItems, tableSort, handleTableSort, formatMoney,
  setEditingLoan, setEditEmployeeData, setEditAmount, setEditNote,
  onDeleteLoan, deletingLoanId, isRecordDayOpen = () => false,
}) {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const canEdit = hasPermission(user, PERMISSIONS.EXPENSES_EDIT);
  const role = String(user?.role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const canCancel = ["owner", "supervisor", "branch_manager", "manager"].includes(role);
  const branchNamesById = useMemo(() => new Map(
    (Array.isArray(branches) ? branches : [])
      .filter((branch) => branch?.id && typeof branch.name === "string" && branch.name.trim())
      .map((branch) => [branch.id, branch.name.trim()])
  ), [branches]);
  const sortIcon = (key) => tableSort.key !== key ? "" : (tableSort.direction === "asc" ? " ▲" : " ▼");
  const columns = [
    { key: "employee", title: t("employees.employee") + sortIcon("employee"), onClick: () => handleTableSort("employee") },
    { key: "branch", title: t("common.branch") },
    { key: "amount", title: t("common.amount") + sortIcon("amount"), onClick: () => handleTableSort("amount") },
    { key: "note", title: t("common.note") },
    { key: "date", title: t("common.date") + sortIcon("date"), onClick: () => handleTableSort("date") },
    { key: "status", title: t("expenses.status"), width: 250 },
    { key: "actions", title: t("common.actions"), align: "center", width: 140 },
  ];

  return (
    <AppTable stickyHeader hover striped columns={columns} rows={sortItems(employeeLoans)} emptyText={t("expenses.noLoans")} renderCell={(row, col) => {
      switch (col.key) {
        case "employee": return <AppBadge size="sm" color="warning" icon={<User size={12} />}>{row.employeeName}</AppBadge>;
        case "branch": {
          const stored = typeof row.branchName === "string" && row.branchName.trim() && row.branchName.trim() !== String(row.branchId || "") ? row.branchName.trim() : "";
          return branchNamesById.get(row.branchId) || stored || "-";
        }
        case "amount": return <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: theme.colors.warning, whiteSpace: "nowrap" }}><Wallet size={16} />{formatMoney(row.amount)} {t("common.currency")}</div>;
        case "note": return <span style={{ color: row.note ? theme.colors.text : theme.colors.textSecondary }}>{row.note || "-"}</span>;
        case "date": {
          const businessDate = getRecordBusinessDate(row, ["createdAt"]);
          const date = businessDateKeyToUtcDate(businessDate);
          return <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.textSecondary, whiteSpace: "nowrap" }}><CalendarDays size={15} />{date ? date.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" }) : "-"}</div>;
        }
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
          if (!canEdit && !canCancel) return null;
          const dayState = isRecordDayOpen(row);
          const dayOpen = dayState === true;
          const statusReady = typeof dayState === "boolean";
          const disabled = !dayOpen;
          const title = statusReady ? t("expenses.closedDayActionsDisabled") : t("expenses.businessDayStatusChecking");
          return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            {canEdit && <AppButton size="sm" variant="secondary" title={dayOpen ? t("common.edit") : title} disabled={disabled} leftIcon={<Pencil size={14} />} onClick={(e) => { e.stopPropagation(); setEditingLoan(row); setEditEmployeeData({ id: row.employeeId, name: row.employeeName }); setEditAmount(row.amount || ""); setEditNote(row.note || ""); }} />}
            {canCancel && <AppButton size="sm" variant="danger" title={dayOpen ? t("expenses.cancelRecord") : title} disabled={disabled || Boolean(deletingLoanId)} loading={deletingLoanId === row.id} leftIcon={<Ban size={14} />} onClick={(e) => { e.stopPropagation(); onDeleteLoan?.(row); }}>{t("expenses.cancelRecord")}</AppButton>}
            {statusReady && !dayOpen && <span title={title} style={{ display: "inline-flex", color: theme.colors.textSecondary }}><LockKeyhole size={14} /></span>}
          </div>;
        }
        default: return row[col.key];
      }
    }} />
  );
}
