import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import {
  DEFAULT_DASHBOARD, GROUP_NAME_LIMIT, moveHabit, normalizeDashboard, sortHabits,
  type DashboardPreferences,
} from '@/lib/dashboard'
import type { Habit } from '@/types'
import { HabitMark } from './HabitMark'

interface DashboardSettingsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  habits: Habit[]
  value: DashboardPreferences
  onSave: (next: DashboardPreferences) => boolean
}

const displayOptions = [
  ['compact', '紧凑视图'],
  ['collapsed', '默认折叠已完成'],
  ['showWeek', '显示近 7 天'],
  ['showCombos', '显示快捷组合'],
  ['grouped', '按分组显示'],
] as const

const sortOptions = [
  ['created', '创建时间'], ['name', '名称'], ['custom', '自定义'],
] as const

export function DashboardSettings({ open, ...props }: DashboardSettingsProps) {
  return (
    <ModalOverlay open={open} onOpenChange={props.onOpenChange} title="首页设置" className="dashboard-settings">
      {open && <SettingsForm {...props} />}
    </ModalOverlay>
  )
}

// Keep rows stationary while dragging so the pointer stays captured even during auto-scroll.
function useReorder(onMove: (index: number, offset: number) => void) {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const cancel = useRef<(() => void) | null>(null)
  useEffect(() => () => cancel.current?.(), [])

  function start(event: ReactPointerEvent<HTMLSpanElement>, from: number) {
    if (event.button !== 0 || !event.isPrimary || cancel.current) return
    const { currentTarget: handle, pointerId } = event
    const list = handle.closest('ol')
    const body = handle.closest('.dialog-body')
    if (!list || !body) return
    event.preventDefault()
    handle.setPointerCapture(pointerId)
    const rows = Array.from(list.children)
    let y = event.clientY
    let to = from
    let frame = 0
    setDrag({ from, to })

    function update() {
      if (!list || !body) return
      const { top, bottom } = body.getBoundingClientRect()
      const footer = body.querySelector('.form-actions')?.getBoundingClientRect().top ?? bottom
      const delta = y < top + 36 ? -8 : y > footer - 36 ? 8 : 0
      const previous = body.scrollTop
      if (delta) body.scrollTop += delta
      const index = rows.findIndex(row => y < row.getBoundingClientRect().bottom)
      const target = index < 0 ? rows.length - 1 : index
      if (target !== to) {
        to = target
        setDrag({ from, to })
      }
      if (body.scrollTop !== previous) frame = requestAnimationFrame(update)
    }

    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      y = e.clientY
      cancelAnimationFrame(frame)
      update()
    }

    function stop() {
      cancelAnimationFrame(frame)
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', finish)
      handle.removeEventListener('lostpointercapture', stop)
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
      cancel.current = null
      setDrag(null)
    }

    function finish(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      stop()
      if (from !== to) onMove(from, to - from)
    }

    cancel.current = stop
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', finish)
    handle.addEventListener('lostpointercapture', stop)
  }
  return { drag, start, cancel: () => cancel.current?.() }
}

