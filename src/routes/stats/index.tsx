import { lazy, Suspense, useState } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { CalendarDays, ChartColumn, ChevronRight, Flame, Inbox, Search, Target, Trophy } from 'lucide-react'
import { getCurrentAuth } from '@/hooks/useAuth'
import { useStats } from '@/hooks/useStats'
import { useLocalDay } from '@/hooks/useLocalDay'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { SearchField } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/Feedback'
import { CheckInDayDetailDialog } from '@/components/habits/CheckInDayDetailDialog'
import { HabitMark } from '@/components/habits/HabitMark'
import { WeekBars } from '@/components/charts/WeekBars'
import { StackedBarChart } from '@/components/charts/BarCharts'
import { StatCard } from '@/components/charts/StatCard'
import { YearPicker } from '@/components/charts/YearPicker'
import { computeStreak, formatDate, formatTime, getWeekRange, getDateRangeDays } from '@/lib/utils'

const HabitHeatmap = lazy(() => import('@/components/charts/HabitHeatmap'))
const tabs = { day: '今日', week: '本周', month: '近30天', year: '全年' }

function dateLabel(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })
}

function StatsPage() {
  const day = useLocalDay()
  const [tab, setTab] = useState(() => {
    const saved = sessionStorage.getItem('stats-tab')
    return saved && Object.keys(tabs).includes(saved) ? saved : 'week'
  })
  const [selectedYear, setSelectedYear] = useState<number | null>(() => {
    const saved = Number(sessionStorage.getItem('stats-year'))
    return saved >= 1900 && saved <= new Date().getFullYear() ? saved : null
  })
  const currentYear = Number(day.slice(0, 4))
  const year = tab === 'year' ? selectedYear ?? currentYear : currentYear
  const stats = useStats(year, day)
  const [search, setSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [detail, setDetail] = useState('')
  const week = getWeekRange()
  const weekDays = getDateRangeDays(week.start, week.end)
  const options = tab === 'week' ? weekDays.filter(date => date <= day).reverse()
    : tab === 'month' ? [...stats.last30].reverse() : stats.yearDates
  const date = options.includes(selectedDate) ? selectedDate : options[0]
  const habitsMap = Object.fromEntries(stats.habits.map(habit => [habit.id, habit]))
  const visibleHabits = stats.habits.filter(habit => (!habit.archived || stats.byHabit.has(habit.id)))
  const filtered = visibleHabits.filter(habit => habit.name.toLowerCase().includes(search.trim().toLowerCase()))
  const daily = [...(stats.byDate.get(day) ?? [])].sort((a, b) => a.checked_at.localeCompare(b.checked_at))
  const monthData = tab !== 'month' ? [] : stats.last30.map((date, index) => {
    const data: Record<string, number> = {}
    for (const record of stats.byDate.get(date) ?? []) data[record.habit_id] = (data[record.habit_id] ?? 0) + 1
    return { date, label: index % 5 === 0 ? formatDate(date, 'MM-dd') : '', ...data }
  })
  const monthIds = new Set(stats.rolling.map(record => record.habit_id))
  const monthHabits = stats.habits.filter(habit => monthIds.has(habit.id))
  function openDay(date: string) {
    setSelectedDate(date)
    setDetail(date)
  }
  const historical = year !== currentYear

  return (
    <div className="app-page stats-page">
      <header className="page-head">
        <div><h1>统计分析</h1><p className="page-subtitle">{historical ? `${year} 年度回顾` : '打卡次数与连续天数'}</p></div>
        {tab === 'year' && <YearPicker year={year} onChange={value => { setSelectedYear(value); sessionStorage.setItem('stats-year', String(value)) }} />}
      </header>
      {stats.error ? <LoadError onRetry={stats.retry} /> : stats.loading ? <div className="panel"><LoadingRows count={4} /></div> : (
        <>
          <section className="panel metrics" aria-label="打卡概览">
            {historical ? <StatCard label="打卡天数" value={stats.yearDates.length} icon={CalendarDays} unit="天" />
              : <StatCard label="当前连续" value={stats.streak} icon={Flame} unit="天" />}
            <StatCard label="最长连续" value={stats.longest} icon={Trophy} unit="天" />
            {historical ? <StatCard label="打卡习惯" value={stats.byHabit.size} icon={Target} unit="项" />
              : <StatCard label="本月打卡" value={stats.monthTotal} icon={Target} unit="次" />}
            <StatCard label="全年总计" value={stats.yearRecords.length} icon={ChartColumn} unit="次" />
          </section>

          <Tabs value={tab} onValueChange={value => {
            setTab(value)
            setSelectedDate('')
            sessionStorage.setItem('stats-tab', value)
          }} className="panel chart-panel">
            <div className="panel-head">
              <h2>打卡趋势</h2>
              <TabsList aria-label="统计维度">
                {Object.entries(tabs).map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
              </TabsList>
            </div>
            <TabsContent value="day">
              {daily.length ? (
                <>
                  <div className="timeline">
                    {daily.map(record => (
                      <div key={record.id} className="timeline-row">
                        <time>{formatTime(record.checked_at)}</time>
                        <HabitMark habit={habitsMap[record.habit_id]} />
                        <div><h3>{habitsMap[record.habit_id]?.name ?? '未知习惯'}</h3>{record.note && <p>{record.note}</p>}</div>
                      </div>
                    ))}
                  </div>
                  <div className="chart-actions">
                    <span>今日共打卡 {daily.length} 次</span>
                    <Button variant="outline" onClick={() => openDay(day)}>查看明细</Button>
                  </div>
                </>
              ) : <EmptyState icon={Inbox} title="今天还没有打卡"><Link to="/" className="text-btn brand-link">前往今日清单<ChevronRight /></Link></EmptyState>}
            </TabsContent>
            <TabsContent value="week">
              <WeekBars records={stats.rolling} dates={weekDays} selected={date} onSelect={openDay} />
            </TabsContent>
            <TabsContent value="month">
              {!stats.rolling.length ? <EmptyState icon={CalendarDays} title="近 30 天没有打卡记录" /> : (
                <>
                  <StackedBarChart data={monthData} habits={monthHabits} height={212} onBarClick={openDay} />
                  <div className="chart-key">{monthHabits.map(item => <span key={item.id}><i style={{ background: item.color }} />{item.name}</span>)}</div>
                </>
              )}
            </TabsContent>
            <TabsContent value="year">
              {stats.heatmap.error ? <LoadError message="热力图未能同步" onRetry={() => void stats.heatmap.refetch()} />
                : stats.heatmap.isLoading ? <LoadingRows count={2} /> : (
                  <Suspense fallback={<LoadingRows count={2} />}>
                    <HabitHeatmap data={stats.heatmapData} from={`${year}-01-01`} to={`${year}-12-31`} />
                  </Suspense>
                )}
            </TabsContent>
            {tab !== 'day' && (date ? (
              <div className="chart-actions">
                <select aria-label="选择日期" className="date-select" value={date} onChange={event => setSelectedDate(event.target.value)}>
                  {options.map(value => <option key={value} value={value}>{dateLabel(value)}</option>)}
                </select>
                <span>{stats.byDate.get(date)?.length ?? 0} 次打卡</span>
                <Button variant="outline" onClick={() => openDay(date)}>查看明细<ChevronRight /></Button>
              </div>
            ) : <p className="chart-actions">{year} 年没有打卡记录</p>)}
          </Tabs>
          <section className="panel habit-stats">
            <div className="panel-head">
              <h2>习惯明细<span className="count">{year} 年</span></h2>
              {(visibleHabits.length > 4 || search) && <SearchField value={search} onChange={setSearch} placeholder="搜索习惯" />}
            </div>
            {!filtered.length ? <EmptyState icon={search ? Search : Inbox} title={search ? '没有匹配的习惯' : '还没有习惯记录'} />
              : filtered.map(habit => {
                const dates = stats.byHabit.get(habit.id) ?? []
                return (
                  <Link key={habit.id} to="/stats/$habitId" params={{ habitId: habit.id }} search={historical ? { year } : {}} className="report-link">
                    <HabitMark habit={habit} />
                    <div><h3>{habit.name}{habit.archived && <small>已归档</small>}</h3>
                      <p>{historical ? `打卡 ${new Set(dates).size} 天` : `连续 ${computeStreak(dates)} 天`}</p>
                    </div>
                    <span className="share-track"><i style={{ width: `${100 * dates.length / (stats.yearRecords.length || 1)}%`, background: habit.color }} /></span>
                    <strong>{dates.length} 次</strong><ChevronRight size={17} />
                  </Link>
                )
              })}
          </section>
        </>
      )}
      <CheckInDayDetailDialog open={!!detail} onOpenChange={() => setDetail('')} dateLabel={detail ? dateLabel(detail) : ''}
        habitsMap={habitsMap} checkIns={stats.byDate.get(detail) ?? []} />
    </div>
  )
}

export const Route = createFileRoute('/stats/')({
  component: StatsPage,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})
