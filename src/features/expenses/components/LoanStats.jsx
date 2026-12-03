import {
  HandCoins,
  Users,
  FileText,
} from "lucide-react";

import AppStatCard from "../../../components/ui/AppStatCard";
import AppStatsGrid from "../../../components/ui/AppStatsGrid";
import { useTranslate } from "../../../useTranslate";
import { isActiveFinancialRecord } from "../utils/recordStatus.mjs";

export default function LoanStats({
  employeeLoans,
  formatMoney,
}) {
  const { t } = useTranslate();

  const activeLoans = employeeLoans.filter(isActiveFinancialRecord);
  const totalLoans = activeLoans.reduce(
    (sum, loan) => sum + (Number(loan.amount) || 0),
    0
  );

  const totalTransactions = activeLoans.length;

  const totalEmployees = new Set(activeLoans.map((loan) => loan.employeeName).filter(Boolean)).size;

  return (
    <AppStatsGrid>
      <AppStatCard
        title={t("expenses.totalLoans")}
        value={`${formatMoney(totalLoans)} ${t("common.currency")}`}
        icon={<HandCoins size={28} />}
        color="info"
      />

      <AppStatCard
        title={t("expenses.totalEmployees")}
        value={totalEmployees}
        icon={<Users size={28} />}
        color="primary"
      />

      <AppStatCard
        title={t("expenses.totalTransactions")}
        value={totalTransactions}
        icon={<FileText size={28} />}
        color="warning"
      />
    </AppStatsGrid>
  );
}