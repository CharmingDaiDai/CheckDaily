import { lazy, Suspense, useState } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowLeft, CalendarDays, Flame, Hash, Inbox, Target, Trash2, Trophy } from 'lucide-react'
import { getCurrentAuth } from '@/hooks/useAuth'
import { useStats } from '@/hooks/useStats'
import { useLocalDay } from '@/hooks/useLocalDay'
import { useDeleteCheckIn } from '@/hooks/useCheckIns'
import { TrendLineChart } from '@/components/charts/LineCharts'
import { StatCard } from '@/components/charts/StatCard'
import { YearPicker } from '@/components/charts/YearPicker'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/Feedback'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { HabitMark } from '@/components/habits/HabitMark'
import { formatDate, formatTime } from '@/lib/utils'
import type { CheckIn } from '@/types'

const HabitHeatmap = lazy(() => import('@/components/charts/HabitHeatmap'))

function HabitStatsPage() {
  const { habitId } = Route.useParams()
  const day = useLocalDay()
  const currentYear = Number(day.slice(0, 4))
  const [selectedYear, setSelectedYear] = useState(Route.useSearch().year)
  const year = selectedYear ?? currentYear
  const stats = useStats(year, day, habitId)
  const habit = stats.habits.find(item => item.id === habitId)
  const remove = useDeleteCheckIn()
  const [target, setTarget] = useState<CheckIn | null>(null)
  const [limit, setLimit] = useState(60)
  const total = stats.yearRecords.length
  const days = stats.yearDates.length
  const lineData = stats.last30.map((date, index) => ({
    label: index % 5 === 0 ? formatDate(date, 'MM-dd') : '',
    date,
    count: stats.byDate.get(date)?.length ?? 0,
  }))
  const history = new Map<string, CheckIn[]>()
  for (const item of stats.yearRecords.slice(0, limit)) {
    const date = formatDate(item.checked_at)
    if (!history.has(date)) history.set(date, [])
    history.get(date)?.push(item)
  }

  return (
    <div className="app-page stats-page">
      <Link to="/stats" className="text-btn report-back"><ArrowLeft />返回统计</Link>
      <header className="page-head">
        <div className="habit-title">
          {habit && <HabitMark habit={habit} />}
          <h1>{habit?.name ?? '习惯详情'}</h1>
        </div>
        <YearPicker year={year} onChange={value => { setSelectedYear(value); setLimit(60) }} />
      </header>
      {stats.error ? <LoadError onRetry={stats.retry} /> : stats.loading ? <div className="panel"><LoadingRows count={4} /></div>
        : !habit ? <EmptyState icon={Inbox} title="找不到这个习惯" /> : (
          <>
            <section className="panel metrics" aria-label="习惯概览">
              {year === currentYear ? <StatCard label="当前连续" value={stats.streak} icon={Flame} unit="天" />
                : <StatCard label="打卡天数" value={days} icon={CalendarDays} unit="天" />}
              <StatCard label="最长连续" value={stats.longest} icon={Trophy} unit="天" />
              <StatCard label="打卡日均" value={days ? (total / days).toFixed(1) : 0} icon={Target} unit="次" />
              <StatCard label="全年总计" value={total} icon={Hash} unit="次" />
            </section>
            <section className="panel chart-panel detail-chart">
              <h2>{year} 年打卡日历</h2>
              {stats.heatmap.error ? <LoadError message="热力图未能同步" onRetry={() => void stats.heatmap.refetch()} />
                : stats.heatmap.isLoading ? <LoadingRows count={2} /> : (
                  <Suspense fallback={<LoadingRows count={2} />}>
                    <HabitHeatmap data={stats.heatmapData} from={`${year}-01-01`} to={`${year}-12-31`} color={habit.color} />
                  </Suspense>
                )}
            </section>
            <section className="panel chart-panel detail-chart">
              <h2>近 30 天趋势</h2>
              <TrendLineChart data={lineData} color={habit.color} height={184} />
            </section>
            <section className="panel history">
              <div className="panel-head"><h2>打卡历史<span className="count">{total} 条</span></h2><span className="muted">{year} 年</span></div>
              {!history.size ? <EmptyState icon={Inbox} title="这一年还没有打卡记录" /> : (
                Array.from(history, ([date, rows]) => (
                  <div key={date}>
                    <h3>{new Date(date + 'T00:00:00').toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}</h3>
                    {rows.map(item => (
                      <div className="history-row" key={item.id}>
                        <time>{formatTime(item.checked_at)}</time>
                        {date !== formatDate(item.created_at) && <small>补卡</small>}
                        <p>{item.note || <span className="muted">无备注</span>}</p>
                        <button className="icon-btn" onClick={() => setTarget(item)}
                          aria-label={`删除 ${date} ${formatTime(item.checked_at)} 的打卡记录`}><Trash2 size={16} /></button>
                      </div>
                    ))}
                  </div>
                ))
              )}
              {total > limit && <Button variant="ghost" onClick={() => setLimit(n => n + 60)}>加载更多（剩余 {total - limit} 条）</Button>}
            </section>
          </>
        )}
      <ConfirmDialog open={!!target} onOpenChange={() => setTarget(null)}
        title="删除这条打卡记录？"
        description={target ? `${formatDate(target.checked_at, 'M月d日')} ${formatTime(target.checked_at)} 的记录将被删除，无法恢复。` : undefined}
        confirmText="删除" variant="danger"
        onConfirm={async () => { if (target) await remove.mutateAsync(target.id) }} />
    </div>
  )
}

export const Route = createFileRoute('/stats/$habitId')({
  component: HabitStatsPage,
  validateSearch: (search: Record<string, unknown>): { year?: number } => {
    const year = Number(search.year)
    return Number.isInteger(year) && year >= 1900 && year <= new Date().getFullYear() ? { year } : {}
  },
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})
