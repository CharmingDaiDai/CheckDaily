import { ChevronLeft, ChevronRight } from 'lucide-react'

export function YearPicker({ year, onChange }: { year: number; onChange: (year: number) => void }) {
  return (
    <div className="year-picker">
      <button className="icon-btn" aria-label="上一年" disabled={year <= 1900} onClick={() => onChange(year - 1)}><ChevronLeft size={18} /></button>
      <strong aria-live="polite">{year} 年</strong>
      <button className="icon-btn" aria-label="下一年" disabled={year >= new Date().getFullYear()}
        onClick={() => onChange(year + 1)}><ChevronRight size={18} /></button>
    </div>
  )
}
