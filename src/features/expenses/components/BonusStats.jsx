
import {
  Gift,
  Users,
  FileText,
} from "lucide-react";

import AppStatCard from "../../../components/ui/AppStatCard";
import AppStatsGrid from "../../../components/ui/AppStatsGrid";
import { useTranslate } from "../../../useTranslate";
import { summarizeBonusRecords } from "../utils/bonusAnalytics.mjs";

export default function BonusStats({
  employeeBonuses,
  branchDailyBonuses = [],
  formatMoney,
}) {
  const { t } = useTranslate();

  // Use one canonical calculation for employee and branch bonuses.
  const bonusSummary = summarizeBonusRecords(
    employeeBonuses,
    branchDailyBonuses
  );

  return (
    <AppStatsGrid>
      <AppStatCard
        title={t("expenses.totalBonuses")}
        value={`${formatMoney(bonusSummary.amount)} ${t("common.currency")}`}
        icon={<Gift size={28} />}
        color="success"
      />

      <AppStatCard
        title={t("expenses.totalEmployees")}
        value={bonusSummary.employees}
        icon={<Users size={28} />}
        color="primary"
      />

      <AppStatCard
        title={t("expenses.totalTransactions")}
        value={bonusSummary.count}
        icon={<FileText size={28} />}
        color="warning"
      />
    </AppStatsGrid>
  );
}
