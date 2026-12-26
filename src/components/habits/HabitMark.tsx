import { HabitIcon } from '@/lib/habitIcons'
import { swatches } from '@/lib/habitIconCatalog'
import type { Habit } from '@/types'

export function HabitMark({ habit }: { habit?: Pick<Habit, 'color' | 'icon'> }) {
  const color = habit?.color || '#768379'
  const ink = swatches.find(swatch => swatch.value === color)?.ink ?? `color-mix(in srgb, ${color} 78%, #252820)`
  return (
    <span aria-hidden="true" className="habit-mark"
      style={{ color: ink, backgroundColor: `color-mix(in srgb, ${color} 12%, white)` }}>
      <HabitIcon icon={habit?.icon} />
    </span>
  )
}
