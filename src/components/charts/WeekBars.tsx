import { formatDate, today } from '@/lib/utils'
import type { CheckIn } from '@/types'

interface WeekBarsProps {
  dates: string[]
  records: CheckIn[]
  selected?: string
  onSelect: (date: string) => void
}

export function WeekBars({ dates, records, selected, onSelect }: WeekBarsProps) {
  const counts = new Map<string, number>()
  for (const item of records) {
    const date = formatDate(item.checked_at)
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }
  const peak = Math.max(1, ...dates.map(date => counts.get(date) ?? 0))
  const now = today()
  return (
    <div className="week-bars">
      {dates.map(date => {
        const count = counts.get(date) ?? 0
        const current = date === now
        const future = date > now
        return (
          <button type="button" key={date} disabled={future} aria-current={current ? 'date' : undefined}
            aria-label={`${formatDate(date, 'M月d日')}，${future ? '尚未到来' : count + ' 次打卡，查看明细'}`}
            data-highlight={date === (selected ?? now)} onClick={() => onSelect(date)}>
            <span className="bar-track">
              <span className="bar-fill" style={{ height: `${count / peak * 100}%` }}>
                <span>{future ? '' : count}</span>
              </span>
            </span>
            {current ? '今天' : new Date(date + 'T00:00:00').toLocaleDateString('zh-CN', { weekday: 'short' })}
          </button>
        )
      })}
    </div>
  )
}
