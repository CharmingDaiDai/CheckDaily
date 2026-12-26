import { useRef, useState } from 'react'
import { Layers, Plus, Zap } from 'lucide-react'
import { useCombos } from '@/hooks/useCombos'
import { useCheckInCombo, useDeleteCheckIn } from '@/hooks/useCheckIns'
import { toast } from '@/hooks/useToast'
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
  const active = new Map(habits.map(habit => [habit.id, habit]))
  const items = (combos.data ?? []).map(combo => {
    const ids = combo.habit_ids.filter(id => active.has(id))
    const done = ids.length > 0 && ids.every(id => counts.has(id))
    return { ...combo, ids, done }
  }).sort((a, b) => Number(a.done) - Number(b.done))

  async function submit(combo: typeof items[number]) {
    if (lock.current || !combo.ids.length) return
    lock.current = true
    setPendingId(combo.id)
    try {
      const records = await checkIn.mutateAsync({ habitIds: combo.ids })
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
      ) : items.length ? items.map(item => (
        <button key={item.id} type="button" className="combo-button"
          disabled={!!pendingId || !item.ids.length} onClick={() => void submit(item)}
          aria-label={`${item.done ? '再次' : ''}打卡组合：${item.name}，${item.ids.length} 项`}>
          <HabitMark habit={item} />
          <span className="combo-description">
            <strong>{item.name}</strong>
            <span>{item.ids.length ? `${item.ids.length} 项${item.done ? ' · 已完成，可再记' : ' · 一键打卡'}` : '暂无可用习惯'}
              {item.ids.length < item.habit_ids.length && item.ids.length > 0 && '，已跳过归档项'}</span>
          </span>
          {item.id === pendingId ? <Spinner variant="brand" /> : <Zap size={17} />}
        </button>
      )) : (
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
