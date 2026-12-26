import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Habit } from '@/types'
import { useCreateHabit, useUpdateHabit } from '@/hooks/useHabits'
import { useHabitAppearance } from '@/hooks/useHabitAppearance'
import { useOnline } from '@/hooks/useOnline'
import { useHabitPlans } from '@/hooks/useHabitPlans'
import { DEFAULT_PLAN, planFor, samePlan, validPlan, type HabitPlan } from '@/lib/habitPlans'
import { toast } from '@/hooks/useToast'
import { AppearancePicker } from './AppearancePicker'
import { HabitMark } from './HabitMark'
import { HabitTemplates, PlanFields } from './PlanFields'

interface HabitFormProps {
  existing?: Habit
  onClose: () => void
  onSaved?: () => void
  onBusyChange: (busy: boolean) => void
}

export function HabitForm({ existing, onClose, onSaved, onBusyChange }: HabitFormProps) {
  const [name, setName] = useState(existing?.name ?? '')
  const appearance = useHabitAppearance(name, existing)
  const { color, icon } = appearance
  const { plans, save } = useHabitPlans()
  const [initial] = useState(() => existing ? planFor(plans, existing.id) : DEFAULT_PLAN)
  const [plan, setPlan] = useState<HabitPlan>(initial)
  const [retryId, setRetryId] = useState('')
  const lock = useRef(false)
  const create = useCreateHabit()
  const update = useUpdateHabit()
  const busy = create.isPending || update.isPending
  const online = useOnline()
  const needsWrite = !retryId && (!existing || name.trim() !== existing.name || color !== existing.color || icon !== existing.icon)
  const offline = needsWrite && !online
  const canSave = !!name.trim() && validPlan(plan) && !offline

  async function handleSubmit(event: React.SyntheticEvent) {
    event.preventDefault()
    if (!canSave || busy || lock.current) return
    const data = { name: name.trim(), color, icon }
    lock.current = true
    onBusyChange(true)
    try {
      // If local storage failed after the remote write, retry only that final step.
      let id = retryId || existing?.id
      if (!id) {
        const created = await create.mutateAsync(data)
        id = created.id
      } else if (needsWrite) {
        await update.mutateAsync({ id, ...data })
      }
      if (!samePlan(initial, plan) && !save(id, plan)) {
        setRetryId(id)
        return
      }
      toast.success(existing ? '习惯已更新' : '习惯已创建')
      if (onSaved) onSaved()
      else onClose()
    } catch {
      // Mutation displays the error.
    } finally {
      lock.current = false
      onBusyChange(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-stack habit-form">
      {retryId ? (
        <p className="form-error" role="alert">习惯已保存，打卡计划未能写入本机。请检查浏览器存储权限和空间，重试不会重复创建习惯。</p>
      ) : (
        <>
          {!existing && <HabitTemplates disabled={busy} onChoose={item => {
            setName(item.name)
            setPlan({ target: item.target, days: item.days, reminder: plan.reminder })
          }} />}
          <div className="form-group">
            <Label htmlFor="habit-name">习惯名称</Label>
            <div className="habit-summary">
              <HabitMark habit={appearance} />
              <Input id="habit-name" placeholder="例如，睡前阅读 20 分钟" value={name} onChange={e => setName(e.target.value)}
                maxLength={30} required disabled={busy} />
            </div>
          </div>
          <PlanFields value={plan} onChange={setPlan} disabled={busy} />
          <AppearancePicker {...appearance} disabled={busy} />
          {offline && <p className="notice" role="status">网络恢复后可保存习惯。已有习惯可以单独调整本机计划。</p>}
          {!offline && (create.isError || update.isError) && <p className="form-error" role="alert">习惯保存失败，请检查网络后重试。</p>}
        </>
      )}
      <div className="form-actions">
        <Button variant="outline" onClick={onClose} disabled={busy}>{retryId ? '关闭' : '取消'}</Button>
        <Button type="submit" disabled={!canSave} isLoading={busy} loadingText="保存中…">
          {retryId ? '重试保存计划' : existing ? '保存修改' : '创建习惯'}
        </Button>
      </div>
    </form>
  )
}
