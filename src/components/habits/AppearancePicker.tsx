import { Check } from 'lucide-react'
import { COMBO_ICON_OPTIONS, HABIT_ICON_OPTIONS, HabitIcon, getHabitIconLabel } from '@/lib/habitIcons'
import { HABIT_COLORS } from '@/lib/utils'

const colorNames = ['橙色', '红色', '粉色', '紫色', '靛蓝', '蓝色', '青色', '绿松石', '绿色', '黄绿', '黄色', '琥珀']

export function AppearancePicker({ icon, color, onIcon, onColor, combo }: {
  icon: string; color: string; onIcon: (icon: string) => void; onColor: (color: string) => void; combo?: boolean
}) {
  const options = combo ? COMBO_ICON_OPTIONS : HABIT_ICON_OPTIONS
  return (
    <>
      <fieldset className="form-group">
        <legend>图标 <span className="picker-caption">{getHabitIconLabel(icon)}</span></legend>
        <div className="picker-grid">
          {options.map(item => (
            <button type="button" key={item.key} aria-label={item.label} title={item.label}
              aria-pressed={icon === item.key} onClick={() => onIcon(item.key)}>
              <HabitIcon icon={item.key} size={21} color={icon === item.key ? color : 'currentColor'} />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="form-group">
        <legend>颜色</legend>
        <div className="color-picker">
          {HABIT_COLORS.map((item, index) => (
            <button key={item} type="button" aria-label={colorNames[index]} aria-pressed={color === item}
              onClick={() => onColor(item)} style={{ color: item }}>
              <span>{item === color && <Check size={16} strokeWidth={3} color="white" />}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  )
}
