import { formatInteger } from "../../utils/numberFormat";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ReportsHourlyChart({ data, width, height, formatValue, locale = "en-US" }) {
  return (
    <BarChart width={width} height={height} data={data} margin={{ top: 12, right: 8, left: -12, bottom: 0 }}>
      <CartesianGrid stroke="var(--aps-border)" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="label" tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} interval={1} />
      <YAxis tickFormatter={(value) => formatInteger(value, locale)} tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
      <Tooltip formatter={formatValue} />
      <Bar dataKey="sales" fill="var(--aps-chart-2)" radius={[5, 5, 0, 0]} />
    </BarChart>
  );
}
