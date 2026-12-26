import { useReducedMotion } from 'motion/react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Dot,
} from 'recharts'
import { SimpleChartTooltip } from './ChartTooltip'

interface LineData {
  label: string
  count: number
}

interface TrendLineChartProps {
  data: LineData[]
  color?: string
  height?: number
}

export function TrendLineChart({ data, color = '#f97316', height = 180 }: TrendLineChartProps) {
  const reduceMotion = useReducedMotion()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
        <XAxis
          dataKey="label"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: '#6c716b', fontFamily: 'system-ui, sans-serif', fontWeight: 600 }}
          interval="preserveStartEnd"
        />
        <YAxis width={28}
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: '#6c716b', fontFamily: 'system-ui, sans-serif' }}
        />
        <Tooltip
          cursor={{ stroke: '#e7e5e4', strokeWidth: 2 }}
          content={<SimpleChartTooltip />}
        />
        <Line
          type="monotone"
          dataKey="count"
          stroke={color}
          strokeWidth={2.5}
          isAnimationActive={!reduceMotion}
          animationDuration={320}
          animationEasing="ease-out"
          dot={<CustomDot color={color} />}
          activeDot={{ r: 5, fill: color, stroke: 'white', strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

function CustomDot(props: { cx?: number; cy?: number; value?: number; color: string }) {
  const { cx, cy, value, color } = props
  if (!value || value === 0) return <g />
  return <Dot cx={cx} cy={cy} r={3} fill={color} stroke="white" strokeWidth={1.5} />
}
