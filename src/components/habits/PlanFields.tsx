import { useId, useState } from 'react'
import { Bell, CalendarDays, ChevronDown, LayoutGrid, Minus, Plus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { getIcon, suggestIcon } from '@/lib/habitIconCatalog'
import {
  DAILY, WORKDAYS, WEEKEND, WEEKDAYS, MAX_TARGET, planLabel, templates, type HabitPlan,
} from '@/lib/habitPlans'
import { HabitMark } from './HabitMark'

export function HabitTemplates({ onChoose, disabled }: {
  onChoose: (template: typeof templates[number]) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="habit-templates">
      <button type="button" className="text-btn brand-link" disabled={disabled} aria-expanded={open}
        aria-controls={id} onClick={() => setOpen(!open)}>
        <LayoutGrid />常用模板<ChevronDown />
      </button>
      <div hidden={!open} id={id}>
        <p className="muted">填入名称和计划，保留手选图标和颜色。</p>
        <div className="template-options">
          {templates.map(item => {
            const icon = suggestIcon(item.name, false)
            return (
              <button key={item.name} type="button" disabled={disabled} onClick={() => {
                onChoose(item)
                setOpen(false)
              }}>
                <HabitMark habit={{ icon, color: getIcon(icon)!.color }} />
                <span>{item.name}<small>{planLabel(item)}</small></span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function PlanFields({ value, onChange, disabled }: {
  value: HabitPlan
  onChange: (plan: HabitPlan) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { target, days, reminder } = value
  const invalidTime = reminder === ''
  function changeDays(next: number[]) {
    if (next.length) onChange({ ...value, days: next })
  }
  function toggle(day: number) {
    changeDays(days.includes(day) ? days.filter(n => n !== day) : [...days, day].sort((a, b) => a - b))
  }

  return (
    <fieldset className="plan-fields" disabled={disabled}>
      <button type="button" className="plan-summary" aria-expanded={open} aria-controls={id}
        onClick={() => {
          if (invalidTime) onChange({ ...value, reminder: undefined })
          setOpen(!open)
        }}>
        <CalendarDays size={18} />
        <span>打卡计划<small>{planLabel(value)}</small></span>
        <ChevronDown size={18} />
      </button>
      <div id={id} hidden={!open}>
        <div className="plan-editor">
          <div className="plan-line">
            <label htmlFor={id + '-goal'}>单日目标</label>
            <div className="plan-stepper">
              <button type="button" aria-label="减少目标次数" disabled={target <= 1}
                onClick={() => onChange({ ...value, target: target - 1 })}><Minus size={16} /></button>
              <input id={id + '-goal'} inputMode="numeric" type="number" min={1} max={MAX_TARGET} step={1}
                required value={target || ''} onChange={event => {
                  const n = Number(event.target.value)
                  if (Number.isInteger(n) && n >= 0 && n <= MAX_TARGET) onChange({ ...value, target: n })
                }} onBlur={() => { if (!target) onChange({ ...value, target: 1 }) }} />
              <span>次</span>
              <button type="button" aria-label="增加目标次数" disabled={target >= MAX_TARGET}
                onClick={() => onChange({ ...value, target: target + 1 })}><Plus size={16} /></button>
            </div>
          </div>
          <div>
            <div className="plan-line">
              <span>重复日期</span>
              <div className="plan-presets">
                {([['每天', DAILY], ['周一至五', WORKDAYS], ['周末', WEEKEND]] as const).map(([title, option]) => (
                  <button type="button" key={title} onClick={() => changeDays(option)}
                    aria-pressed={days.join() === option.join()}>{title}</button>
                ))}
              </div>
            </div>
            <div className="plan-days" role="group" aria-label="选择每周打卡日期">
              {DAILY.map(day => (
                <button key={day} type="button" aria-label={'星期' + WEEKDAYS[day - 1]}
                  aria-pressed={days.includes(day)} disabled={days.length === 1 && days[0] === day}
                  title={days.length === 1 && days[0] === day ? '至少保留一天' : undefined}
                  onClick={() => toggle(day)}>{WEEKDAYS[day - 1]}</button>
              ))}
            </div>
          </div>
          <div className="plan-line">
            <label className="plan-alert">
              <input type="checkbox" checked={reminder !== undefined} onChange={event =>
                onChange({ ...value, reminder: event.target.checked ? '09:00' : undefined })} />
              <Bell size={16} />首页提醒
            </label>
            {reminder !== undefined && <Input type="time" required aria-label="提醒时间" value={reminder}
              onChange={event => onChange({ ...value, reminder: event.target.value })} />}
          </div>
          {invalidTime && <p className="form-error" role="alert">请选择时间，收起计划将关闭未设时间的提醒。</p>}
          <p className="muted">计划保存在本机，可随备份迁移。到点未完成时仅在首页提醒。</p>
        </div>
      </div>
    </fieldset>
  )
}
