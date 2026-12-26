import { useEffect, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AlertCircle } from 'lucide-react'
import { Brand } from '@/components/layout/Brand'
import { Spinner } from '@/components/ui/spinner'
import { initializeAuth, getAuthCallbackError, authErrorMessage } from '@/lib/auth'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'

function AuthCallback() {
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        await initializeAuth()
        if (!active) return
        const callbackError = getAuthCallbackError()
        if (callbackError) {
          setError(callbackError)
          return
        }
        if (!useAuthStore.getState().session) {
          setError('未获取到登录会话。请重新发送魔法链接，或使用密码登录。')
          return
        }
        await navigate({ to: '/', replace: true })
      } catch (reason) {
        if (active) setError(authErrorMessage(reason))
      }
    })()
    return () => { active = false }
  }, [navigate])

  return (
    <main className="center-page">
      <Brand />
      <section className="panel callback-panel">
        {error ? (
          <>
            <AlertCircle size={28} />
            <h1>未能完成登录</h1>
            <p role="alert" className="muted">{error}</p>
            <Button onClick={() => void navigate({ to: '/login', replace: true })}>返回登录</Button>
          </>
        ) : (
          <p role="status" className="inline-pair muted"><Spinner variant="brand" />正在验证登录会话…</p>
        )}
      </section>
    </main>
  )
}

export const Route = createFileRoute('/auth/callback')({ component: AuthCallback })
