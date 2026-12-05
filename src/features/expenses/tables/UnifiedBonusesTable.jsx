import { useMemo, useState } from "react";
import { formatInteger } from "../../../utils/numberFormat";
import { CalendarDays, Pencil, Users, UserRound, Wallet, Ban, LockKeyhole } from "lucide-react";

import AppBadge from "../../../components/ui/AppBadge";
import AppButton from "../../../components/ui/AppButton";
import AppTable from "../../../components/ui/AppTable";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";
import { useAuth } from "../../../store/useAuth";
import { PERMISSIONS } from "../../../constants/permissions";
import { hasPermission, normalizeRole } from "../../../utils/permissions";
import { getRecordBusinessDate, businessDateKeyToUtcDate } from "../../../utils/businessDay";
import { mergeBonusTableRows, filterBonusTableRows } from "../utils/bonusTableRows.mjs";
import { isCancelledFinancialRecord } from "../utils/recordStatus.mjs";
import CancellationDetails from "../components/CancellationDetails";

function getOperationDate(record, lang) {
  const locale = lang === "ar" ? "ar-EG" : "en-GB";
  const key = getRecordBusinessDate(record, ["createdAt"]);
  const date = businessDateKeyToUtcDate(key);
  return date
    ? date.toLocaleDateString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "UTC",
      })
    : "-";
}

function sortValue(row, key) {
  switch (key) {
    case "type":
      return row.recordType;
    case "employee":
      return row.recordType === "branch" ? "" : row.employeeName;
    case "branch":
      return row.branchName || row.branchId || "";
    case "amount":
      return row.amount;
    case "date":
    default:
      return getRecordBusinessDate(row.record, ["createdAt"]);
  }
}

