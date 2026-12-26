import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { Avatar, Brand } from './Brand'
import { Navigation } from './Navigation'

export function Sidebar() {
  const email = useAuthStore((state) => state.user?.email)
  return (
    <aside className="sidebar">
      <Link className="home-link" to="/" aria-label="打卡首页"><Brand /></Link>
      <Navigation />
      <Link className="rail-user" to="/profile" aria-label="账户设置">
        <Avatar email={email} />
        <span className="rail-user-info">
          <strong>{email?.split('@')[0] || '我的账户'}</strong>
          <span>{email}</span>
        </span>
        <ChevronRight size={16} />
      </Link>
    </aside>
  )
}
