import { WifiOff } from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'

export function OfflineBanner() {
  const online = useOnline()
  return online ? null : (
    <div className="offline-banner" role="status">
      <WifiOff size={16} />网络已断开，当前数据可能不是最新的
    </div>
  )
}