export default function UnifiedBonusesTable({
  employeeBonuses = [],
  branchDailyBonuses = [],
  branches = [],
  tableSort = { key: "date", direction: "desc" },
  handleTableSort = () => {},
  formatMoney,
  setEditingBonus,
  setEditEmployeeData,
  setEditAmount,
  setEditNote,
  onEditBranchDailyBonus,
  onDeleteEmployeeBonus,
  onDeleteBranchDailyBonus,
  deletingBonusId,
  deletingBranchDailyBonusId,
  isRecordDayOpen = () => false,
}) {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const canEdit = hasPermission(user, PERMISSIONS.EXPENSES_EDIT);
  const role = normalizeRole(user?.role);
  const canCancel = ["owner", "supervisor", "branch_manager"].includes(role);
  const [filter, setFilter] = useState("all");

  const branchNamesById = useMemo(
    () => new Map(
      (Array.isArray(branches) ? branches : [])
        .filter((branch) => branch?.id && typeof branch.name === "string" && branch.name.trim())
        .map((branch) => [branch.id, branch.name.trim()])
    ),
    [branches]
  );

  const allRows = useMemo(() => {
    const rows = mergeBonusTableRows(employeeBonuses, branchDailyBonuses);
    return rows.map((row) => ({
      ...row,
      branchName: branchNamesById.get(row.branchId) || row.record?.branchName || row.branchId || "-",
    }));
  }, [employeeBonuses, branchDailyBonuses, branchNamesById]);

  const visibleRows = useMemo(() => {
    const rows = filterBonusTableRows(allRows, filter);
    const direction = tableSort?.direction === "asc" ? 1 : -1;
    return [...rows].sort((left, right) => {
      const a = sortValue(left, tableSort?.key || "date");
      const b = sortValue(right, tableSort?.key || "date");
      if (typeof a === "number" && typeof b === "number") return (a - b) * direction;
      return String(a || "").localeCompare(String(b || ""), lang === "ar" ? "ar" : "en") * direction;
    });
  }, [allRows, filter, tableSort, lang]);

  const sortIcon = (key) => tableSort?.key === key
    ? (tableSort.direction === "asc" ? " ▲" : " ▼")
    : "";

  const columns = [
    { key: "type", title: t("expenses.bonusType") + sortIcon("type"), onClick: () => handleTableSort("type") },
    { key: "employee", title: t("employees.employee"), onClick: () => handleTableSort("employee") },
    { key: "branch", title: t("common.branch"), onClick: () => handleTableSort("branch") },
    { key: "amount", title: t("common.amount") + sortIcon("amount"), onClick: () => handleTableSort("amount") },
    { key: "note", title: t("common.note") },
    { key: "date", title: t("common.date") + sortIcon("date"), onClick: () => handleTableSort("date") },
    { key: "status", title: t("expenses.status"), width: 250 },
    { key: "actions", title: t("common.actions"), align: "center", width: 140 },
  ];

  const employeeCount = allRows.filter((row) => row.recordType === "employee").length;
  const branchCount = allRows.filter((row) => row.recordType === "branch").length;
  const filterButtonStyle = (active) => ({
    minHeight: 34,
    padding: "6px 12px",
    borderRadius: 9,
    border: active ? "1px solid var(--aps-primary, #8a3d0b)" : "1px solid var(--aps-border, #e7dfd5)",
    background: active ? "var(--aps-primary-soft, #f8eee5)" : "transparent",
    color: active ? "var(--aps-primary, #8a3d0b)" : "var(--aps-text-secondary, #667085)",
    font: "inherit",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  });

  return (
    <section style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <h3
        style={{
          margin: 0,
          color: theme.colors.text,
          fontSize: 16,
          fontWeight: 700,
        }}
      >
        {t("expenses.bonusHistoryTitle")}
      </h3>

      <div
        role="group"
        aria-label={t("expenses.bonusType")}
        style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
      >
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")} style={filterButtonStyle(filter === "all")}>
          {t("common.all")} ({formatInteger(allRows.length, lang)})
        </button>
        <button type="button" aria-pressed={filter === "employee"} onClick={() => setFilter("employee")} style={filterButtonStyle(filter === "employee")}>
          {t("expenses.employeeBonusType")} ({formatInteger(employeeCount, lang)})
        </button>
        <button type="button" aria-pressed={filter === "branch"} onClick={() => setFilter("branch")} style={filterButtonStyle(filter === "branch")}>
          {t("expenses.branchBonusType")} ({formatInteger(branchCount, lang)})
        </button>
      </div>

      <AppTable
        stickyHeader
        hover
        striped
        columns={columns}
        rows={visibleRows}
        emptyText={t("expenses.noBonuses")}
        renderCell={(row, col) => {
          switch (col.key) {
            case "type":
              return (
                <AppBadge
                  size="sm"
                  color={row.recordType === "employee" ? "success" : "warning"}
                  icon={row.recordType === "employee" ? <UserRound size={12} /> : <Users size={12} />}
                >
                  {row.recordType === "employee" ? t("expenses.employeeBonusType") : t("expenses.branchBonusType")}
                </AppBadge>
              );
            case "employee":
              return row.recordType === "employee"
                ? <AppBadge size="sm" color="success" icon={<UserRound size={12} />}>{row.employeeName || "-"}</AppBadge>
                : <span style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{t("expenses.sharedBranchIncentive")}</span>;
            case "branch":
              return <span>{row.branchName}</span>;
            case "amount":
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: theme.colors.success, whiteSpace: "nowrap" }}>
                  <Wallet size={15} />
                  {formatMoney(row.amount)} {t("common.currency")}
                </div>
              );
            case "note":
              return <span style={{ color: row.note ? theme.colors.text : theme.colors.textSecondary }}>{row.note || "-"}</span>;
            case "date":
              return (
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: theme.colors.textSecondary, whiteSpace: "nowrap" }}>
                  <CalendarDays size={15} />
                  {getOperationDate(row.record, lang)}
                </div>
              );
            case "status": {
              return isCancelledFinancialRecord(row.record)
                ? (
                  <div style={{ display: "grid", justifyItems: "start", gap: 2 }}>
                    <AppBadge size="sm" color="danger">{t("expenses.cancelledRecord")}</AppBadge>
                    <CancellationDetails record={row.record} lang={lang} />
                  </div>
                )
                : <AppBadge size="sm" color="success">{t("expenses.activeRecord")}</AppBadge>;
            }
            case "actions": {
              if (isCancelledFinancialRecord(row.record)) return null;
              if (!canEdit && !canCancel) return null;
              const dayState = isRecordDayOpen(row.record);
              const dayOpen = dayState === true;
              const statusReady = typeof dayState === "boolean";
              const disabled = !dayOpen;
              const isBranchRecord = row.recordType === "branch";
              const deleting = isBranchRecord
                ? deletingBranchDailyBonusId === row.record.id
                : deletingBonusId === row.record.id;
              const actionTitle = statusReady
                ? t("expenses.closedDayActionsDisabled")
                : t("expenses.businessDayStatusChecking");
              return (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  {canEdit && (
                    <AppButton
                      size="sm"
                      variant="secondary"
                      title={dayOpen ? t("common.edit") : actionTitle}
                      disabled={disabled}
                      leftIcon={<Pencil size={14} />}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (isBranchRecord) {
                          onEditBranchDailyBonus?.(row.record);
                          return;
                        }
                        setEditingBonus?.(row.record);
                        setEditEmployeeData?.({ id: row.record.employeeId, name: row.record.employeeName });
                        setEditAmount?.(row.record.amount || "");
                        setEditNote?.(row.record.note || "");
                      }}
                    />
                  )}
                  {canCancel && (
                    <AppButton
                      size="sm"
                      variant="danger"
                      title={dayOpen ? t("expenses.cancelRecord") : actionTitle}
                      disabled={disabled || Boolean(deletingBonusId || deletingBranchDailyBonusId)}
                      loading={deleting}
                      leftIcon={<Ban size={14} />}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (isBranchRecord) onDeleteBranchDailyBonus?.(row.record);
                        else onDeleteEmployeeBonus?.(row.record);
                      }}
                    >
                      {t("expenses.cancelRecord")}
                    </AppButton>
                  )}
                  {statusReady && !dayOpen && <span title={actionTitle} style={{ display: "inline-flex", color: theme.colors.textSecondary }}><LockKeyhole size={14} /></span>}
                </div>
              );
            }
            default:
              return row[col.key];
          }
        }}
      />
    </section>
  );
}
