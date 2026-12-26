import { useState } from 'react'
import { getIcon, habitPalette, suggestIcon } from '@/lib/habitIconCatalog'
import type { Habit } from '@/types'

export function useHabitAppearance(name: string, existing?: Pick<Habit, 'icon' | 'color'>, combo = false) {
  // Only new, untouched fields follow the suggestion. An explicit color survives icon changes.
  const [chosenIcon, setIcon] = useState(existing?.icon)
  const [chosenColor, setColor] = useState(existing?.color)
  const icon = chosenIcon ?? suggestIcon(name, combo)
  const color = chosenColor ?? getIcon(icon)?.color ?? existing?.color ?? habitPalette.橙色.value

  return {
    icon, color, combo, existing,
    autoIcon: chosenIcon === undefined,
    autoColor: chosenColor === undefined,
    onIcon: setIcon,
    onColor: setColor,
  }
}
