import { useMemo } from "react";

import {
  Pencil,
  CalendarDays,
  User,
  Wallet,
} from "lucide-react";

import AppBadge from "../../../components/ui/AppBadge";
import AppButton from "../../../components/ui/AppButton";
import AppTable from "../../../components/ui/AppTable";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";
import { useAuth } from "../../../store/useAuth";
import { PERMISSIONS } from "../../../constants/permissions";
import { hasPermission } from "../../../utils/permissions";

const getOperationDate = (row, lang) => {
  const locale = lang === "ar" ? "ar-EG" : "en-GB";

  if (
    typeof row.businessDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.businessDate)
  ) {
    const [year, month, day] = row.businessDate.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }

  const value = row.createdAt;

  const date = value?.toDate
    ? value.toDate()
    : value?.seconds
      ? new Date(value.seconds * 1000)
      : value
        ? new Date(value)
        : null;

  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString(locale)
    : "-";
};

export default function BonusesTable({
  employeeBonuses,
  branches = [],
  tableSort,
  handleTableSort,
  sortItems,
  formatMoney,

  setEditingBonus,
  setEditEmployeeData,
  setEditAmount,
  setEditNote,
}) {
  const { t, lang } = useTranslate();
  const { user } = useAuth();
  const canEdit = hasPermission(user, PERMISSIONS.EXPENSES_EDIT);
  const branchNamesById = useMemo(
    () => new Map(
      (Array.isArray(branches) ? branches : [])
        .filter((branch) => branch?.id && typeof branch.name === "string" && branch.name.trim())
        .map((branch) => [branch.id, branch.name.trim()])
    ),
    [branches]
  );

  const sortIcon = (key) => {
    if (tableSort.key !== key) return "";

    return tableSort.direction === "asc" ? " ▲" : " ▼";
  };

  const columns = [
    {
      key: "employee",
      title: t("employees.employee") + sortIcon("employee"),
      onClick: () => handleTableSort("employee"),
    },
    { key: "branch", title: t("common.branch") },
    {
      key: "amount",
      title: t("common.amount") + sortIcon("amount"),
      onClick: () => handleTableSort("amount"),
    },
    {
      key: "note",
      title: t("common.note"),
    },
    {
      key: "date",
      title: t("common.date") + sortIcon("date"),
      onClick: () => handleTableSort("date"),
    },
    {
      key: "actions",
      title: t("common.actions"),
      align: "center",
      width: 70,
    },
  ];

  return (
    <AppTable
      stickyHeader
      hover
      striped
      columns={columns}
      rows={sortItems(employeeBonuses)}
      emptyText={t("expenses.noBonuses")}
      renderCell={(row, col) => {
        switch (col.key) {
          case "employee":
            return (
              <AppBadge
                size="sm"
                color="success"
                icon={<User size={12} />}
              >
                {row.employeeName}
              </AppBadge>
            );

          case "branch": {
            const storedBranchName =
              typeof row.branchName === "string" &&
              row.branchName.trim() &&
              row.branchName.trim() !== String(row.branchId || "")
                ? row.branchName.trim()
                : "";

            return branchNamesById.get(row.branchId) || storedBranchName || "-";
          }

          case "amount":
            return (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontWeight: 700,
                  color: theme.colors.success,
                  whiteSpace: "nowrap",
                }}
              >
                <Wallet size={16} />
                {formatMoney(row.amount)} EGP
              </div>
            );

          case "note":
            return (
              <span
                style={{
                  color: row.note
                    ? theme.colors.text
                    : theme.colors.textSecondary,
                }}
              >
                {row.note || "-"}
              </span>
            );

          case "date":
            return (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: theme.colors.textSecondary,
                  whiteSpace: "nowrap",
                }}
              >
                <CalendarDays size={15} />
                {getOperationDate(row, lang)}
              </div>
            );

          case "actions":
            return canEdit ? (
              <AppButton
                size="sm"
                variant="secondary"
                title={t("common.edit")}
                leftIcon={<Pencil size={15} />}
                onClick={(e) => {
                  e.stopPropagation();

                  setEditingBonus(row);

                  setEditEmployeeData({
                    id: row.employeeId,
                    name: row.employeeName,
                  });

                  setEditAmount(row.amount || "");
                  setEditNote(row.note || "");
                }}
              />
            ) : null;

          default:
            return row[col.key];
        }
      }}
    />
  );
}
