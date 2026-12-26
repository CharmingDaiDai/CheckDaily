import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import { StackedChartTooltip } from './ChartTooltip'

interface StackedBarData {
  label: string
  date: string
  [habitName: string]: string | number
}

interface StackedBarChartProps {
  data: StackedBarData[]
  habits: Array<{ id: string; name: string; color: string }>
  height?: number
  onBarClick?: (date: string) => void
}

export function StackedBarChart({ data, habits, height = 200, onBarClick }: StackedBarChartProps) {
  const reduceMotion = useReducedMotion()

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 6, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="2 4" stroke="rgba(28,25,23,0.08)" vertical={false} />
        <XAxis
          dataKey="label"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: '#6c716b', fontFamily: 'system-ui, sans-serif', fontWeight: 600 }}
        />
        <YAxis width={28}
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: '#6c716b', fontFamily: 'system-ui, sans-serif' }}
        />
        <Tooltip
          cursor={{ fill: '#f5f5f4', radius: 8 }}
          content={<StackedChartTooltip />}
        />
        {habits.map((h) => (
          <Bar
            key={h.id}
            dataKey={h.id}
            name={h.name}
            stackId="a"
            fill={h.color}
            radius={[0, 0, 0, 0]}
            maxBarSize={20}
            isAnimationActive={!reduceMotion}
            animationDuration={300}
            animationBegin={reduceMotion ? 0 : 45}
            animationEasing="ease-out"
            onClick={(entry) => {
              const date = (entry as { payload?: { date?: string } })?.payload?.date
              if (date && onBarClick) onBarClick(date)
            }}
            style={onBarClick ? { cursor: 'pointer' } : undefined}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
