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
import { MUTED, greenShade, percentOf, placeMissingLast, shadeMonoSeries } from './format.js'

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

function wrapLabel(value, width) {
  const words = String(value ?? '').split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines = []
  let current = words[0]
  for (const word of words.slice(1)) {
    const next = `${current} ${word}`
    if (next.length <= width) current = next
    else {
      lines.push(current)
      current = word
    }
  }
  lines.push(current)
  if (lines.length <= 2) return lines
  return [lines[0], lines.slice(1).join(' ')]
}

function WrappedTick({ x, y, payload, width = 22, anchor = 'end' }) {
  const lines = wrapLabel(payload?.value, width)
  const start = lines.length > 1 ? -7 : 4
  return (
    <text x={x} y={y} textAnchor={anchor} fill="#475569" fontSize={12}>
      {lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x={x} dy={index === 0 ? start : 14}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

export function EmptyState({ label }) {
  return (
    <div className="chart-empty">
      <Inbox className="size-5" aria-hidden="true" />
      <p>{label}</p>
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
  const ordered = placeMissingLast(items)
  const chartItems = total > 0 ? ordered : [{ label: '', count: 1, fill: '#E2E8F0', placeholder: true }]
  return (
    <div className="donut-layout">
      <div className="donut-frame">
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
        <div className="donut-center">
          <span className="stat-figure">{total}</span>
          <span className="donut-caption">Total</span>
        </div>
      </div>
      <ul className="legend">
        {ordered.map((item) => (
          <li key={item.label}>
            <span className="legend-name">
              <span className="legend-swatch" style={{ background: item.fill }} />
              <span className="legend-label">{item.label}</span>
            </span>
            <span className="legend-count">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HorizontalBars({ items, scroll = false }) {
  const shaded = shadeMonoSeries(placeMissingLast(items))
  const height = Math.max(shaded.length * 48, 140)
  const chart = (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shaded} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={196}
            axisLine={false}
            tickLine={false}
            tick={<WrappedTick />}
          />
          <Tooltip content={<CleanTooltip />} cursor={{ fill: 'rgba(241, 245, 249, 0.8)' }} />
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
  const shaded = shadeMonoSeries(placeMissingLast(items))
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shaded} margin={{ top: 8, right: 8, bottom: 28, left: 0 }}>
          <XAxis
            dataKey="short"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={<WrappedTick width={14} anchor="middle" />}
          />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={28} tick={{ fill: '#94A3B8', fontSize: 12 }} />
          <Tooltip content={<CleanTooltip />} cursor={{ fill: 'rgba(241, 245, 249, 0.8)' }} />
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
    <ul className="meter-list">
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
