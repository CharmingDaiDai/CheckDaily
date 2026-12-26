import { formatDate } from '@/lib/utils'

interface ChartTooltipProps {
  active?: boolean
  payload?: Array<{ value?: number; name?: string; fill?: string; dataKey?: string | number; payload?: { date?: string } }>
  label?: string
}

export function SimpleChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  const date = payload[0].payload?.date
  return <div className="chart-tooltip">{date ? formatDate(date, 'M月d日') : label} · {payload[0].value} 次</div>
}

export function StackedChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  const date = payload[0].payload?.date
  return (
    <div className="chart-tooltip">
      <strong>{date ? formatDate(date, 'M月d日') : label}</strong>
      {payload.map(item => <div key={item.dataKey}><i style={{ background: item.fill }} />{item.name} · {item.value} 次</div>)}
    </div>
  )
}
