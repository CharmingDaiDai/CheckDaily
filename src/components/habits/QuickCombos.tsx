import { useEffect, useRef, useState } from 'react'
import { Check, Layers, Plus, Zap } from 'lucide-react'
import { useCombos } from '@/hooks/useCombos'
import { useCheckInCombo, useDeleteCheckIn } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
import { planCombo } from '@/lib/checkInPlan'
import { LoadError, LoadingRows } from '@/components/ui/Feedback'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { Spinner } from '@/components/ui/spinner'
import { ComboForm } from './ComboForm'
import { HabitMark } from './HabitMark'
import type { Habit } from '@/types'

export function QuickCombos({ habits, counts }: { habits: Habit[]; counts: Map<string, number> }) {
  const combos = useCombos()
  const checkIn = useCheckInCombo()
  const remove = useDeleteCheckIn()
  const [open, setOpen] = useState(false)
  const [pendingId, setPendingId] = useState('')
  const lock = useRef(false)
  const lastCheckInAt = useRef(-Infinity)
  const focusTarget = useRef<HTMLButtonElement | null>(null)
  const active = new Set(habits.filter(habit => !habit.archived).map(habit => habit.id))
  const items = (combos.data ?? []).map(combo => ({
    ...combo, ...planCombo(combo.habit_ids, active, counts),
  })).sort((a, b) => Number(a.done) - Number(b.done))

  useEffect(() => {
    if (pendingId || !focusTarget.current) return
    if (document.activeElement === document.body) focusTarget.current.focus({ preventScroll: true })
    focusTarget.current = null
  }, [pendingId])

  async function submit(combo: typeof items[number], habitIds: string[], trigger: HTMLButtonElement) {
    // A completed combo can move down the list and leave another button under the pointer.
    if (lock.current || !habitIds.length || Date.now() - lastCheckInAt.current < 350) return
    lock.current = true
    focusTarget.current = trigger.parentElement?.querySelector<HTMLButtonElement>('.combo-button') ?? trigger
    setPendingId(combo.id)
    try {
      const records = await checkIn.mutateAsync({ habitIds })
      lastCheckInAt.current = Date.now()
      toast.success(`${combo.name} · 已打卡 ${records.length} 项`, {
        duration: 5200,
        action: { label: '撤销', onClick: () => remove.mutateAsync(records.map(item => item.id)) },
      })
    } catch {
      // The mutation reports the failure.
    } finally {
      lock.current = false
      setPendingId('')
    }
  }

  return (
    <section className="panel combo-panel">
      <div className="panel-head">
        <h2>快捷组合</h2>
        <button className="icon-btn" type="button" onClick={() => setOpen(true)} aria-label="新建组合"><Plus size={20} /></button>
      </div>
      {combos.isLoading ? <LoadingRows count={1} /> : combos.error ? (
        <LoadError onRetry={() => void combos.refetch()} message="组合加载失败" />
      ) : items.length ? items.map(item => {
        const { ids, completed, remaining, skipped, done } = item
        const pending = pendingId === item.id
        const partial = completed > 0 && !done
        const label = done ? '全部再记一次' : partial ? `记剩余 ${remaining.length} 项` : '一键打卡'
        return (
          <article className="combo-row" key={item.id} aria-busy={pending}>
            <HabitMark habit={item} />
            <div className="combo-description">
              <h3 title={item.name}>{item.name}</h3>
              {ids.length ? (
                <span className={done ? 'done-label' : undefined}>
                  {done && <Check size={14} strokeWidth={2.6} />}已完成 {completed} / {ids.length} 项
                </span>
              ) : <span>暂无可用习惯</span>}
              {skipped > 0 && <span>已跳过 {skipped} 项</span>}
            </div>
            {!!ids.length && (
              <div className="combo-actions" onKeyDown={event => {
                if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
              }}>
                <button type="button" className="combo-button" data-done={done} disabled={!!pendingId}
                  aria-label={`${item.name}，${pending ? '打卡中' : label}`}
                  onClick={event => void submit(item, done ? ids : remaining, event.currentTarget)}>
                  {pending ? <><Spinner variant="brand" />打卡中</> : <>{!done && <Zap size={14} />}{label}</>}
                </button>
                {partial && (
                  <button type="button" className="text-btn combo-repeat" disabled={!!pendingId}
                    aria-label={`${item.name}，全部再记一次，共 ${ids.length} 项`}
                    onClick={event => void submit(item, ids, event.currentTarget)}>全部再记一次</button>
                )}
              </div>
            )}
          </article>
        )
      }) : (
        <button className="combo-create" onClick={() => setOpen(true)}>
          <Layers size={20} />组合常做的习惯，一键打卡
        </button>
      )}
      <ModalOverlay open={open} onOpenChange={setOpen} title="新建组合">
        <ComboForm habits={habits} onClose={() => setOpen(false)} />
      </ModalOverlay>
    </section>
  )
}
