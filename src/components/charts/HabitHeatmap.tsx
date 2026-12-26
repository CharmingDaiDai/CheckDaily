import { useEffect, useRef } from 'react'
import { ResponsiveCalendar } from '@nivo/calendar'
import type { CalendarDatum } from '@/types'

const empty = 'var(--heatmap-empty, #eeefe9)'

interface HabitHeatmapProps {
  data: CalendarDatum[]
  from: string
  to: string
  color?: string
  onSelect: (date: string) => void
}

export function HabitHeatmap({ data, from, to, color = '#f97316', onSelect }: HabitHeatmapProps) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const colors = generateColorScale(color)
  const viewport = useRef<HTMLDivElement>(null)
  const latest = data.reduce((last, item) => item.day > last ? item.day : last, from)

  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const month = Number(latest.slice(5, 7)) - 1
    el.scrollLeft = ((month + 0.5) / 12) * el.scrollWidth - el.clientWidth / 2
  }, [latest])

  return (
    <div className="heatmap">
      <div className="heatmap-scroll" ref={viewport} role="region" aria-label="年度打卡热力图，可横向滚动，选择有记录的日期查看明细" tabIndex={0}>
        <div className="heatmap-canvas">
          <ResponsiveCalendar
            data={data}
            from={from}
            to={to}
            emptyColor={empty}
            colors={colors}
            margin={{ top: 10, right: 10, bottom: 10, left: 10 }}
            yearSpacing={40}
            monthBorderColor="var(--surface, white)"
            dayBorderWidth={2}
            dayBorderColor="var(--surface, white)"
            onClick={datum => {
              if ('value' in datum && datum.value) onSelect(datum.day)
            }}
            tooltip={({ day, value }) => (
              <div className="chart-tooltip">
                {day} · {value ?? 0} 次
                {!!value && <span>点击查看明细</span>}
              </div>
            )}
            theme={{
              text: { fontFamily: 'system-ui, sans-serif', fontSize: 11, fill: 'var(--muted, #666b63)' },
              tooltip: { container: { background: 'transparent', boxShadow: 'none', padding: 0 } },
            }}
            maxValue={max > 4 ? max : 4}
          />
        </div>
      </div>
      <div className="heatmap-key">
        <span>共打卡 {data.length} 天</span>
        少{[empty, ...colors].map(tone => <i key={tone} style={{ background: tone }} />)}多
      </div>
    </div>
  )
}

function generateColorScale(hex: string): string[] {
  const scales: Record<string, string[]> = {
    '#f97316': ['#fed7aa', '#fdba74', '#fb923c', '#f97316', '#c2540a'],
    '#ef4444': ['#fecaca', '#fca5a5', '#f87171', '#ef4444', '#b91c1c'],
    '#ec4899': ['#fbcfe8', '#f9a8d4', '#f472b6', '#ec4899', '#be185d'],
    '#a855f7': ['#e9d5ff', '#d8b4fe', '#c084fc', '#a855f7', '#7e22ce'],
    '#6366f1': ['#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4338ca'],
    '#3b82f6': ['#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#1d4ed8'],
    '#06b6d4': ['#cffafe', '#a5f3fc', '#67e8f9', '#06b6d4', '#0e7490'],
    '#14b8a6': ['#ccfbf1', '#99f6e4', '#2dd4bf', '#14b8a6', '#0f766e'],
    '#22c55e': ['#bbf7d0', '#86efac', '#4ade80', '#22c55e', '#15803d'],
    '#84cc16': ['#d9f99d', '#bef264', '#a3e635', '#84cc16', '#4d7c0f'],
    '#eab308': ['#fef08a', '#fde047', '#facc15', '#eab308', '#a16207'],
    '#f59e0b': ['#fde68a', '#fcd34d', '#fbbf24', '#f59e0b', '#b45309'],
  }
  return scales[hex] ?? scales['#f97316']
}

export default HabitHeatmap
