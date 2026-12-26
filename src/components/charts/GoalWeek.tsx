import { Check } from 'lucide-react'
import { formatDate } from '@/lib/dates'
import { planLabel, reviewWeek, type HabitPlan } from '@/lib/habitPlans'

export function GoalWeek({ plan, day, createdAt, counts, onSelect }: {
  plan: HabitPlan
  day: string
  createdAt: string
  counts: ReadonlyMap<string, number>
  onSelect: (date: string) => void
}) {
  const { days, planned, met } = reviewWeek(plan, day, createdAt, counts)
  return (
    <section className="panel goal-week">
      <div className="panel-head">
        <h2>近 7 天达标情况</h2>
        <span className="count">{planned ? `达标 ${met} / ${planned} 天` : '暂无计划日'}</span>
      </div>
      <p className="muted">按当前计划回看 · {planLabel(plan)}</p>
      <div className="goal-days">
        {days.map(item => (
          <button type="button" key={item.date} data-met={item.met} data-planned={item.scheduled}
            aria-current={day === item.date ? 'date' : undefined} disabled={!item.count}
            aria-label={`${formatDate(item.date, 'M月d日')}，打卡 ${item.count} 次，${item.label}`}
            onClick={() => onSelect(item.date)}>
            <span>{day === item.date ? '今天' : '周' + item.weekday}</span>
            <strong>{item.scheduled || item.count ? item.count : '—'}</strong>
            {item.met ? <Check size={16} aria-label="达标" /> : <small>{item.label}</small>}
          </button>
        ))}
      </div>
      <p className="muted">按打卡次数计算，休息日和创建前的日期除外。</p>
    </section>
  )
}
