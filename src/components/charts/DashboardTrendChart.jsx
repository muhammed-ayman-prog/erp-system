import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function TrendTooltip({ active, payload, label, locale, currency, labels, formatMoney }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="aps-exec-chart-tooltip">
      <strong>{label}</strong>
      {payload.filter((entry) => Number.isFinite(Number(entry.value))).map((entry) => (
        <div key={entry.dataKey}>
          <span><i style={{ background: entry.color }} />{labels[entry.dataKey] || entry.name}</span>
          <b>{formatMoney(entry.value, locale, currency)}</b>
        </div>
      ))}
    </div>
  );
}

export default function DashboardTrendChart({
  data,
  isMobile,
  locale,
  currency,
  labels,
  formatDate,
  formatMoney,
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: isMobile ? 2 : 10, left: isMobile ? -18 : 0, bottom: 0 }}>
        <defs>
          <linearGradient id="apsNetSalesGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--aps-primary)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--aps-primary)" stopOpacity={0.015} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--aps-border-light)" strokeDasharray="3 5" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(value) => formatDate(value, locale)}
          tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          minTickGap={26}
        />
        <YAxis
          tickFormatter={(value) => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value)}
          tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={isMobile ? 40 : 52}
        />
        <Tooltip content={<TrendTooltip locale={locale} currency={currency} labels={labels} formatMoney={formatMoney} />} />
        <Area type="monotone" dataKey="netSales" name="netSales" stroke="var(--aps-primary)" strokeWidth={2.7} fill="url(#apsNetSalesGradient)" activeDot={{ r: 4, strokeWidth: 0 }} />
        <Area type="monotone" dataKey="grossSales" name="grossSales" stroke="var(--aps-chart-2)" strokeWidth={1.8} fill="none" activeDot={{ r: 3, strokeWidth: 0 }} />
        <Area type="monotone" dataKey="returns" name="returns" stroke="var(--aps-danger)" strokeWidth={1.7} fill="none" activeDot={{ r: 3, strokeWidth: 0 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
