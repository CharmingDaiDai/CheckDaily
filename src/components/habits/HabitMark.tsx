import { HabitIcon } from '@/lib/habitIcons'
import type { Habit } from '@/types'

export function HabitMark({ habit }: { habit?: Pick<Habit, 'color' | 'icon'> }) {
  const color = habit?.color || '#768379'
  return (
    <span aria-hidden="true" className="habit-mark"
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 12%, white)` }}>
      <HabitIcon icon={habit?.icon} color={color} size={22} />
    </span>
  )
}
