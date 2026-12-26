import { useMemo, useState } from 'react'
import { Award, ChevronLeft, ChevronRight, Download, Inbox, Lightbulb, LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/Feedback'
import { HabitMark } from '@/components/habits/HabitMark'
import { CheckInDayDetailDialog } from '@/components/habits/CheckInDayDetailDialog'
import { useHabits } from '@/hooks/useHabits'
import { useInsights } from '@/hooks/useInsights'
import { useCheckIns } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import { formatDate } from '@/lib/dates'
import {
  achievements, comparisonText, historyMonths, monthlyReport, reportText, shiftMonth,
  type MonthlyReport,
} from '@/lib/insights'
import type { Habit } from '@/types'

function download(report: MonthlyReport) {
  try {
    const blob = new Blob([reportText(report)], { type: 'text/plain;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `CheckDaily-月报-${report.month}.txt`
    try {
      link.click()
      toast.success('月报已生成，请查看浏览器下载列表')
    } finally {
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }
  } catch {
    toast.error('月报导出失败，请重试')
  }
}

type HabitMap = Record<string, Habit>

function ReportDay({ date, habits, onClose }: { date: string; habits: HabitMap; onClose: () => void }) {
  const records = useCheckIns({ startDate: date, endDate: date })
  return (
    <CheckInDayDetailDialog open onOpenChange={onClose} dateLabel={date} habitsMap={habits}
      checkIns={records.data ?? []} loading={records.isPending}
      retryLoad={records.error || (records.isPaused && !records.data) ? () => void records.refetch() : undefined} />
  )
}

function Calendar({ report, onSelect }: { report: MonthlyReport; onSelect: (date: string) => void }) {
  const peak = Math.max(1, ...report.calendar.map(item => item.count))
  return (
    <section>
      <h3>打卡日历</h3>
      <p className="muted">点击着色日期，查看当天的打卡明细。</p>
      <div className="report-calendar">
        {report.distribution.map(item => <span key={item.label}>{item.label}</span>)}
        {report.calendar.map(({ date, count, future, today, weekday }) => (
          <button key={date} type="button" style={{ gridColumn: weekday + 1 }}
            aria-label={future ? `${date} 尚未到来` : `${date} 打卡 ${count} 次`}
            aria-current={today ? 'date' : undefined} aria-haspopup={count ? 'dialog' : undefined}
            disabled={!count} data-future={future} data-level={Math.ceil(count / peak * 4)}
            onClick={() => onSelect(date)}>
            <time dateTime={date}>{Number(date.slice(-2))}</time>
            <strong>{count || ''}</strong>
          </button>
        ))}
      </div>
    </section>
  )
}

function MonthlySummary({ report, habits, onSelect }: {
  report: MonthlyReport; habits: HabitMap; onSelect: (date: string) => void
}) {
  const { active, count, elapsed, ranking, comparison } = report
  return (
    <>
      <dl className="insight-totals">
        <div><dt>打卡次数</dt><dd><strong>{count}</strong> 次</dd></div>
        <div><dt>活跃天数</dt><dd><strong>{active}</strong> / {elapsed} 天</dd></div>
        <div><dt>打卡习惯</dt><dd><strong>{ranking.length}</strong> 项</dd></div>
      </dl>
      <div className="insight-columns">
        {count ? <Calendar report={report} onSelect={onSelect} /> : (
          <EmptyState icon={Inbox} title="这个月还没有打卡记录" detail="可以切换到其他月份查看。" />
        )}
        <div>
          <section className="insight-comparison">
            <h3>上月同期对比</h3>
            <p className="muted">各取前 {comparison.length} 天，{comparisonText(comparison)}</p>
            {[comparison.selected, comparison.previous].map(period => (
              <div key={period.start}>
                <span>{formatDate(period.start, 'yyyy年M月')} {comparison.length === 1 ? '1' : `1–${comparison.length}`} 日</span>
                <strong>{period.count} 次</strong><span>活跃 {period.active} / {comparison.length} 天</span>
                <span className="activity-track" aria-hidden="true">
                  <i style={{ width: `${100 * period.active / comparison.length}%` }} />
                </span>
              </div>
            ))}
          </section>
          <p className="insight-tip"><Lightbulb size={19} aria-hidden="true" />{report.suggestion}</p>
        </div>
      </div>
      {!!count && <Breakdown report={report} habits={habits} />}
    </>
  )
}

function Breakdown({ report, habits }: { report: MonthlyReport; habits: HabitMap }) {
  const { distribution, ranking } = report
  const peak = Math.max(1, ...distribution.map(item => item.count))
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="insight-columns">
      <section>
        <h3>按星期分布</h3>
        <p className="muted">按星期几汇总打卡次数，横线表示尚未到来。</p>
        <ul className="insight-bars">
          {distribution.map(item => (
            <li key={item.label} aria-label={item.elapsed
              ? `${item.label}打卡 ${item.count} 次，共 ${item.elapsed} 天，活跃 ${item.active} 天`
              : `${item.label}尚未到来`}>
              <span>{item.label}</span>
              <i style={{ height: `${100 * item.count / peak}%` }} data-peak={item.count === peak} />
              <strong>{item.elapsed ? item.count : '—'}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>习惯排行</h3>
        <p className="muted">次数相同时，活跃天数多的习惯排在前面。</p>
        <ol className="insight-ranking">
          {ranking.slice(0, expanded ? ranking.length : 5).map((habit, index) => (
            <li key={habit.id}>
              <span className="rank-number">{index + 1}</span>
              <HabitMark habit={habits[habit.id]} />
              <div>{habit.name}<small>活跃 {habit.active} 天{habit.archived && ' · 已归档'}</small></div>
              <strong>{habit.count} 次</strong>
            </li>
          ))}
        </ol>
        {ranking.length > 5 && (
          <button type="button" className="text-btn brand-link" aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>{expanded ? '收起排行' : `查看全部 ${ranking.length} 项`}</button>
        )}
      </section>
    </div>
  )
}

interface InsightsProps {
  day: string
  month: string
  onMonthChange: (month: string) => void
}

export default function Insights({ day, month, onMonthChange }: InsightsProps) {
  const records = useInsights(day)
  const habits = useHabits(true)
  const [detail, setDetail] = useState('')
  const history = records.data
  const current = day.slice(0, 7)
  const report = useMemo(() => history && habits.data && monthlyReport(history, habits.data, month),
    [history, habits.data, month])
  const months = useMemo(() => history ? historyMonths(history, month) : [], [history, month])
  const byId = useMemo(() => Object.fromEntries((habits.data ?? []).map(habit => [habit.id, habit])), [habits.data])
  const historyFailed = records.error || (records.isPaused && !history)
  const habitsFailed = habits.error || (habits.isPaused && !habits.data)
  const failed = historyFailed || habitsFailed
  const retry = () => {
    if (historyFailed) void records.refetch()
    if (habitsFailed) void habits.refetch()
  }

  if (failed && !detail) return <LoadError message="月报和成就加载失败" onRetry={retry} />
  if (!history || !report) return <div className="panel"><LoadingRows count={4} /></div>
  const badges = achievements(history)
  const updating = records.isFetching || habits.isFetching
  return (
    <div className="insights" aria-busy={updating}>
      <section className="panel insight-report">
        <div className="insight-heading">
          <h2>月度报告</h2>
          <div className="insight-month">
            <button type="button" className="icon-btn" aria-label="上个月" disabled={report.month <= history.firstMonth}
              onClick={() => onMonthChange(shiftMonth(report.month, -1))}><ChevronLeft size={18} /></button>
            <select aria-label="选择报告月份" value={report.month} onChange={event => onMonthChange(event.target.value)}>
              {months.map(date => <option key={date} value={date}>{formatDate(date + '-01', 'yyyy年M月')}</option>)}
            </select>
            <button type="button" className="icon-btn" aria-label="下个月" disabled={report.month >= current}
              onClick={() => onMonthChange(shiftMonth(report.month, 1))}><ChevronRight size={18} /></button>
          </div>
          <Button variant="outline" onClick={() => download(report)}
            disabled={!report.count || updating || !!failed} title="下载纯文本月报"><Download />导出月报</Button>
        </div>
        <p className="muted" role="status">{formatDate(report.start, 'M月d日')} 至 {formatDate(report.end, 'M月d日')} · {updating ? '正在同步…' : '按本地日期统计'}</p>
        {history.count ? <MonthlySummary key={report.month} report={report} habits={byId} onSelect={setDetail} /> : (
          <EmptyState icon={Inbox} title="还没有打卡记录" detail="完成第一次打卡后，这里会生成月报。" />
        )}
      </section>
      <section className="panel insight-achievements">
        <h2>累计成就 <span className="count">已解锁 {badges.filter(item => item.unlocked).length} / {badges.length}</span></h2>
        <p className="muted">截至 {day} 共打卡 {history.count} 次，活跃 {history.days.size} 天。补卡或撤销后会重新计算。</p>
        <ul>
          {badges.map(badge => (
            <li key={badge.name} data-unlocked={badge.unlocked}>
              <h3>{badge.unlocked ? <Award size={20} /> : <LockKeyhole size={17} />}{badge.name}</h3>
              <p>{badge.description}</p>
              <progress aria-label={badge.name} value={Math.min(badge.target, badge.value)} max={badge.target} />
              <span>{badge.unlocked ? '已解锁' : `还差 ${badge.target - badge.value} ${badge.unit}`}</span>
            </li>
          ))}
        </ul>
      </section>
      {detail && <ReportDay date={detail} habits={byId} onClose={() => setDetail('')} />}
    </div>
  )
}
