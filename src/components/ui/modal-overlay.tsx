import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './dialog'

interface ModalOverlayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  className?: string
  busy?: boolean
  alert?: boolean
}

export function ModalOverlay({ open, onOpenChange, title, children, className, busy, alert }: ModalOverlayProps) {
  return (
    <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value) }}>
      <DialogContent className={className} busy={busy} role={alert ? 'alertdialog' : 'dialog'}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="dialog-body">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
