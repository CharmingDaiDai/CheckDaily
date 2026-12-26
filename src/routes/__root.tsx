import { useEffect, useRef } from 'react'
import { createRootRouteWithContext, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useTheme } from '@/hooks/useTheme'
import { useAuthInit } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/authStore'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Toaster } from '@/components/ui/toast'
import { Spinner } from '@/components/ui/spinner'
import { OfflineBanner } from '@/components/OfflineBanner'
import { Sidebar } from '@/components/layout/Sidebar'
import { Navigation } from '@/components/layout/Navigation'
import { Brand } from '@/components/layout/Brand'
import type { RouterContext } from '@/main'

function RootLayout() {
  useAuthInit()
  useTheme()
  const { loading, user } = useAuthStore()
  const path = useRouterState({ select: (state) => state.location.pathname })
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)
  const isPublic = ['/login', '/auth/callback'].includes(path.replace(/\/$/, ''))

  useEffect(() => {
    if (!loading && !user && !isPublic) void navigate({ to: '/login', replace: true })
  }, [loading, user, isPublic, navigate])

  useEffect(() => {
    window.scrollTo(0, 0)
    main.current?.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
    const heading = document.querySelector('h1')?.textContent
    document.title = heading ? `${heading} · 打卡` : '打卡 · 习惯追踪'
  }, [path, loading])

  if (loading || (!isPublic && !user)) {
    return (
      <div className="center-page" role="status">
        <Brand />
        <span className="muted inline-pair"><Spinner variant="brand" />{loading ? '正在准备…' : '正在前往登录页…'}</span>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <OfflineBanner />
      {isPublic ? <Outlet /> : (
        <div key={user?.id} className="app-shell">
          <a href="#main" className="skip-link">跳到主要内容</a>
          <Sidebar />
          <main id="main" tabIndex={-1} ref={main}><Outlet /></main>
          <Navigation mobile />
        </div>
      )}
      <Toaster />
    </ErrorBoundary>
  )
}

export const Route = createRootRouteWithContext<RouterContext>()({ component: RootLayout })
