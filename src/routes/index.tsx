import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import {
  ArrowUpRight, CalendarClock, CheckCheck, ChevronDown, CircleCheck, LayoutGrid, List,
  ListFilter, Plus, Search, Sprout, X,
} from 'lucide-react'
import { useHabits } from '@/hooks/useHabits'
import { getCurrentAuth } from '@/hooks/useAuth'
import { useCheckIns, useStreakCheckIns } from '@/hooks/useCheckIns'
import { useLocalDay } from '@/hooks/useLocalDay'
import { HabitCard } from '@/components/habits/HabitCard'
import { HabitForm } from '@/components/habits/HabitForm'
import { CheckInDayDetailDialog } from '@/components/habits/CheckInDayDetailDialog'
import { QuickCombos } from '@/components/habits/QuickCombos'
import { WeekBars } from '@/components/charts/WeekBars'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { SearchField } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/Feedback'
import { BackdateSheet } from '@/components/habits/BackdateSheet'
import { cn, formatDate, getLast7Days, computeStreak } from '@/lib/utils'
import type { CheckIn, Habit } from '@/types'

export const Route = createFileRoute('/')({
  component: Dashboard,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})

function DailySummary({ total, done, loading, error }: {
  total: number; done: number; loading: boolean; error: boolean
}) {
  const complete = total > 0 && done === total
  const percent = complete ? 100 : total ? Math.min(99, Math.round(done / total * 100)) : 0
  return (
    <section className={cn('daily-summary', complete && !error && 'all-done')} aria-label="今日进度">
      <img src="/trail.svg" alt="" className="trail" />
      {loading || error || !total ? (
        <div className="summary-intro" role="status">
          <h2>{loading ? '正在同步今日清单…' : error ? '今日进度暂时不可用' : '从一个小习惯开始'}</h2>
          {!loading && <p>{error ? '请重新同步后查看进度' : '记录今天的第一步。'}</p>}
        </div>
      ) : (
        <>
          <div className="progress-ring" role="progressbar" aria-label="今日完成率"
            aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} aria-valuetext={`已完成 ${done} 项，共 ${total} 项`}>
            <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
              <circle cx="60" cy="60" r="52" strokeWidth="11" stroke="#fff" />
              <circle className="ring-value" cx="60" cy="60" r="52" pathLength="100" strokeWidth="11"
                stroke="currentColor" strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100 - 100 * done / total}
                opacity={done ? 1 : 0} transform="rotate(-90 60 60)" />
            </svg>
            <strong>{percent}<small>%</small></strong>
          </div>
          <div className="summary-copy" aria-live="polite">
            <h2>今日进度</h2>
            <div><strong>{done}</strong><span> / {total}</span> 项已完成</div>
            <p>{complete ? <><CircleCheck size={16} />今日全部完成</> : `还有 ${total - done} 项待完成`}</p>
          </div>
        </>
      )}
    </section>
  )
}

