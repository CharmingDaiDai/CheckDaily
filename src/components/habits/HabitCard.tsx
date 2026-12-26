import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { Bell, Check, ChartNoAxesColumn, Flame, LoaderCircle, MoreHorizontal, Plus, RotateCcw } from 'lucide-react'
import { planLabel, type HabitPlan } from '@/lib/habitPlans'
import { cn, formatTime } from '@/lib/utils'
import type { Habit, CheckIn } from '@/types'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCheckIn, useDeleteCheckIn } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import { HabitMark } from './HabitMark'

interface HabitCardProps {
  habit: Habit
  todayCount: number
  plan: HabitPlan
  nextDay?: string
  due: boolean
  streak?: number
  latest?: CheckIn
  onCheckInSuccess: (id: string, previousCount: number) => void
}

function preventRepeat(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
}

export function HabitCard({ habit, todayCount, plan, nextDay, due, streak, latest, onCheckInSuccess }: HabitCardProps) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [action, setAction] = useState<'quick' | 'confirm' | 'undo' | null>(null)
  const [recordedId, setRecordedId] = useState('')
  const inFlight = useRef(false)
  const lastCheckInAt = useRef(-Infinity)
  const focusTarget = useRef<HTMLButtonElement | null>(null)
  const awaitingCount = useRef<number | null>(null)
  const checkIn = useCheckIn()
  const remove = useDeleteCheckIn()
  const resting = !!nextDay
  const done = resting ? todayCount > 0 : todayCount >= plan.target
  const progress = !resting && plan.target > 1
  const actionLabel = done ? '再记' : todayCount ? '继续' : '打卡'
  const busy = Boolean(action || checkIn.isPending || remove.isPending)
  const noteId = `note-${habit.id}`

  useEffect(() => {
    if (busy || open || !focusTarget.current) return
    if (document.activeElement === document.body) focusTarget.current.focus({ preventScroll: true })
    if (awaitingCount.current === null || todayCount > awaitingCount.current) {
      focusTarget.current = null
      awaitingCount.current = null
    }
  }, [busy, open, todayCount])

  async function run(kind: 'quick' | 'confirm' | 'undo') {
    if (busy || inFlight.current) return
    if (kind !== 'undo' && Date.now() - lastCheckInAt.current < 350) return
    inFlight.current = true
    setAction(kind)
    try {
      if (kind === 'undo') {
        if (latest) await remove.mutateAsync(latest.id)
        toast.success('已撤销最近一次打卡')
      } else {
        const result = await checkIn.mutateAsync({
          habit_id: habit.id, note: kind === 'confirm' ? note.trim() || undefined : undefined,
        })
        lastCheckInAt.current = Date.now()
        setRecordedId(result.id)
        awaitingCount.current = todayCount
        onCheckInSuccess(habit.id, todayCount)
        const message = progress && todayCount + 1 === plan.target ? '今日目标已达成'
          : progress && !done ? `已打卡 ${todayCount + 1} / ${plan.target} 次` : `今日第 ${todayCount + 1} 次打卡`
        toast.success(`${habit.name} · ${message}`, {
          duration: 5000,
          action: { label: '撤销', onClick: () => remove.mutateAsync(result.id) },
        })
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(15)
      }
      setOpen(false)
    } catch {
      // Keep the note for retry. The mutation reports the failure.
    } finally {
      inFlight.current = false
      setAction(null)
    }
  }

  return (
    <article className={cn('habit-row', done && 'habit-row-done')} aria-busy={busy} data-due={due}>
      <HabitMark habit={habit} />
      <div className="habit-info">
        <h3 title={habit.name}>{habit.name}</h3>
        <div className="habit-meta">
          {progress && !done && <span className="target-count">已打卡 {todayCount} / {plan.target} 次</span>}
          {resting && <span>下次 · {nextDay}</span>}
          {done && (
            <span key={todayCount} className="done-label" data-fresh={latest?.id === recordedId}
              title={latest && `最近一次 · ${formatTime(latest.checked_at)}`}>
              <Check size={14} strokeWidth={2.6} />已打卡 {todayCount} 次
            </span>
          )}
          {plan.reminder && !resting && !done && (
            <span className="plan-time"><Bell size={13} />{plan.reminder}{due && ' 已到点'}</span>
          )}
          {!resting && streak !== undefined && streak >= 2 ? (
            <span><Flame size={14} fill="currentColor" />连续 {streak} 天</span>
          ) : !done && !progress && !resting && !plan.reminder ? <span>今日待打卡</span> : null}
        </div>
        {progress && <progress className="target-track" aria-label={`${habit.name}今日目标`}
          value={Math.min(todayCount, plan.target)} max={plan.target} />}
      </div>
      <button type="button" disabled={busy} className="habit-check-button"
        aria-label={`${action === 'quick' ? '正在打卡' : done ? '再次打卡' : todayCount ? '继续打卡' : '打卡'}：${habit.name}`}
        onClick={event => { focusTarget.current = event.currentTarget; void run('quick') }}
        onKeyDown={preventRepeat}>
        {action === 'quick' ? <LoaderCircle size={17} className="animate-spin" />
          : todayCount ? <Plus size={17} /> : <Check size={17} strokeWidth={2.5} />}
        <span>{actionLabel}</span>
      </button>
      <button type="button" className="icon-btn habit-more" aria-label={`更多选项：${habit.name}`}
        aria-haspopup="dialog" disabled={busy}
        onClick={event => { focusTarget.current = event.currentTarget; setNote(''); setOpen(true) }}>
        <MoreHorizontal size={20} />
      </button>
      <ModalOverlay title={habit.name} open={open} onOpenChange={setOpen} busy={busy}>
        <div className="form-stack">
          <div className="habit-summary">
            <HabitMark habit={habit} />
            <div>今日已打卡 {todayCount} 次
              <p className="muted">{resting ? '今天休息 · 不计入今日目标' : planLabel(plan)}</p>
              {latest && <p className="muted">最近一次 · {formatTime(latest.checked_at)}</p>}
            </div>
            <Link to="/stats/$habitId" params={{ habitId: habit.id }} className="text-btn"><ChartNoAxesColumn />统计</Link>
          </div>
          <div className="form-group">
            <Label htmlFor={noteId}>本次打卡备注（选填）</Label>
            <Textarea id={noteId} value={note} onChange={event => setNote(event.target.value)}
              placeholder="写下这次的感受或数据…" rows={3} disabled={busy} />
          </div>
          {latest && (
            <Button variant="ghost" isLoading={action === 'undo'} loadingText="撤销中…" disabled={busy}
              onClick={() => void run('undo')} onKeyDown={preventRepeat}>
              <RotateCcw />撤销最近一次打卡
            </Button>
          )}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>取消</Button>
            <Button disabled={busy} isLoading={action === 'confirm'} loadingText="打卡中…"
              onClick={() => void run('confirm')} onKeyDown={preventRepeat}>
              <Check />{done ? '再记一次' : '确认打卡'}
            </Button>
          </div>
        </div>
      </ModalOverlay>
    </article>
  )
}