function SettingsForm({ habits, value, onSave, onOpenChange }: Omit<DashboardSettingsProps, 'open'>) {
  const [draft, setDraft] = useState(value)
  const [announcement, setAnnouncement] = useState('')
  const [failed, setFailed] = useState(false)
  const listId = useId()
  const custom = draft.sort === 'custom'
  const ordered = sortHabits(habits, draft)
  const names = new Set(ordered.map(habit => draft.groups[habit.id]?.trim()).filter(Boolean))

  const reorder = useReorder(move)

  function move(index: number, offset: number, button?: HTMLButtonElement) {
    if (!ordered[index + offset]) return
    setDraft({ ...draft, order: moveHabit(ordered, draft.order, index, offset) })
    setAnnouncement(`${ordered[index].name}已移至第 ${index + offset + 1} 项`)
    if (!button) return
    requestAnimationFrame(() => {
      if (!button.isConnected) return
      button.focus({ preventScroll: true })
      button.scrollIntoView({ block: 'nearest' })
    })
  }

  function save() {
    if (onSave(normalizeDashboard(draft))) onOpenChange(false)
    else setFailed(true)
  }

  return (
    <div className="form-stack" data-escape-handled={reorder.drag ? '' : undefined}
      onKeyDown={event => { if (event.key === 'Escape') reorder.cancel() }}>
      <p className="muted">仅对本机当前账号生效，支持随数据备份。</p>
      <fieldset className="form-group">
        <legend>习惯排序</legend>
        <div className="segments">
          {sortOptions.map(([key, label]) => (
            <button key={key} type="button" className="segment" aria-pressed={draft.sort === key}
              data-state={draft.sort === key ? 'active' : 'inactive'}
              onClick={() => setDraft({ ...draft, sort: key })}>{label}</button>
          ))}
        </div>
      </fieldset>
      <div className="preference-switches">
        {displayOptions.map(([key, label]) => (
          <label key={key}>
            {label}
            <input type="checkbox" role="switch" checked={draft[key]}
              onChange={event => setDraft({ ...draft, [key]: event.target.checked })} />
          </label>
        ))}
      </div>
      {!!ordered.length && (custom || draft.grouped) && (
        <section className="preference-habits">
          <h3>{custom ? draft.grouped ? '顺序与分组' : '自定义顺序' : '习惯分组'}</h3>
          {custom && <p className="muted">拖动左侧手柄或点击箭头排序。新习惯排在最后。</p>}
          {draft.grouped && (
            <>
              <p className="muted">组名相同的习惯归为一组，按首项排序，未分组排在最后。</p>
              <datalist id={listId}>
                {[...names].map(name => <option key={name} value={name} />)}
              </datalist>
            </>
          )}
          <ol>
            {ordered.map((habit, index) => (
              <li key={habit.id} data-dragging={reorder.drag?.from === index}
                data-drop={reorder.drag?.to === index && reorder.drag.from !== index
                  ? reorder.drag.from < index ? 'after' : 'before' : undefined}>
                <div className="preference-icon">
                  {custom && <span className="drag-handle" aria-hidden="true"
                    onPointerDown={event => reorder.start(event, index)}><GripVertical size={18} /></span>}
                  <HabitMark habit={habit} />
                </div>
                <span className="preference-name">{habit.name}</span>
                {custom && (
                  <div className="preference-move">
                    <button type="button" className="icon-btn" aria-label={`上移：${habit.name}`}
                      aria-disabled={index === 0} onClick={event => move(index, -1, event.currentTarget)}>
                      <ArrowUp size={18} />
                    </button>
                    <button type="button" className="icon-btn" aria-label={`下移：${habit.name}`}
                      aria-disabled={index === ordered.length - 1} onClick={event => move(index, 1, event.currentTarget)}>
                      <ArrowDown size={18} />
                    </button>
                  </div>
                )}
                {draft.grouped && (
                  <Input list={listId} aria-label={`分组：${habit.name}`} maxLength={GROUP_NAME_LIMIT}
                    autoComplete="off" placeholder="未分组" value={draft.groups[habit.id] ?? ''}
                    onChange={event => setDraft({ ...draft, groups: { ...draft.groups, [habit.id]: event.target.value } })} />
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      <span className="sr-only" role="status">{announcement}</span>
      {failed && <p className="form-error" role="alert">设置保存失败，当前修改已保留，请重试。</p>}
      <div className="form-actions">
        <button type="button" className="text-btn" onClick={() => {
          setDraft(DEFAULT_DASHBOARD)
          setAnnouncement('已恢复默认设置，保存后生效')
        }}><RotateCcw size={15} />恢复默认</button>
        <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
        <Button onClick={save}>保存</Button>
      </div>
    </div>
  )
}
