import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

export const buttonVariants = cva('btn', {
  variants: {
    variant: {
      default: 'btn-primary',
      secondary: 'btn-tonal',
      outline: 'btn-outline',
      ghost: 'btn-ghost',
      danger: 'btn-danger',
      'danger-ghost': 'btn-danger-ghost',
    },
    size: {
      sm: 'btn-sm',
      default: '',
      lg: 'btn-lg',
      xl: 'btn-lg',
      icon: 'btn-icon',
      'icon-sm': 'btn-icon',
      'icon-lg': 'btn-icon btn-lg',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  isLoading?: boolean
  loadingText?: string
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, isLoading, loadingText = '处理中…',
    onClick, children, disabled, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    const busy = disabled || isLoading
    return (
      <Comp
        {...props}
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        type={asChild ? undefined : type}
        disabled={asChild ? undefined : busy}
        aria-disabled={busy || undefined}
        aria-busy={isLoading}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          if (busy) { event.preventDefault(); return }
          onClick?.(event)
        }}
      >
        {isLoading && !asChild
          ? <><Spinner variant={!variant || variant === 'default' || variant === 'danger' ? 'light' : 'muted'} />{loadingText}</>
          : children}
      </Comp>
    )
  }
)
Button.displayName = 'Button'