function Dashboard() {
  const day = useLocalDay()
  const last7 = getLast7Days()
  const all = useHabits(true)
  const habits = (all.data ?? []).filter(habit => !habit.archived)
  const today = useCheckIns({ startDate: day, endDate: day })
  const recent = useCheckIns({ startDate: last7[0], endDate: day })
  const streaks = useStreakCheckIns()
  const [compact, setCompact] = useState(() => localStorage.getItem('dashboard-compact') === 'true')
  const [dialog, setDialog] = useState<'new' | 'backdate' | null>(null)
  const [detailDate, setDetailDate] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const lastAction = useRef<{ id: string; count: number } | null>(null)
  const searchToggle = useRef<HTMLButtonElement>(null)
  const loading = all.isLoading || today.isLoading
  const unavailable = !!(all.error || today.error)
  const counts = new Map<string, number>()
  const latest = new Map<string, CheckIn>()
  for (const item of today.data ?? []) {
    counts.set(item.habit_id, (counts.get(item.habit_id) ?? 0) + 1)
    if (!latest.has(item.habit_id)) latest.set(item.habit_id, item)
  }
  const streakByHabit = useMemo(() => {
    const dates = new Map<string, string[]>()
    for (const row of streaks.data ?? []) {
      if (!dates.has(row.habit_id)) dates.set(row.habit_id, [])
      dates.get(row.habit_id)?.push(formatDate(row.checked_at))
    }
    return new Map(Array.from(dates, ([id, values]) => [id, computeStreak(values, day)] as const))
  }, [streaks.data, day])
  const done = habits.filter(habit => counts.has(habit.id)).length
  const term = query.trim().toLowerCase()
  const filtered = habits.filter(habit => habit.name.toLowerCase().includes(term))
  const pending = filtered.filter(habit => !counts.has(habit.id))
  const completed = filtered.filter(habit => counts.has(habit.id))
  const showCompleted = !onlyPending && completed.length > 0
  const expanded = !collapsed || !!term

  // In pending-only mode the button disappears after the refetch.
  useEffect(() => {
    const action = lastAction.current
    if (!action || !today.data || today.data.filter(row => row.habit_id === action.id).length <= action.count) return
    lastAction.current = null
    if (!onlyPending && !collapsed) return
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return
      const target = document.querySelector<HTMLElement>('.habit-row:not(.habit-row-done) .habit-check-button')
        ?? document.querySelector<HTMLElement>('.completed-toggle') ?? searchToggle.current
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [today.data, onlyPending, collapsed])

  function renderHabit(habit: Habit) {
    return (
      <HabitCard key={habit.id} habit={habit} latest={latest.get(habit.id)} todayCount={counts.get(habit.id) ?? 0}
        streak={streakByHabit.get(habit.id)}
        onCheckInSuccess={(id, count) => { lastAction.current = { id, count } }} />
    )
  }

  function closeSearch() {
    setQuery('')
    setSearching(false)
    searchToggle.current?.focus()
  }

  // Keep a single keyed list so moving a row preserves focus and its repeat guard.
  const rows = pending.map(renderHabit)
  if (showCompleted) {
    rows.push(
      <button key="divider" className="completed-toggle" aria-expanded={expanded} disabled={!!term}
        onClick={() => setCollapsed(value => !value)}>
        <CheckCheck size={17} />已完成 · {completed.length}
        {!term && <ChevronDown size={16} />}
      </button>
    )
    if (expanded) rows.push(...completed.map(renderHabit))
  }

  const newButton = <Button onClick={() => setDialog('new')}><Plus />新建习惯</Button>
  return (
    <div className="app-page dashboard">
      <header className="page-head">
        <div>
          <h1>今日打卡</h1>
          <p className="page-subtitle">
            <time dateTime={day}>{formatDate(day, 'M月d日')} · {new Date(day + 'T00:00:00').toLocaleDateString('zh-CN', { weekday: 'long' })}</time>
          </p>
        </div>
        <div className="page-actions">
          {!!habits.length && <Button variant="outline" aria-label="补卡" title="补卡" onClick={() => setDialog('backdate')}><CalendarClock /><span>补卡</span></Button>}
          {newButton}
        </div>
      </header>

      <DailySummary total={habits.length} done={done} loading={loading} error={unavailable} />
      {unavailable ? (
        <LoadError onRetry={() => { void all.refetch(); void today.refetch() }} />
      ) : loading ? <div className="panel"><LoadingRows count={4} /></div> : habits.length === 0 ? (
        <section className="panel">
          <EmptyState icon={Sprout} title="还没有进行中的习惯" detail="可以从每天喝水、阅读或散步开始。">
            {newButton}
            {!!all.data?.length && <Link className="text-btn" to="/habits">管理已归档习惯<ArrowUpRight /></Link>}
          </EmptyState>
        </section>
      ) : (
        <div className="dashboard-layout">
          <section className="panel habit-panel" aria-label="今日清单" aria-busy={today.isFetching || all.isFetching}>
            <div className="panel-head">
              <h2>今日清单<span className="count">{habits.length}</span>
                {(today.isFetching || all.isFetching) && <span role="status" className="sync-dot" aria-label="正在同步清单" />}
              </h2>
              <div className="toolbar">
                <button className="icon-btn" ref={searchToggle} aria-expanded={searching} aria-label={searching ? '收起搜索' : '搜索习惯'}
                  title="搜索习惯" onClick={() => searching ? closeSearch() : setSearching(true)}>
                  {searching ? <X size={18} /> : <Search size={18} />}
                </button>
                <button className="icon-btn filter-btn" aria-pressed={onlyPending} aria-label="只看未打卡" title="只看未打卡"
                  onClick={() => setOnlyPending(value => !value)}><ListFilter size={18} /><span>未打卡</span></button>
                <button className="icon-btn" aria-label="紧凑视图" aria-pressed={compact} title={compact ? '列表视图' : '紧凑视图'}
                  onClick={() => { localStorage.setItem('dashboard-compact', String(!compact)); setCompact(!compact) }}>
                  {compact ? <List size={18} /> : <LayoutGrid size={18} />}
                </button>
              </div>
            </div>
            {searching && <div className="habit-search" onKeyDown={event => { if (event.key === 'Escape' && !query) closeSearch() }}>
              <SearchField value={query} onChange={setQuery} autoFocus placeholder="搜索习惯" />
            </div>}
            {streaks.error && <LoadError message="连续天数暂时不可用" onRetry={() => void streaks.refetch()} />}
            {!pending.length && !showCompleted ? (
              <EmptyState icon={term ? Search : CheckCheck} title={term ? '未找到匹配的习惯' : '今天全部完成了'}>
                <Button variant="outline" onClick={() => { setOnlyPending(false); closeSearch() }}>显示全部习惯</Button>
              </EmptyState>
            ) : (
              <div className={cn('habit-list', compact && 'compact')}>{rows}</div>
            )}
          </section>
          <aside className="dashboard-aside">
            <section className="panel week-panel">
              <div className="panel-head">
                <h2>近 7 天</h2>
                <Link className="text-btn" to="/stats">查看统计<ArrowUpRight /></Link>
              </div>
              {recent.isLoading ? <LoadingRows count={2} /> : recent.error ? (
                <LoadError message="趋势暂时不可用" onRetry={() => void recent.refetch()} />
              ) : (
                <>
                  <p className="week-total"><strong>{recent.data?.length ?? 0}</strong> 次打卡</p>
                  <WeekBars dates={last7} records={recent.data ?? []} onSelect={setDetailDate} />
                </>
              )}
            </section>
            <QuickCombos habits={habits} counts={counts} />
          </aside>
        </div>
      )}

      <ModalOverlay open={dialog === 'new'} onOpenChange={() => setDialog(null)} title="新建习惯">
        <HabitForm onClose={() => setDialog(null)} onSaved={() => {
          setDialog(null)
          setSearching(false)
          setQuery('')
        }} />
      </ModalOverlay>
      {dialog === 'backdate' && <BackdateSheet key={day} open onOpenChange={() => setDialog(null)} habits={habits} />}
      <CheckInDayDetailDialog open={!!detailDate} onOpenChange={() => setDetailDate('')}
        dateLabel={detailDate ? formatDate(detailDate, 'M月d日') : ''}
        checkIns={(recent.data ?? []).filter(item => formatDate(item.checked_at) === detailDate)}
        habitsMap={Object.fromEntries((all.data ?? []).map(item => [item.id, item]))} />
    </div>
  )
}
