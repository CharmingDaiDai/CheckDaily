import { useId } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'

const themes = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
] as const

export function ThemePicker() {
  const { theme, resolved, temporary, setTheme } = useTheme()
  const id = useId()
  return (
    <section className="panel theme-picker">
      <div>
        <h2 id={id}>外观</h2>
        <p className="muted" role="status">
          当前为{resolved === 'dark' ? '深色' : '浅色'} · {temporary ? '无法保存，仅本页生效' : '仅在此设备生效'}
        </p>
      </div>
      <fieldset aria-labelledby={id}>
        {themes.map(({ value, label, icon: Icon }) => (
          <label key={value}>
            <input type="radio" name={id} value={value} checked={theme === value} onChange={() => setTheme(value)} />
            <span><Icon size={17} aria-hidden="true" />{label}</span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}
