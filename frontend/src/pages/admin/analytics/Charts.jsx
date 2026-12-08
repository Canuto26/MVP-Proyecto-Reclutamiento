import { Inbox } from 'lucide-react'
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card.jsx'
import { MUTED, greenShade, percentOf, shadeMonoSeries } from './format.js'

function CleanTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  if (!row?.label || row.placeholder) return null
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
      <p className="m-0 text-xs text-[#64748B]">{row.label}</p>
      <p className="m-0 text-sm font-semibold tabular-nums text-[#1E293B]">{row.count}</p>
    </div>
  )
}

function axisTick(value) {
  const text = String(value)
  return text.length > 24 ? `${text.slice(0, 22)}…` : text
}

export function EmptyState({ label }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-8 text-center">
      <Inbox className="size-5 text-[#94A3B8]" aria-hidden="true" />
      <p className="m-0 text-sm text-[#64748B]">{label}</p>
    </div>
  )
}

export function ChartCard({ title, children, empty = false, emptyLabel = 'Sin registros en este corte.' }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{empty ? <EmptyState label={emptyLabel} /> : children}</CardContent>
    </Card>
  )
}

export function DonutChart({ items, total }) {
  const chartItems = total > 0 ? items : [{ label: '', count: 1, fill: '#E2E8F0', placeholder: true }]
  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <div className="relative h-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartItems}
              dataKey="count"
              nameKey="label"
              innerRadius="68%"
              outerRadius="92%"
              paddingAngle={total > 0 ? 2 : 0}
              stroke="#ffffff"
              strokeWidth={2}
            >
              {chartItems.map((item) => (
                <Cell key={item.label || 'vacio'} fill={item.fill} />
              ))}
            </Pie>
            {total > 0 ? <Tooltip content={<CleanTooltip />} /> : null}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums text-[#00592D]">{total}</span>
          <span className="text-xs text-[#64748B]">Total</span>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.fill }} />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="tabular-nums font-semibold text-[#1E293B]">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HorizontalBars({ items, scroll = false }) {
  const shaded = shadeMonoSeries(items)
  const height = Math.max(shaded.length * 36, 120)
  const chart = (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shaded} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={156}
            axisLine={false}
            tickLine={false}
            tickFormatter={axisTick}
            tick={{ fill: '#1E293B', fontSize: 12 }}
          />
          <Tooltip content={<CleanTooltip />} cursor={{ fill: '#F8FAFC' }} />
          <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={12} isAnimationActive={false}>
            {shaded.map((item) => (
              <Cell key={item.label} fill={item.fill || MUTED} />
            ))}
            <LabelList
              dataKey="count"
              position="right"
              className="fill-[#1E293B]"
              style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
  if (!scroll || shaded.length <= 7) return chart
  return <div className="max-h-[280px] overflow-y-auto pr-1">{chart}</div>
}

export function ColumnChart({ items }) {
  const shaded = shadeMonoSeries(items)
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shaded} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <XAxis
            dataKey="short"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={{ fill: '#64748B', fontSize: 12 }}
          />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={28} tick={{ fill: '#94A3B8', fontSize: 12 }} />
          <Tooltip content={<CleanTooltip />} cursor={{ fill: '#F8FAFC' }} />
          <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={36} isAnimationActive={false}>
            {shaded.map((item) => (
              <Cell key={item.label} fill={item.fill || '#00592D'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ProgressList({ items, total }) {
  const counts = items.map((item) => Number(item.count) || 0)
  const max = counts.length ? Math.max(...counts) : 0
  const min = counts.length ? Math.min(...counts) : 0
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {items.map((item) => {
        const count = Number(item.count) || 0
        const pct = percentOf(count, total)
        const amount = max === min ? 0 : (max - count) / (max - min)
        return (
          <li key={item.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span>{item.label}</span>
              <span className="tabular-nums font-semibold text-[#1E293B]">
                {item.count}
                <span className="ml-2 font-medium text-[#64748B]">{pct}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: greenShade(amount) }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
