import { useState } from 'react'
import { Check } from 'lucide-react'
import { formatDate, localNoonIso } from '@/lib/utils'
import type { Habit } from '@/types'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadError, LoadingRows } from '@/components/ui/Feedback'
import { useCheckIn, useCheckIns } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import { HabitMark } from './HabitMark'

const MAX_PER_DAY = 3
const MAX_BACKDATE_DAYS = 7

interface BackdateSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  habits: Habit[]
}

export function BackdateSheet({ open, onOpenChange, habits }: BackdateSheetProps) {
  const [days] = useState(() => Array.from({ length: MAX_BACKDATE_DAYS }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - MAX_BACKDATE_DAYS + i)
    return formatDate(d)
  }))
  const yesterday = days[days.length - 1]
  const [date, setDate] = useState(yesterday)
  const [selected, setSelected] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const checkIn = useCheckIn()
  const recent = useCheckIns({ startDate: days[0], endDate: yesterday })
  const records = (recent.data ?? []).filter(row => formatDate(row.checked_at) === date)
  const remaining = Math.max(0, MAX_PER_DAY - records.filter(row => formatDate(row.created_at) !== date).length)
  const available = habits.filter(habit => !habit.archived && !records.some(row => row.habit_id === habit.id))
  const ids = selected.filter(id => available.some(h => h.id === id))
  const canSubmit = ids.length > 0 && ids.length <= remaining && !recent.error && !recent.isFetching

  async function submit() {
    if (!canSubmit || busy) return
    setBusy(true)
    try {
      const results = await Promise.allSettled(ids.map(habit_id => checkIn.mutateAsync({
        habit_id, checked_at: localNoonIso(date), note: note.trim() || undefined,
      })))
      const failed = ids.filter((_, i) => results[i].status === 'rejected')
      if (failed.length) {
        setSelected(failed)
        if (failed.length < ids.length) toast.warning(`已补 ${ids.length - failed.length} 项，请重试其余项目`)
        return
      }
      toast.success(`${formatDate(date, 'M月d日')}已补卡 ${ids.length} 项`)
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalOverlay open={open} onOpenChange={onOpenChange} busy={busy} title="补卡">
      <div className="form-stack">
        <p className="muted">可补记过去 {MAX_BACKDATE_DAYS} 天漏掉的习惯，每天最多补 {MAX_PER_DAY} 项。</p>
        <div className="date-strip" role="group" aria-label="选择补卡日期">
          {days.map(day => (
            <button key={day} type="button" disabled={busy} aria-pressed={date === day}
              aria-label={formatDate(day, 'M月d日')} onClick={() => { if (date !== day) { setDate(day); setSelected([]) } }}>
              {day === yesterday ? '昨天' : new Date(day + 'T00:00:00').toLocaleDateString('zh-CN', { weekday: 'short' })}
              <strong>{Number(day.slice(-2))}</strong>
            </button>
          ))}
        </div>
        {recent.error ? <LoadError message="补卡记录暂时不可用" onRetry={() => void recent.refetch()} />
          : recent.isLoading ? <LoadingRows count={2} /> : (
            <div className="form-group">
              <div className="quota"><strong>{formatDate(date, 'M月d日')}</strong>
                <span role="status">{remaining ? `已选 ${ids.length} / ${remaining} 项` : '当日补卡次数已用完'}</span>
              </div>
              {remaining > 0 && (available.length ? (
                <div className="choice-list">
                  {available.map(habit => {
                    const checked = ids.includes(habit.id)
                    return (
                      <button type="button" key={habit.id} aria-pressed={checked}
                        disabled={busy || (!checked && ids.length >= remaining)}
                        onClick={() => setSelected(checked ? ids.filter(id => id !== habit.id) : [...ids, habit.id])}>
                        <HabitMark habit={habit} /><span>{habit.name}</span>
                        <span className="choice-check">{checked && <Check size={13} strokeWidth={3} />}</span>
                      </button>
                    )
                  })}
                </div>
              ) : <p className="muted">这一天的习惯都已打卡。</p>)}
            </div>
          )}
        {!!available.length && remaining > 0 && !recent.error && (
          <div className="form-group">
            <Label htmlFor="backdate-note">备注（选填）</Label>
            <Textarea id="backdate-note" rows={2} disabled={busy} value={note} onChange={event => setNote(event.target.value)}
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
