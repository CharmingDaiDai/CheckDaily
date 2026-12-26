import { useState } from 'react'
import { NotebookPen, Pencil, Trash2 } from 'lucide-react'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { EmptyState, LoadingRows, LoadError } from '@/components/ui/Feedback'
import { formatDate, formatTime } from '@/lib/utils'
import { useDeleteCheckIn, useUpdateCheckIn } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import type { CheckIn, Habit } from '@/types'
import { HabitMark } from './HabitMark'

interface CheckInDayDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dateLabel: string
  checkIns: CheckIn[]
  loading?: boolean
  retryLoad?: () => void
  habitsMap: Record<string, Pick<Habit, 'name' | 'color' | 'icon'>>
}

export function CheckInDayDetailDialog({
  open, onOpenChange, dateLabel, checkIns, habitsMap, loading, retryLoad,
}: CheckInDayDetailDialogProps) {
  const update = useUpdateCheckIn()
  const remove = useDeleteCheckIn()
  const [action, setAction] = useState<{ id: string; kind: 'edit' | 'delete' } | null>(null)
  const [note, setNote] = useState('')
  const busy = update.isPending || remove.isPending
  const records = [...checkIns].sort((a, b) => a.checked_at.localeCompare(b.checked_at))

  async function submit() {
    if (!action || busy) return
    try {
      if (action.kind === 'edit') await update.mutateAsync({ id: action.id, note: note.trim() || null })
      else await remove.mutateAsync(action.id)
      toast.success(action.kind === 'edit' ? '已保存备注' : '已删除打卡记录')
      setAction(null)
    } catch {
      // The mutation reports the error so the draft can be retried.
    }
  }

  return (
    <ModalOverlay open={open} title={`${dateLabel} · 打卡明细`} busy={busy}
      onOpenChange={value => { setAction(null); setNote(''); onOpenChange(value) }}>
      {retryLoad ? <LoadError message="当天记录加载失败" onRetry={retryLoad} />
        : loading ? <LoadingRows count={2} />
        : !records.length ? <EmptyState icon={NotebookPen} title="这一天还没有打卡记录" /> : (
        <>
          <p className="muted">共打卡 {records.length} 次</p>
          {records.map(record => {
            const habit = habitsMap[record.habit_id]
            const backdated = formatDate(record.checked_at) !== formatDate(record.created_at)
            const current = action?.id === record.id
            return (
              <article key={record.id} className="day-entry">
                <HabitMark habit={habit} />
                <div>
                  <h3>{habit?.name ?? '未知习惯'}</h3>
                  <p className="entry-time">{backdated
                    ? `补卡 · 记录于 ${formatDate(record.created_at, 'M月d日')} ${formatTime(record.created_at)}`
                    : formatTime(record.checked_at)}</p>
                </div>
                <div className="entry-actions">
                  <button className="icon-btn" aria-label={record.note ? '编辑备注' : '添加备注'} disabled={busy}
                    onClick={() => { setAction({ id: record.id, kind: 'edit' }); setNote(record.note ?? '') }}>
                    <Pencil size={16} />
                  </button>
                  <button className="icon-btn" aria-label="删除记录" disabled={busy}
                    onClick={() => setAction({ id: record.id, kind: 'delete' })}><Trash2 size={16} /></button>
                </div>
                {record.note && !(current && action.kind === 'edit') && <p className="entry-note">{record.note}</p>}
                {current && (
                  <div className="entry-editor">
                    {action.kind === 'edit'
                      ? <Textarea autoFocus value={note} disabled={busy} onChange={e => setNote(e.target.value)} rows={2} aria-label="打卡备注" placeholder="记录感受或数据…" />
                      : <p className="muted">删除后无法恢复，确定删除这条记录吗？</p>}
                    <div className="toolbar">
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => setAction(null)}>取消</Button>
                      <Button variant={action.kind === 'edit' ? 'default' : 'danger'} size="sm" isLoading={busy} onClick={submit}>
                        {action.kind === 'edit' ? '保存备注' : '确认删除'}
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </>
      )}
    </ModalOverlay>
  )
}
