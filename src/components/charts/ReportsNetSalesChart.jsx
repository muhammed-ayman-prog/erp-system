import { formatInteger } from "../../utils/numberFormat";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ReportsNetSalesChart({ data, width, height, formatValue, locale = "en-US" }) {
  return (
    <AreaChart width={width} height={height} data={data} margin={{ top: 12, right: 8, left: -12, bottom: 0 }}>
      <defs>
        <linearGradient id="apsReportNetGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--aps-chart-1)" stopOpacity={0.24} />
          <stop offset="95%" stopColor="var(--aps-chart-1)" stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="var(--aps-border)" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
      <YAxis tickFormatter={(value) => formatInteger(value, locale)} tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
      <Tooltip formatter={formatValue} />
      <Area type="monotone" dataKey="netSales" stroke="var(--aps-chart-1)" fill="url(#apsReportNetGradient)" strokeWidth={2.5} />
    </AreaChart>
  );
}
