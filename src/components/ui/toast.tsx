import * as Toast from '@radix-ui/react-toast'
import { X, CheckCircle2, AlertCircle, TriangleAlert, Info } from 'lucide-react'
import { useToastStore } from '@/hooks/useToast'

const icons = { success: CheckCircle2, error: AlertCircle, warning: TriangleAlert, default: Info }

export function Toaster() {
  const { toasts, dismiss } = useToastStore()
  return (
    <Toast.Provider swipeDirection="right" duration={3600}>
      {toasts.map(item => {
        const Icon = icons[item.variant ?? 'default']
        return (
          <Toast.Root key={item.id} duration={item.duration ?? 3600}
            onOpenChange={open => { if (!open) dismiss(item.id) }}
            className="toast" data-kind={item.variant}>
            <Icon size={19} />
            <Toast.Description>{item.message}</Toast.Description>
            {item.action && (
              <Toast.Action altText={item.action.label} className="text-btn" onClick={() => {
                void Promise.resolve(item.action?.onClick()).catch(() => undefined)
              }}>
                {item.action.label}
              </Toast.Action>
            )}
            <Toast.Close className="icon-btn" aria-label="关闭通知"><X size={16} /></Toast.Close>
          </Toast.Root>
        )
      })}
      <Toast.Viewport className="toast-stack" label="通知" />
    </Toast.Provider>
  )
}
