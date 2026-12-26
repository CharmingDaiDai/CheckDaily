import { useState, useEffect, useRef } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowRight, MailCheck } from 'lucide-react'
import { Brand } from '@/components/layout/Brand'
import { Button } from '@/components/ui/button'
import { EmailField, Input, PasswordField } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { sendMagicLink, verifyEmailCode, signInWithPassword, signUpWithPassword, getCurrentAuth } from '@/hooks/useAuth'
import { authErrorMessage, getAuthCallbackError } from '@/lib/auth'
import { useAuthStore } from '@/store/authStore'

type Mode = 'link' | 'password' | 'register'

function LoginPage() {
  const user = useAuthStore(state => state.user)
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('link')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() => getAuthCallbackError() ?? '')
  const submitting = useRef(false)
  const link = mode === 'link'
  const register = mode === 'register'

  useEffect(() => {
    if (user && !getAuthCallbackError()) void navigate({ to: '/', replace: true })
  }, [user, navigate])

  function changeMode(next: Mode) {
    if (submitting.current) return
    setMode(next)
    setSent(false)
    setError('')
    setCode('')
    setPassword('')
    setConfirm('')
  }

  async function submit(event: React.SyntheticEvent) {
    event.preventDefault()
    if (!email.trim() || submitting.current) return
    if (register && password.length < 8) { setError('密码至少需要 8 位。'); return }
    if (register && password !== confirm) { setError('两次输入的密码不一致。'); return }
    if (link && sent && !code.trim()) return

    submitting.current = true
    setBusy(true)
    setError('')
    try {
      if (link && !sent) {
        await sendMagicLink(email)
        setSent(true)
      } else if (link) {
        await verifyEmailCode(email, code)
      } else if (register) {
        const data = await signUpWithPassword(email, password)
        if (!data.session) {
          setPassword('')
          setConfirm('')
          setSent(true)
        }
      } else {
        await signInWithPassword(email, password)
      }
      // Successful sessions are handled by the auth store subscription above.
    } catch (reason) {
      setError(authErrorMessage(reason))
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  const action = link ? sent ? '验证并登录' : '发送登录链接' : register ? '创建账号' : '登录'
  const loadingText = link ? sent ? '验证中…' : '发送中…' : register ? '注册中…' : '登录中…'

  return (
    <main className="auth-page">
      <section className="auth-cover" aria-label="打卡 · 习惯追踪">
        <Brand />
        <div className="cover-copy">
          <p>每天，向前一步。</p>
          <span>记录习惯，也看见自己的坚持。</span>
        </div>
        <img src="/trail.svg" alt="" className="trail" />
      </section>
      <section className="auth-main">
        <div className="auth-form">
          <header aria-live="polite">
            {sent && <MailCheck size={32} />}
            <h1>{sent ? link ? '请查收登录邮件' : '请验证邮箱' : register ? '创建账号' : '欢迎回来'}</h1>
            {sent ? (
              <p>邮件已发送至 <strong>{email.trim()}</strong>。{link ? '请打开最新邮件中的登录链接。' : '请点击邮件中的链接完成账号验证。'}</p>
            ) : <p>{register ? '使用邮箱注册，开始记录你的习惯。' : '登录后继续记录今天的习惯。'}</p>}
          </header>

          {sent ? (
            <>
              {link && (
                <form className="form-stack" onSubmit={submit}>
                  <div className="form-group">
                    <Label htmlFor="email-code">邮件中有验证码？也可以在这里输入</Label>
                    <Input id="email-code" inputMode="numeric" autoComplete="one-time-code" placeholder="邮件验证码"
                      value={code} onChange={event => setCode(event.target.value)} required disabled={busy} />
                  </div>
                  {error && <p className="form-error" role="alert">{error}</p>}
                  <Button type="submit" size="lg" disabled={!code.trim()} isLoading={busy} loadingText={loadingText}>{action}</Button>
                </form>
              )}
              <button className="text-btn brand-link" disabled={busy} onClick={() => changeMode(link ? 'link' : 'password')}>
                {link ? '返回修改邮箱或重新发送' : '返回登录'}
              </button>
            </>
          ) : (
            <Tabs value={link ? 'link' : 'password'} onValueChange={value => changeMode(value as Mode)}>
              {!register && (
                <TabsList aria-label="登录方式">
                  <TabsTrigger value="link" disabled={busy}>魔法链接</TabsTrigger>
                  <TabsTrigger value="password" disabled={busy}>密码登录</TabsTrigger>
                </TabsList>
              )}
              <TabsContent value={link ? 'link' : 'password'} key={mode}>
                <form onSubmit={submit} className="form-stack">
                  <EmailField value={email} disabled={busy} onChange={e => setEmail(e.target.value)} />
                  {link ? <p className="auth-hint">我们会将登录链接发到你的邮箱，无需密码。</p> : (
                    <PasswordField label="密码" placeholder={register ? '至少 8 位' : '输入密码'} value={password}
                      autoComplete={register ? 'new-password' : 'current-password'} onChange={e => setPassword(e.target.value)} disabled={busy} />
                  )}
                  {register && <PasswordField label="确认密码" placeholder="再次输入密码" value={confirm} disabled={busy}
                    onChange={e => setConfirm(e.target.value)} />}
                  {error && <p className="form-error" role="alert">{error}</p>}
                  <Button type="submit" size="lg" isLoading={busy} loadingText={loadingText}
                    disabled={!email.trim() || (!link && !password) || (register && !confirm)}>
                    {action}<ArrowRight />
                  </Button>
                </form>
              </TabsContent>
              <div className="auth-switch">
                {register ? '已有账号？' : '还没有账号？'}
                <button className="text-btn brand-link" disabled={busy} onClick={() => changeMode(register ? 'password' : 'register')}>
                  {register ? '去登录' : '注册账号'}
                </button>
              </div>
            </Tabs>
          )}
        </div>
      </section>
    </main>
  )
}

export const Route = createFileRoute('/login')({
  component: LoginPage,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (auth.user && !getAuthCallbackError()) throw redirect({ to: '/' })
  },
})
