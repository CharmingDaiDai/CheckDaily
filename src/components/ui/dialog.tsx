import * as React from 'react'
import * as Primitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = Primitive.Root
export const DialogTrigger = Primitive.Trigger
export const DialogClose = Primitive.Close
export const DialogTitle = Primitive.Title
export const DialogDescription = Primitive.Description

export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof Primitive.Content>,
  React.ComponentPropsWithoutRef<typeof Primitive.Content> & { busy?: boolean }
>(({ className, children, busy, onCloseAutoFocus, onOpenAutoFocus, ...props }, ref) => {
  const beforeOpen = React.useRef<HTMLElement | null>(null)
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="dialog-overlay">
        <Primitive.Content
          ref={ref}
          aria-describedby={undefined}
          aria-busy={busy}
          className={cn('dialog-box', className)}
          onEscapeKeyDown={event => {
            // Radix captures Escape before nested controls can handle it.
            if (event.isComposing || (event.target instanceof Element && event.target.closest('[data-escape-handled]'))) {
              event.preventDefault()
            }
          }}
          onOpenAutoFocus={event => {
            beforeOpen.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            onOpenAutoFocus?.(event)
          }}
          onCloseAutoFocus={event => {
            onCloseAutoFocus?.(event)
            const target = beforeOpen.current
            if (!event.defaultPrevented && target?.isConnected && target !== document.body) {
              event.preventDefault()
              target.focus({ preventScroll: true })
            }
          }}
          {...props}
        >
          {children}
          <DialogClose className="dialog-close" aria-label="关闭" disabled={busy}><X size={20} /></DialogClose>
        </Primitive.Content>
      </Primitive.Overlay>
    </Primitive.Portal>
  )
})
DialogContent.displayName = 'DialogContent'

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('dialog-head', className)} {...props} />
}
