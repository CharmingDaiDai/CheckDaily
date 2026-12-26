import { habitGlyphs } from './habitGlyphs'
import { getIcon } from './habitIconCatalog'

// Older records may store an emoji (including joined sequences) instead of a preset key.
const pictograph = /^\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*$/u
const flagOrKeycap = /^\p{Regional_Indicator}{2}$|^[0-9#*]\uFE0F?\u20E3$/u

export function HabitIcon({ icon }: { icon?: string }) {
  const preset = icon && getIcon(icon)
  if (!preset && icon && (pictograph.test(icon) || flagOrKeycap.test(icon))) return <span aria-hidden="true">{icon}</span>

  const [outline, tint] = habitGlyphs[preset ? preset.key : 'target']
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={tint} fill="currentColor" fillOpacity=".18" stroke="none" />
      <path d={outline} />
    </svg>
  )
}
