import { CloudOff, RefreshCw, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'
import { Skeleton } from './skeleton'

export function EmptyState({ icon: Icon, title, detail, children }: {
  icon: LucideIcon
  title: string
  detail?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <Icon aria-hidden="true" />
      <h3>{title}</h3>
      {detail && <p className="muted">{detail}</p>}
      {children}
    </div>
  )
}

export function LoadError({ onRetry, message = '数据未能同步，请检查网络后重试。' }: {
  onRetry: () => void
  message?: string
}) {
  return (
    <div className="notice" role="alert">
      <CloudOff size={18} /><span>{message}</span>
      <Button size="sm" variant="outline" onClick={onRetry}><RefreshCw />重试</Button>
    </div>
  )
}

export function LoadingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="loading-rows" role="status" aria-label="加载中">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} />)}
    </div>
  )
}
