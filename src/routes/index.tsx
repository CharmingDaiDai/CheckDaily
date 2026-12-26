import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import {
  ArrowUpRight, BellRing, CalendarClock, Coffee, CheckCheck, ChevronDown, CircleCheck, LayoutGrid, List,
  ListFilter, Plus, Search, SlidersHorizontal, Sprout, X,
} from 'lucide-react'
import { useHabits } from '@/hooks/useHabits'
import { getCurrentAuth } from '@/hooks/useAuth'
import { useCheckIns, useStreakCheckIns } from '@/hooks/useCheckIns'
import { useLocalDay } from '@/hooks/useLocalDay'
import { useDashboardPreferences } from '@/hooks/usePreferences'
import { useHabitPlans, useReminderClock } from '@/hooks/useHabitPlans'
import { nextPlanDay, planFor, todayPlan } from '@/lib/habitPlans'
import { dashboardSections, sortHabits } from '@/lib/dashboard'
import { DashboardSettings } from '@/components/habits/DashboardSettings'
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
import { cn, formatDate, getLast7Days } from '@/lib/utils'
import { summarizeStreaks } from '@/lib/stats'
import type { CheckIn, Habit } from '@/types'

export const Route = createFileRoute('/')({
  component: Dashboard,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})

function DailySummary({ total, done, loading, error, resting }: {
  total: number; done: number; loading: boolean; error: boolean; resting: boolean
}) {
  const complete = total > 0 && done === total
  const percent = complete ? 100 : total ? Math.min(99, Math.round(done / total * 100)) : 0
  return (
    <section className={cn('daily-summary', complete && !error && 'all-done')} aria-label="今日进度">
      <img src="/trail.svg" alt="" className="trail" />
      {loading || error || !total ? (
        <div className="summary-intro" role="status">
          <h2>{loading ? '正在同步今日清单…' : error ? '今日进度暂时不可用' : resting ? '今天是休息日' : '从一个小习惯开始'}</h2>
          {!loading && <p>{error ? '请重新同步后查看进度' : resting ? '没有计划，仍可自由打卡。' : '记录今天的第一步。'}</p>}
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
  const last7 = getLast7Days(day)
  const all = useHabits(true)
  const habits = useMemo(() => (all.data ?? []).filter(habit => !habit.archived), [all.data])
  const { plans } = useHabitPlans()
  const time = useReminderClock(habits.some(habit => !!planFor(plans, habit.id).reminder))
  const [restOpen, setRestOpen] = useState(false)
  const [preferences, savePreferences] = useDashboardPreferences()
  const { compact, showWeek, showCombos } = preferences
  const recent = useCheckIns({ startDate: showWeek ? last7[0] : day, endDate: day })
  const streaks = useStreakCheckIns()
  const [fold, setFold] = useState<{ day: string; collapsed: boolean } | null>(null)
  const collapsed = fold?.day === day ? fold.collapsed : preferences.collapsed
  const [savingHabit, setSavingHabit] = useState(false)
  const [dialog, setDialog] = useState<'new' | 'backdate' | 'settings' | null>(null)
  const [detailDate, setDetailDate] = useState('')
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const lastAction = useRef<{ id: string; count: number } | null>(null)
  const searchToggle = useRef<HTMLButtonElement>(null)
  const unavailable = !!(all.error || recent.error || (all.isPaused && !all.data) || (recent.isPaused && !recent.data))
  const loading = !unavailable && (all.isPending || recent.isPending)
  const { counts, latest } = useMemo(() => {
    const counts = new Map<string, number>()
    const latest = new Map<string, CheckIn>()
    for (const item of recent.data ?? []) {
      if (formatDate(item.checked_at) !== day) continue
      counts.set(item.habit_id, (counts.get(item.habit_id) ?? 0) + 1)
      if (!latest.has(item.habit_id)) latest.set(item.habit_id, item)
    }
    return { counts, latest }
  }, [recent.data, day])
  const streakByHabit = useMemo(() =>
    summarizeStreaks(streaks.data ?? [], day).streakByHabit, [streaks.data, day])
  const { scheduled, rest, completed: completedIds, due } = useMemo(
    () => todayPlan(habits, plans, counts, day, time), [habits, plans, counts, day, time])
  const restingIds = new Set(rest.map(habit => habit.id))
  const term = query.trim().toLowerCase()
  const { pending, completed, completedCount } = dashboardSections(scheduled, preferences, completedIds, term)
  const reminders = due.size ? pending.flatMap(group => group.habits.filter(habit => due.has(habit.id))) : []
  const showCompleted = !onlyPending && completedCount > 0
  const expanded = !collapsed || !!term
  const optional = onlyPending ? [] : sortHabits(rest, preferences).filter(habit => habit.name.toLowerCase().includes(term))
  const showRest = restOpen || !!term || !scheduled.length

  // A completed item can leave the visible list when the cache changes.
  useEffect(() => {
    const action = lastAction.current
    if (!action || (counts.get(action.id) ?? 0) <= action.count) return
    lastAction.current = null
    if ((!onlyPending && expanded) || !completedIds.has(action.id)) return
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return
      const target = document.querySelector<HTMLElement>('.habit-row:not(.habit-row-done) .habit-check-button')
        ?? document.querySelector<HTMLElement>('.completed-toggle') ?? searchToggle.current
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [counts, onlyPending, expanded, completedIds])

  function renderHabit(habit: Habit) {
    const plan = planFor(plans, habit.id)
    return (
      <HabitCard key={habit.id} habit={habit} latest={latest.get(habit.id)} todayCount={counts.get(habit.id) ?? 0}
        streak={streakByHabit.get(habit.id)} plan={plan}
        nextDay={restingIds.has(habit.id) ? nextPlanDay(plan, day) : undefined} due={due.has(habit.id)}
        onCheckInSuccess={(id, count) => { lastAction.current = { id, count } }} />
    )
  }

  function closeSearch() {
    setQuery('')
    setSearching(false)
    searchToggle.current?.focus()
  }

  // Keep a single keyed list so moving a row preserves focus and its repeat guard.
  function renderGroups(groups: typeof pending, section: string) {
    return groups.flatMap(group => {
      const content = group.habits.map(renderHabit)
      if (group.name) content.unshift(
        <h3 key={section + ':' + group.name} className="habit-group-title">{group.name}<span>{group.habits.length}</span></h3>
      )
      return content
    })
  }
  const rows = renderGroups(pending, 'pending')
  if (showCompleted) {
    rows.push(
      <button key="divider" className="completed-toggle" aria-expanded={expanded} disabled={!!term}
        onClick={() => setFold({ day, collapsed: !collapsed })}>
        <CheckCheck size={17} />已完成 · {completedCount}
        {!term && <ChevronDown size={16} />}
      </button>
    )
    if (expanded) rows.push(...renderGroups(completed, 'done'))
  }

  if (optional.length) {
    rows.push(
      <button type="button" key="rest" className="completed-toggle rest-toggle" aria-expanded={showRest}
        disabled={!!term || !scheduled.length} onClick={() => setRestOpen(!restOpen)}>
        <Coffee size={17} />今日休息 · {optional.length} 项
        {!term && scheduled.length > 0 && <ChevronDown size={16} />}
      </button>
    )
    if (showRest) rows.push(...optional.map(renderHabit))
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

      <DailySummary total={scheduled.length} done={completedIds.size} resting={!!rest.length} loading={loading} error={unavailable} />
      {unavailable ? (
        <LoadError onRetry={() => { void all.refetch(); void recent.refetch() }} />
      ) : loading ? <div className="panel"><LoadingRows count={4} /></div> : habits.length === 0 ? (
        <section className="panel">
          <EmptyState icon={Sprout} title="还没有进行中的习惯" detail="可以从每天喝水、阅读或散步开始。">
            {newButton}
            {!!all.data?.length && <Link className="text-btn" to="/habits">管理已归档习惯<ArrowUpRight /></Link>}
          </EmptyState>
        </section>
      ) : (
        <div className={cn('dashboard-layout', !showWeek && !showCombos && 'list-only')}>
          <section className="panel habit-panel" aria-label="今日清单" aria-busy={recent.isFetching || all.isFetching}>
            <div className="panel-head">
              <h2>今日清单<span className="count">{scheduled.length}</span>
                {(recent.isFetching || all.isFetching) && <span role="status" className="sync-dot" aria-label="正在同步清单" />}
              </h2>
              <div className="toolbar">
                <button className="icon-btn" ref={searchToggle} aria-expanded={searching} aria-label={searching ? '收起搜索' : '搜索习惯'}
                  title="搜索习惯" onClick={() => searching ? closeSearch() : setSearching(true)}>
                  {searching ? <X size={18} /> : <Search size={18} />}
                </button>
                <button className="icon-btn filter-btn" aria-pressed={onlyPending} aria-label="只看未完成" title="只看未完成"
                  onClick={() => setOnlyPending(value => !value)}><ListFilter size={18} /><span>未完成</span></button>
                <button className="icon-btn" aria-label="紧凑视图" aria-pressed={compact} title={compact ? '列表视图' : '紧凑视图'}
                  onClick={() => savePreferences({ ...preferences, compact: !compact })}>
                  {compact ? <List size={18} /> : <LayoutGrid size={18} />}
                </button>
                <button type="button" className="icon-btn" aria-label="自定义首页" title="自定义首页"
                  aria-haspopup="dialog" onClick={() => setDialog('settings')}>
                  <SlidersHorizontal size={18} />
                </button>
              </div>
            </div>
            {searching && <div className="habit-search" onKeyDown={event => { if (event.key === 'Escape' && !query) closeSearch() }}>
              <SearchField value={query} onChange={setQuery} autoFocus placeholder="搜索习惯" />
            </div>}
            {!!reminders.length && !term && (
              <div className="plan-reminders" role="status">
                <BellRing size={17} aria-hidden="true" />
                <span>到点提醒 · {reminders[0].name}{reminders.length > 1 && `等 ${reminders.length} 项`}</span>
                <button type="button" className="text-btn brand-link" onClick={() => {
                  const row = document.querySelector<HTMLButtonElement>('.habit-row[data-due="true"] .habit-check-button')
                  row?.focus({ preventScroll: true })
                  row?.scrollIntoView({ block: 'center' })
                }}>查看</button>
              </div>
            )}
            {streaks.error && <LoadError message="连续天数暂时不可用" onRetry={() => void streaks.refetch()} />}
            {!rows.length ? (
              <EmptyState icon={term ? Search : CheckCheck} title={term ? '未找到匹配的习惯' : scheduled.length ? '今天全部完成了' : '今天没有计划'}>
                <Button variant="outline" onClick={() => { setOnlyPending(false); closeSearch() }}>显示全部习惯</Button>
              </EmptyState>
            ) : (
              <div className={cn('habit-list', compact && 'compact')}>{rows}</div>
            )}
          </section>
          {(showWeek || showCombos) && <aside className={cn('dashboard-aside', (!showWeek || !showCombos) && 'single')}>
            {showWeek && <section className="panel week-panel">
              <div className="panel-head">
                <h2>近 7 天</h2>
                <Link className="text-btn" to="/stats">查看统计<ArrowUpRight /></Link>
              </div>
              <p className="week-total"><strong>{recent.data?.length ?? 0}</strong> 次打卡</p>
              <WeekBars dates={last7} records={recent.data ?? []} onSelect={setDetailDate} />
            </section>}
            {showCombos && <QuickCombos habits={habits} counts={counts} scheduled={scheduled} plans={plans} />}
          </aside>}
        </div>
      )}

      <ModalOverlay busy={savingHabit} open={dialog === 'new'} onOpenChange={() => setDialog(null)} title="新建习惯">
        <HabitForm onBusyChange={setSavingHabit} onClose={() => setDialog(null)} onSaved={() => {
          setDialog(null)
          setSearching(false)
          setOnlyPending(false)
          setRestOpen(true)
          setQuery('')
        }} />
      </ModalOverlay>
      {dialog === 'settings' && <DashboardSettings open habits={habits} value={preferences}
        onOpenChange={() => setDialog(null)} onSave={next => {
          if (!savePreferences(next)) return false
          if (next.collapsed !== preferences.collapsed) setFold(null)
          return true
        }} />}
      {dialog === 'backdate' && <BackdateSheet key={day} plans={plans} open onOpenChange={() => setDialog(null)} habits={habits} />}
      <CheckInDayDetailDialog open={!!detailDate} onOpenChange={() => setDetailDate('')}
        dateLabel={detailDate ? formatDate(detailDate, 'M月d日') : ''}
        checkIns={(recent.data ?? []).filter(item => formatDate(item.checked_at) === detailDate)}
        habitsMap={Object.fromEntries((all.data ?? []).map(item => [item.id, item]))} />
    </div>
  )
}
