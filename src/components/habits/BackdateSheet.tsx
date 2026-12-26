import { useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { formatDate, localNoonIso, shiftDay, today } from '@/lib/dates'
import { planFor, weekdayOf, type HabitPlans } from '@/lib/habitPlans'
import { MAX_BACKDATE_DAYS, MAX_PER_DAY, planBackdate } from '@/lib/checkInPlan'
import type { Habit } from '@/types'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadError, LoadingRows } from '@/components/ui/Feedback'
import { useCheckInCombo, useCheckIns, useDeleteCheckIn } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import { HabitMark } from './HabitMark'

type Draft = { selected: string[]; note: string }

interface BackdateSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  habits: Habit[]
  plans: HabitPlans
}

export function BackdateSheet({ open, onOpenChange, habits, plans }: BackdateSheetProps) {
  const [days] = useState(() => {
    const current = today()
    return Array.from({ length: MAX_BACKDATE_DAYS }, (_, i) => shiftDay(current, i - MAX_BACKDATE_DAYS))
  })
  const yesterday = days[days.length - 1]
  const [date, setDate] = useState(yesterday)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [failedDate, setFailedDate] = useState('')
  const { selected, note } = drafts[date] ?? { selected: [], note: '' }
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const checkIn = useCheckInCombo()
  const remove = useDeleteCheckIn()
  const recent = useCheckIns({ startDate: days[0], endDate: yesterday })
  const { available, remaining, ids, counts } = planBackdate(habits, recent.data ?? [], date, selected, plans)
  const unavailable = recent.error || (recent.isPaused && !recent.data)
  const weekday = weekdayOf(date)
  const canSubmit = ids.length > 0 && ids.length <= remaining && !!recent.data && !unavailable && !recent.isFetching && !recent.isPaused

  function updateDraft(draft: Draft) {
    setDrafts(previous => ({ ...previous, [date]: draft }))
    if (failedDate === date) setFailedDate('')
  }

  async function submit() {
    if (!canSubmit || busy || lock.current) return
    lock.current = true
    setBusy(true)
    setFailedDate('')
    try {
      const records = await checkIn.mutateAsync({
        habitIds: ids, checkedAt: localNoonIso(date), note: note.trim() || undefined, backdate: true,
      })
      toast.success(`${formatDate(date, 'M月d日')}已补卡 ${records.length} 项`, {
        duration: 5200,
        action: { label: '撤销', onClick: () => remove.mutateAsync(records.map(record => record.id)) },
      })
      onOpenChange(false)
    } catch {
      // The mutation reconciles every affected window before allowing a retry.
      setFailedDate(date)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <ModalOverlay open={open} onOpenChange={onOpenChange} busy={busy} title="补卡">
      <div className="form-stack">
        <p className="muted">可补记过去 {MAX_BACKDATE_DAYS} 天，每天最多 {MAX_PER_DAY} 项，每项限补 1 次。目标和休息日按本机计划计算。</p>
        <div className="date-strip" role="group" aria-label="选择补卡日期">
          {days.map(day => (
            <button key={day} type="button" disabled={busy} aria-pressed={date === day}
              aria-label={formatDate(day, 'M月d日')} onClick={() => setDate(day)}>
              {day === yesterday ? '昨天' : new Date(day + 'T00:00:00').toLocaleDateString('zh-CN', { weekday: 'short' })}
              <strong>{Number(day.slice(-2))}</strong>
            </button>
          ))}
        </div>
        {unavailable ? <LoadError message="补卡记录暂时不可用" onRetry={() => void recent.refetch()} />
          : recent.isPending ? <LoadingRows count={2} /> : (
            <div className="form-group">
              <div className="quota"><strong>{formatDate(date, 'M月d日')}</strong>
                <span role="status">{remaining ? `已选 ${ids.length} / ${remaining} 项` : '当日补卡次数已用完'}</span>
              </div>
              {failedDate === date && (
                <p className="notice" role="status">{ids.length
                  ? '已刷新记录，请核对选项和备注后重试。'
                  : '已刷新记录，原选项已不在可补列表中。'}</p>
              )}
              {ids.length > remaining && remaining > 0 && (
                <p className="form-error" role="alert">可补次数已更新，请最多选择 {remaining} 项。</p>
              )}
              {remaining > 0 && (available.length ? (
                <div className="choice-list" role="group" aria-label="可补卡习惯">
                  {available.map(habit => {
                    const checked = ids.includes(habit.id)
                    const plan = planFor(plans, habit.id)
                    const rest = !plan.days.includes(weekday)
                    return (
                      <button type="button" key={habit.id} aria-pressed={checked}
                        disabled={busy || (!checked && ids.length >= remaining)}
                        onClick={() => updateDraft({ selected: checked ? ids.filter(id => id !== habit.id) : [...ids, habit.id], note })}>
                        <HabitMark habit={habit} />
                        <span>{habit.name}
                          {rest ? <small>休息日</small> : plan.target > 1 &&
                            <small>已记 {counts.get(habit.id) ?? 0} / {plan.target} 次</small>}
                        </span>
                        <span className="choice-check">{checked && <Check size={13} strokeWidth={3} />}</span>
                      </button>
                    )
                  })}
                </div>
              ) : <p className="muted">这一天没有可补记的习惯。</p>)}
            </div>
          )}
        {!!available.length && remaining > 0 && recent.data && !unavailable && (
          <div className="form-group">
            <Label htmlFor="backdate-note">备注（选填）</Label>
            <Textarea id="backdate-note" rows={2} disabled={busy} value={note} onChange={event => updateDraft({ selected: ids, note: event.target.value })}
              placeholder="备注会保存到每条补卡记录里" />
          </div>
        )}
        <div className="form-actions">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>取消</Button>
          <Button onClick={submit} disabled={!canSubmit} isLoading={busy} loadingText="补卡中…">
            确认补卡{ids.length ? ` (${ids.length})` : ''}
          </Button>
        </div>
      </div>
    </ModalOverlay>
  )
}
