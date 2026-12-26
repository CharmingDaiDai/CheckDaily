import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HABIT_COLORS } from '@/lib/utils'
import type { Habit, HabitCombo } from '@/types'
import { useCreateCombo, useUpdateCombo } from '@/hooks/useCombos'
import { DEFAULT_COMBO_ICON_KEY } from '@/lib/habitIcons'
import { AppearancePicker } from './AppearancePicker'
import { HabitMark } from './HabitMark'

export function ComboForm({ existing, habits, onClose, onSaved }: {
  existing?: HabitCombo; habits: Habit[]; onClose: () => void; onSaved?: () => void
}) {
  const [name, setName] = useState(existing?.name ?? '')
  const [color, setColor] = useState(existing?.color ?? HABIT_COLORS[0])
  const [icon, setIcon] = useState(existing?.icon ?? DEFAULT_COMBO_ICON_KEY)
  const [ids, setIds] = useState<string[]>(existing?.habit_ids ?? [])
  const count = habits.filter(h => ids.includes(h.id)).length
  const create = useCreateCombo()
  const update = useUpdateCombo()
  const busy = create.isPending || update.isPending

  async function handleSubmit(event: React.SyntheticEvent) {
    event.preventDefault()
    if (!name.trim() || !ids.length || busy) return
    const data = { name: name.trim(), color, icon, habit_ids: ids }
    try {
      if (existing) await update.mutateAsync({ id: existing.id, ...data })
      else await create.mutateAsync(data)
      if (onSaved) onSaved()
      else onClose()
    } catch {
      // Mutation displays the error.
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-stack">
      <div className="form-group">
        <Label htmlFor="combo-name">组合名称</Label>
        <div className="habit-summary">
          <HabitMark habit={{ color, icon }} />
          <Input id="combo-name" placeholder="例如，晨间运动" value={name} onChange={e => setName(e.target.value)}
            maxLength={30} required disabled={busy} />
        </div>
      </div>
      <fieldset className="form-group">
        <legend>包含的习惯 <span className="picker-caption">已选 {count} 项</span></legend>
        {!habits.length && <p className="muted">请先新建或恢复一项习惯。</p>}
        <div className="choice-list">
          {habits.map(habit => {
            const selected = ids.includes(habit.id)
            return (
              <button key={habit.id} type="button" aria-pressed={selected}
                onClick={() => setIds(old => selected ? old.filter(id => id !== habit.id) : [...old, habit.id])}>
                <HabitMark habit={habit} /><span>{habit.name}</span>
                <span className="choice-check">{selected && <Check size={13} strokeWidth={3} />}</span>
              </button>
            )
          })}
        </div>
        {ids.length > count && <p className="muted">另有 {ids.length - count} 项不可用，打卡时会跳过。</p>}
      </fieldset>
      <AppearancePicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} combo />
      {(create.isError || update.isError) && <p className="form-error" role="alert">组合保存失败，请检查网络后重试。</p>}
      <div className="form-actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>取消</Button>
        <Button type="submit" disabled={!name.trim() || !ids.length} isLoading={busy} loadingText="保存中…">
          {existing ? '保存修改' : '创建组合'}
        </Button>
      </div>
    </form>
  )
}
