'use client';

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { humanize } from '@/lib/utils';

const PALETTE = ['#00C2FF', '#6366F1', '#16A34A', '#F59E0B', '#EF4444', '#14B8A6', '#A855F7', '#64748B'];
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--foreground)', fontSize: 12 };
const axis = { stroke: 'var(--muted-foreground)', fontSize: 11, tickLine: false, axisLine: false };

export function TrendChart({ data, x, y, label }: { data: Record<string, unknown>[]; x: string; y: string; label: string }) {
  if (!data.length) return <p className="py-16 text-center text-sm text-muted-foreground">No data for this period</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
        <defs>
          <linearGradient id={`g-${y}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#00C2FF" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#00C2FF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey={x} {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey={y} name={label} stroke="#00C2FF" strokeWidth={2} fill={`url(#g-${y})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Revenue by month, one bar series per currency (never summed across currencies). */
export function RevenueChart({ rows }: { rows: { month: string; currency: string; total: number }[] }) {
  if (!rows.length) return <p className="py-16 text-center text-sm text-muted-foreground">No captured payments yet</p>;
  const currencies = [...new Set(rows.map((r) => r.currency))];
  const months = [...new Set(rows.map((r) => r.month))].sort();
  const data = months.map((m) => ({ month: m, ...Object.fromEntries(currencies.map((c) => [c, rows.find((r) => r.month === m && r.currency === c)?.total ?? 0])) }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {currencies.map((c, i) => <Bar key={c} dataKey={c} fill={PALETTE[i % PALETTE.length]} radius={[6, 6, 0, 0]} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, nameKey, valueKey }: { data: Record<string, unknown>[]; nameKey: string; valueKey: string }) {
  if (!data.length) return <p className="py-16 text-center text-sm text-muted-foreground">No data</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data.map((d) => ({ ...d, [nameKey]: humanize(String(d[nameKey])) }))} dataKey={valueKey} nameKey={nameKey} innerRadius={55} outerRadius={85} paddingAngle={3} stroke="none">
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
