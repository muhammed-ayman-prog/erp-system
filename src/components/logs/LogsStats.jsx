import { formatInteger } from "../../utils/numberFormat";
import { AlertTriangle, CalendarDays, FileText } from "lucide-react";
import { useTranslate } from "../../useTranslate";

export default function LogsStats({
  totalLogs = 0,
  todayLogs = 0,
  failedLogs = 0,
}) {
  const { t, lang } = useTranslate();

  const cards = [
    { title: t("logs.totalLogs"), value: totalLogs, Icon: FileText, tone: "brand" },
    { title: t("logs.todayLogs"), value: todayLogs, Icon: CalendarDays, tone: "success" },
    { title: t("logs.failedLogs"), value: failedLogs, Icon: AlertTriangle, tone: "danger" },
  ];

  return (
    <div className="aps-logs-stats">
      {cards.map(({ title, value, Icon, tone }) => (
        <article className={`aps-logs-stat aps-logs-stat-${tone}`} key={title}>
          <span className="aps-logs-stat-icon" aria-hidden="true">
            <Icon size={19} strokeWidth={1.9} />
          </span>
          <div className="aps-logs-stat-copy">
            <span>{title}</span>
            <strong>{formatInteger(value, lang)}</strong>
          </div>
        </article>
      ))}
    </div>
  );
}
