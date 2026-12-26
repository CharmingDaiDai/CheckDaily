import { useRef, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { useHabitAppearance } from '@/hooks/useHabitAppearance'
import { getIcon, iconCategories, pickerKeys, swatches, type IconCategory } from '@/lib/habitIconCatalog'
import { HabitMark } from './HabitMark'

type PickerProps = ReturnType<typeof useHabitAppearance> & { disabled: boolean }

export function AppearancePicker({
  icon, color, combo, existing, onIcon, onColor, autoIcon, autoColor, disabled,
}: PickerProps) {
  const [category, setCategory] = useState<IconCategory>('常用')
  const [query, setQuery] = useState<string | null>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const searching = query !== null
  const keys = pickerKeys(category, query ?? '', combo, icon, existing?.icon)
  const originalColor = existing?.color
  const colors = originalColor && !swatches.some(item => item.value === originalColor)
    ? [...swatches, { name: '原颜色', value: originalColor, ink: 'var(--ink)' }]
    : swatches

  function closeSearch() {
    setQuery(null)
    searchButton.current?.focus({ preventScroll: true })
  }

  function toggleAutoIcon() {
    onIcon(autoIcon ? icon : undefined)
    if (!autoIcon) {
      setCategory('常用')
      setQuery(null)
    }
  }

  function chooseIcon(key: string) {
    onIcon(key)
    if (searching) setCategory('常用')
  }

  return (
    <>
      <fieldset className="form-group appearance-picker" disabled={disabled} aria-label="图标"
        data-escape-handled={searching || undefined}
        onKeyDown={event => {
          if (!searching || event.key !== 'Escape' || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (query) {
            setQuery('')
            searchInput.current?.focus()
          } else closeSearch()
        }}>
        <div className="picker-heading">
          <span>图标<span className="picker-caption" aria-live="polite">{getIcon(icon)?.label ?? '原图标'}</span></span>
          <button type="button" className="picker-switch" role="switch" aria-checked={autoIcon}
            onClick={toggleAutoIcon}>跟随名称</button>
          <button type="button" className="picker-search-toggle" ref={searchButton} aria-expanded={searching}
            aria-label={searching ? '退出搜索' : '搜索图标'} onClick={() => searching ? closeSearch() : setQuery('')}>
            {searching ? <X size={17} /> : <Search size={17} />}
            {searching ? '收起' : '搜索'}
          </button>
        </div>
        {searching ? (
          <div className="field-wrap search-field">
            <Search size={17} />
            <Input type="search" ref={searchInput} autoFocus autoComplete="off" value={query}
              placeholder="搜索图标，如跑步、单词、yoga" aria-label="搜索全部图标"
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault()
              }} />
            {query && <button type="button" aria-label="清除搜索" onClick={() => {
              setQuery('')
              searchInput.current?.focus()
            }}><X size={16} /></button>}
          </div>
        ) : (
          <div className="picker-categories" role="group" aria-label="图标分类">
            {iconCategories.map(item => (
              <button key={item} type="button" aria-pressed={category === item}
                onClick={() => setCategory(item)}>{item}</button>
            ))}
          </div>
        )}
        {keys.length ? (
          <div className="picker-grid" data-dense={keys.length > 12} role="group"
            aria-label={query ? `找到 ${keys.length} 个图标` : category}>
            {keys.map(key => {
              const option = getIcon(key)
              const selected = icon === key
              const tone = selected ? color : option?.color ?? originalColor ?? color
              return (
                <button type="button" key={key} aria-pressed={selected} onClick={() => chooseIcon(key)}>
                  <span className="picker-symbol">
                    <HabitMark habit={{ icon: key, color: tone }} />
                    {selected && <span className="picker-tick"><Check size={11} strokeWidth={3.5} /></span>}
                  </span>
                  <span>{option?.label ?? '原图标'}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="picker-empty" role="status">
            没有找到匹配的图标
            <button type="button" className="text-btn brand-link" onClick={closeSearch}>返回分类</button>
          </div>
        )}
      </fieldset>
      <fieldset className="form-group appearance-picker" disabled={disabled} aria-label="颜色">
        <div className="picker-heading">
          <span>颜色<span className="picker-caption">{colors.find(item => item.value === color)?.name}</span></span>
          <button type="button" className="picker-switch" role="switch" aria-checked={autoColor}
            onClick={() => onColor(autoColor ? color : undefined)}>跟随图标</button>
        </div>
        <div className="color-picker">
          {colors.map(item => (
            <button key={item.value} type="button" aria-label={item.name} title={item.name}
              aria-pressed={color === item.value} onClick={() => onColor(item.value)} style={{ color: item.ink }}>
              <span style={{ backgroundColor: item.value }}>
                {item.value === color && <Check size={16} strokeWidth={3} color="var(--ink)" />}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  )
}
