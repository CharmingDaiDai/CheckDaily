import { useState } from 'react'
import { ModalOverlay } from './modal-overlay'
import { Button } from './button'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'danger'
  loading?: boolean
  onConfirm: () => void | Promise<void>
}

export function ConfirmDialog({
  open, onOpenChange, title, description, confirmText = '确认', cancelText = '取消',
  variant = 'default', loading = false, onConfirm,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const busy = loading || pending
  const close = () => { setFailed(false); onOpenChange(false) }

  async function confirm() {
    if (busy) return
    setPending(true)
    setFailed(false)
    try {
      await onConfirm()
      close()
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <ModalOverlay alert open={open} onOpenChange={close} title={title} busy={busy} className="confirm-box">
      <div className="form-stack">
        {description && <p className="muted">{description}</p>}
        {failed && <p className="form-error" role="alert">操作未完成，请检查网络后重试。</p>}
        <div className="form-actions">
          <Button variant="outline" onClick={close} disabled={busy}>{cancelText}</Button>
          <Button variant={variant} onClick={() => void confirm()} isLoading={busy}>{confirmText}</Button>
        </div>
      </div>
    </ModalOverlay>
  )
}
