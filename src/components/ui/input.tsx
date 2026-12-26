import * as React from 'react'
import { Eye, EyeOff, Mail, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Label } from './label'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>
export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) =>
  <input ref={ref} className={cn('field', className)} {...props} />
)
Input.displayName = 'Input'

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) =>
  <textarea ref={ref} className={cn('field', className)} {...props} />
)
Textarea.displayName = 'Textarea'

export function SearchField({ value, onChange, placeholder, autoFocus }: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoFocus?: boolean
}) {
  const ref = React.useRef<HTMLInputElement>(null)
  return (
    <div className="field-wrap search-field">
      <Search size={17} />
      <Input ref={ref} autoFocus={autoFocus} placeholder={placeholder} aria-label={placeholder}
        value={value} onChange={event => onChange(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape') onChange('') }} />
      {value && <button type="button" aria-label="清除搜索" onClick={() => { onChange(''); ref.current?.focus() }}><X size={16} /></button>}
    </div>
  )
}

export function EmailField({ label = '邮箱地址', ...props }: InputProps & { label?: string }) {
  const id = React.useId()
  return (
    <div className="form-group">
      <Label htmlFor={id}>{label}</Label>
      <div className="field-wrap">
        <Mail size={18} />
        <Input id={id} type="email" autoComplete="email" autoCorrect="off" autoCapitalize="off"
          placeholder="name@example.com" required {...props} />
      </div>
    </div>
  )
}

export function PasswordField({ label, ...props }: InputProps & { label: string }) {
  const [visible, setVisible] = React.useState(false)
  const id = React.useId()
  return (
    <div className="form-group">
      <Label htmlFor={id}>{label}</Label>
      <div className="field-wrap">
        <Input id={id} type={visible ? 'text' : 'password'} required autoComplete="new-password" {...props} />
        <button type="button" aria-label={`${visible ? '隐藏' : '显示'}${label}`} disabled={props.disabled}
          onClick={() => setVisible(value => !value)}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  )
}
