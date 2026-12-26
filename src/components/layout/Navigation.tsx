import { Link, useRouterState } from '@tanstack/react-router'
import { House, Layers, ChartNoAxesColumn, UserRound } from 'lucide-react'
import { motion } from 'motion/react'

const links = [
  { to: '/', label: '今日打卡', short: '今日', icon: House },
  { to: '/habits', label: '项目管理', short: '项目', icon: Layers },
  { to: '/stats', label: '统计分析', short: '统计', icon: ChartNoAxesColumn },
  { to: '/profile', label: '我的', short: '我的', icon: UserRound },
] as const

export function Navigation({ mobile = false }: { mobile?: boolean }) {
  const path = useRouterState({ select: (state) => state.location.pathname })

  return (
    <nav className={mobile ? 'bottom-nav' : 'rail-nav'} aria-label="主导航">
      {links.map(({ to, label, short, icon: Icon }) => {
        const active = to === path || (to !== '/' && path.startsWith(to + '/'))
        return (
          <Link key={to} to={to} activeOptions={{ exact: to === '/' }} aria-current={active ? 'page' : undefined} className="nav-item">
            {active && (
              <motion.span className="nav-mark" layoutId={mobile ? 'bottom-active' : 'rail-active'}
                transition={{ type: 'spring', stiffness: 450, damping: 38 }} />
            )}
            <Icon size={21} strokeWidth={active ? 2.35 : 1.85} />
            <span>{mobile ? short : label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
