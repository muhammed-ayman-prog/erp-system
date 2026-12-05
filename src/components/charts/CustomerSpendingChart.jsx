import { formatInteger } from "../../utils/numberFormat";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function CustomerSpendingChart({ data, formatMoney, netLabel, locale = "en-US" }) {
  return (
    <ResponsiveContainer width="100%" height={235}>
      <LineChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--aps-border)" strokeDasharray="4 5" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(value) => formatInteger(value, locale)} tick={{ fill: "var(--aps-text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={55} />
        <Tooltip
          contentStyle={{ border: "1px solid var(--aps-border)", borderRadius: 12, background: "var(--aps-surface)", color: "var(--aps-text)", boxShadow: "var(--aps-shadow-md)" }}
          formatter={(value) => [formatMoney(value), netLabel]}
        />
        <Line type="monotone" dataKey="net" stroke="var(--aps-primary)" strokeWidth={2.7} dot={{ r: 3, fill: "var(--aps-surface)", stroke: "var(--aps-primary)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
