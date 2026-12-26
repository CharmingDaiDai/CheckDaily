import { useState, useRef } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, ChevronRight, Download, KeyRound, LogOut, Mail, Upload, type LucideIcon } from 'lucide-react'
import { Avatar } from '@/components/layout/Brand'
import { Button } from '@/components/ui/button'
import { EmailField, PasswordField } from '@/components/ui/input'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAuthStore } from '@/store/authStore'
import { getCurrentAuth, signOut, updateEmail, updatePassword } from '@/hooks/useAuth'
import { authErrorMessage } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { toast } from '@/hooks/useToast'
import { Spinner } from '@/components/ui/spinner'
import { parseExportPayload, useImportData, type ExportPayload } from '@/hooks/useImportData'
import { today } from '@/lib/utils'

type AccountAction = 'email' | 'password'

function SettingRow({ icon: Icon, title, hint, onClick, disabled, busy }: {
  icon: LucideIcon; title: string; hint: string; onClick: () => void; disabled?: boolean; busy?: boolean
}) {
  return (
    <button type="button" className="setting-row" onClick={onClick} disabled={disabled} aria-busy={busy}>
      <span><Icon size={19} /></span>
      <span><strong>{title}</strong><span>{hint}</span></span>
      {busy ? <Spinner variant="brand" /> : <ChevronRight size={17} />}
    </button>
  )
}

function AccountDialog({ action, onClose }: { action: AccountAction; onClose: () => void }) {
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const isEmail = action === 'email'

  async function submit(event: React.SyntheticEvent) {
    event.preventDefault()
    if (busy) return
    if (!isEmail && value.length < 8) { setError('密码至少需要 8 位。'); return }
    if (!isEmail && value !== confirm) { setError('两次输入的密码不一致。'); return }
    setError('')
    setBusy(true)
    try {
      if (isEmail) {
        await updateEmail(value.trim())
        setMessage(`已向 ${value.trim()} 发送验证邮件，请按邮件提示完成修改。`)
      } else {
        await updatePassword(value)
        setMessage('密码已更新，下次登录时请使用新密码。')
      }
      setValue('')
      setConfirm('')
    } catch (reason) {
      setError(authErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalOverlay open title={isEmail ? '修改邮箱' : '修改密码'} onOpenChange={onClose} busy={busy}>
      {message ? (
        <div className="form-stack">
          <p role="status">{message}</p>
          <Button onClick={onClose}>完成</Button>
        </div>
      ) : (
        <form className="form-stack" onSubmit={submit}>
          {isEmail ? <EmailField label="新邮箱地址" value={value} onChange={e => setValue(e.target.value)} disabled={busy} />
            : (
              <>
                <PasswordField label="新密码" placeholder="至少 8 位" value={value} onChange={e => setValue(e.target.value)} disabled={busy} />
                <PasswordField label="确认新密码" placeholder="再次输入新密码" value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} />
              </>
            )}
          {error && <p role="alert" className="form-error">{error}</p>}
          <Button type="submit" isLoading={busy} disabled={isEmail ? !value.trim() : !value || !confirm}>
            {isEmail ? '发送验证邮件' : '保存新密码'}
          </Button>
        </form>
      )}
    </ModalOverlay>
  )
}

function ProfilePage() {
  const email = useAuthStore(state => state.user?.email)
  const userId = useAuthStore(state => state.user?.id)
  const navigate = useNavigate()
  const [action, setAction] = useState<AccountAction | null>(null)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [pendingImport, setPendingImport] = useState<ExportPayload | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const importer = useImportData()
  const busy = exporting || parsing || importer.isPending

  async function readFile(file: File) {
    setParsing(true)
    try {
      const payload = parseExportPayload(JSON.parse(await file.text()))
      setPendingImport(payload)
    } catch (reason) {
      toast.error(reason instanceof SyntaxError ? '文件不是有效的 JSON' : reason instanceof Error ? reason.message : '无法读取文件')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
      setParsing(false)
    }
  }

  async function handleExport() {
    if (!userId || busy) return
    setExporting(true)
    try {
      const [habits, checkIns] = await Promise.all([
        supabase.from('habits').select('*').eq('user_id', userId).order('created_at'),
        supabase.from('check_ins').select('*').eq('user_id', userId).order('checked_at'),
      ])
      if (habits.error) throw habits.error
      if (checkIns.error) throw checkIns.error

      const content = { exportedAt: new Date().toISOString(), habits: habits.data, checkIns: checkIns.data }
      const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `打卡数据-${today()}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      toast.success(`已导出 ${habits.data.length} 项习惯、${checkIns.data.length} 条记录`)
    } catch {
      toast.error('导出失败，请稍后重试')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app-page profile-page">
      <header className="page-head"><h1>我的</h1></header>
      <section className="profile-card">
        <Avatar email={email} />
        <div><h2>{email?.split('@')[0] || '个人账户'}</h2><p>{email}</p></div>
      </section>
      <div className="settings-grid">
        <section className="panel">
          <h2>账户安全</h2>
          <SettingRow icon={Mail} title="修改邮箱" hint="验证并更换登录邮箱" onClick={() => setAction('email')} />
          <SettingRow icon={KeyRound} title="修改密码" hint="设置或更新登录密码" onClick={() => setAction('password')} />
        </section>
        <section className="panel">
          <h2>数据管理</h2>
          <SettingRow icon={Download} title={exporting ? '正在导出…' : '导出数据'} hint="下载习惯与打卡记录的 JSON 文件"
            onClick={handleExport} disabled={busy} busy={exporting} />
          <SettingRow icon={Upload} title={parsing ? '正在读取…' : importer.isPending ? '正在导入…' : '导入数据'} hint="从 JSON 文件恢复，导入前可预览"
            onClick={() => fileInput.current?.click()} disabled={busy} busy={parsing || importer.isPending} />
          <input ref={fileInput} type="file" accept="application/json,.json" hidden
            onChange={event => {
              const file = event.target.files?.[0]
              if (file) void readFile(file)
            }} />
        </section>
      </div>
      <section className="panel about">
        <h2>关于打卡</h2>
        <div><span>应用版本</span><strong>v{__APP_VERSION__}</strong></div>
        <div><span>开发者</span><a href="https://github.com/CharmingDaiDai" target="_blank" rel="noopener noreferrer">CharmingDaiDai <ArrowUpRight size={16} /></a></div>
      </section>
      <Button variant="danger-ghost" className="logout" onClick={() => setSignOutOpen(true)} disabled={busy}>
        <LogOut />退出登录
      </Button>

      {action && <AccountDialog action={action} onClose={() => setAction(null)} />}
      <ConfirmDialog open={signOutOpen} onOpenChange={setSignOutOpen} title="退出登录？"
        description="退出后需要重新登录才能查看打卡记录。" confirmText="退出" variant="danger"
        onConfirm={async () => { await signOut(); void navigate({ to: '/login', replace: true }) }} />
      <ConfirmDialog open={!!pendingImport} onOpenChange={() => setPendingImport(null)}
        title="确认导入数据？" confirmText="确认导入"
        description={pendingImport ? `文件包含 ${pendingImport.habits.length} 项习惯、${pendingImport.checkIns.length} 条打卡记录。同名习惯会合并，打卡记录会追加。重复导入会产生重复记录。` : undefined}
        onConfirm={async () => { if (pendingImport) await importer.mutateAsync(pendingImport) }} />
    </div>
  )
}

export const Route = createFileRoute('/profile')({
  component: ProfilePage,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})
