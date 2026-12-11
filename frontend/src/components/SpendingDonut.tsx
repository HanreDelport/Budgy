import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney } from "../lib/money";
import type { CategorySpending } from "../services/dashboard";

export default function SpendingDonut({ data }: { data: CategorySpending[] }) {
  // Recharts needs numbers; this is for drawing only, display values stay strings
  const chartData = data.map((d) => ({
    id: d.category_id ?? "none",
    name: d.name,
    value: Number(d.total),
    color: d.color,
    total: d.total,
  }));

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row">
      <div className="h-56 w-56 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="100%"
              stroke="none"
            >
              {chartData.map((d) => (
                <Cell key={d.id} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatMoney(String(value))}
              contentStyle={{
                backgroundColor: "var(--color-budgy-moss)",
                border: "none",
                borderRadius: "0.5rem",
              }}
              itemStyle={{ color: "var(--color-budgy-cream)" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full space-y-2 text-sm">
        {chartData.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: d.color }}
              />
              {d.name}
            </span>
            <span>{formatMoney(d.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}