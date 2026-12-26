import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HABIT_COLORS } from '@/lib/utils'
import type { Habit } from '@/types'
import { useCreateHabit, useUpdateHabit } from '@/hooks/useHabits'
import { DEFAULT_HABIT_ICON_KEY } from '@/lib/habitIcons'
import { toast } from '@/hooks/useToast'
import { AppearancePicker } from './AppearancePicker'
import { HabitMark } from './HabitMark'

export function HabitForm({ existing, onClose, onSaved }: { existing?: Habit; onClose: () => void; onSaved?: () => void }) {
  const [name, setName] = useState(existing?.name ?? '')
  const [color, setColor] = useState(existing?.color ?? HABIT_COLORS[0])
  const [icon, setIcon] = useState(existing?.icon ?? DEFAULT_HABIT_ICON_KEY)
  const create = useCreateHabit()
  const update = useUpdateHabit()
  const busy = create.isPending || update.isPending

  async function handleSubmit(event: React.SyntheticEvent) {
    event.preventDefault()
    if (!name.trim() || busy) return
    const data = { name: name.trim(), color, icon }
    try {
      if (existing) await update.mutateAsync({ id: existing.id, ...data })
      else await create.mutateAsync(data)
      toast.success(existing ? '习惯已更新' : '已添加到今日清单')
      if (onSaved) onSaved()
      else onClose()
    } catch {
      // Mutation displays the error.
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-stack">
      <div className="form-group">
        <Label htmlFor="habit-name">习惯名称</Label>
        <div className="habit-summary">
          <HabitMark habit={{ color, icon }} />
          <Input id="habit-name" placeholder="例如，睡前阅读 20 分钟" value={name} onChange={e => setName(e.target.value)}
            maxLength={30} required disabled={busy} />
        </div>
      </div>
      <AppearancePicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
      {(create.isError || update.isError) && <p className="form-error" role="alert">习惯保存失败，请检查网络后重试。</p>}
      <div className="form-actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>取消</Button>
        <Button type="submit" disabled={!name.trim()} isLoading={busy} loadingText="保存中…">
          {existing ? '保存修改' : '创建习惯'}
        </Button>
      </div>
    </form>
  )
}
