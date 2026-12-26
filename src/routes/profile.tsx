import { useState, useRef } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, ChevronRight, Download, KeyRound, LogOut, Mail, Upload, type LucideIcon } from 'lucide-react'
import { ThemePicker } from '@/components/ThemePicker'
import { Avatar } from '@/components/layout/Brand'
import { Button } from '@/components/ui/button'
import { EmailField, PasswordField } from '@/components/ui/input'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAuthStore } from '@/store/authStore'
import { getCurrentAuth, signOut, updateEmail, updatePassword } from '@/hooks/useAuth'
import { authErrorMessage } from '@/lib/auth'
import { toast } from '@/hooks/useToast'
import { Spinner } from '@/components/ui/spinner'
import { readBackup, useImportData } from '@/hooks/useImportData'
import { parseExportPayload, planImport, type ExportPayload, type ImportPlan } from '@/lib/backup'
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

type Preview = { source: ExportPayload; plan: ImportPlan }

function BackupDialog({ preview, onClose, onRefresh }: {
  preview: Preview; onClose: () => void; onRefresh: (preview: Preview) => void
}) {
  const { source, plan } = preview
  const importer = useImportData()
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const busy = refreshing || importer.isPending
  const addedPlans = Object.keys(plan.plans ?? {}).length
  const changes = addedPlans + plan.habits.length + plan.combos.length + plan.checkIns.length + Number(!!plan.dashboard)
  const groups = [
    ['习惯', source.habits.length, plan.habits.length],
    ['快捷组合', source.combos.length, plan.combos.length],
    ['打卡记录', source.checkIns.length, plan.checkIns.length],
  ] as const

  async function confirm() {
    if (busy) return
    if (error) {
      setRefreshing(true)
      try {
        const current = await readBackup(plan.userId)
        onRefresh({ source, plan: await planImport(plan.userId, source, current) })
        setError('')
      } catch {
        setError('未能核对最新数据，请检查网络。')
      } finally {
        setRefreshing(false)
      }
      return
    }
    try {
      await importer.mutateAsync(plan)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '导入中断，请检查网络。')
    }
  }

  return (
    <ModalOverlay open title="恢复预览" onOpenChange={onClose} busy={busy}>
      <div className="form-stack">
        <p className="muted">
          {source.exportedAt ? new Date(source.exportedAt).toLocaleString('zh-CN') + ' · ' : ''}
          {source.version === 1 ? '旧版备份' : `备份格式 v${source.version}`}
        </p>
        <div className="form-group">
          {source.plans && <div className="quota"><strong>本机打卡计划</strong>
            <span>新增 {addedPlans} · 已有 {Object.keys(source.plans).length - addedPlans}</span></div>}
          {source.dashboard && <div className="quota"><strong>本机首页设置</strong>
            <span>{plan.dashboard ? '将恢复' : '保留当前设置'}</span></div>}
          {groups.map(([label, total, added]) => (
            <div className="quota" key={label}>
              <strong>{label}</strong><span>新增 {added} · 已有 {total - added}</span>
            </div>
          ))}
        </div>
        {source.plans && <p className="muted">目标、重复日期和首页提醒恢复到当前设备，保留本机已有计划。</p>}
        {source.dashboard && <p className="muted">首页设置包括排序、分组和显示选项，仅在此设备生效。外观主题保持不变。</p>}
        {error ? (
          <p className="form-error" role="alert">{error} 已写入的数据会保留。请重新核对，再导入剩余数据。</p>
        ) : changes ? (
          <p className="muted">
            只添加缺少的数据，保留当前记录和修改。
            {plan.sameNameCount > 0 && `其中 ${plan.sameNameCount} 项习惯与其他习惯同名，将分别保存。`}
            {plan.unavailableMembers > 0 && `备份中有 ${plan.unavailableMembers} 个组合成员缺少对应习惯，将跳过这些成员。`}
          </p>
        ) : <p role="status">没有需要恢复的新数据。</p>}
        <div className="form-actions">
          <Button variant="outline" onClick={onClose} disabled={busy}>{changes ? '取消' : '关闭'}</Button>
          {changes > 0 && <Button onClick={() => void confirm()} isLoading={busy}
            loadingText={refreshing ? '核对中…' : '恢复中…'}>{error ? '重新核对' : '确认恢复'}</Button>}
        </div>
      </div>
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
  const [pendingImport, setPendingImport] = useState<Preview | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const busy = exporting || parsing || (!!pendingImport && pendingImport.plan.userId === userId)

  async function readFile(file: File) {
    if (!userId || busy) return
    setParsing(true)
    try {
      const source = parseExportPayload(JSON.parse(await file.text()))
      const current = await readBackup(userId)
      const plan = await planImport(userId, source, current)
      setPendingImport({ source, plan })
    } catch (reason) {
      toast.error(reason instanceof SyntaxError ? '文件不是有效的 JSON'
        : reason instanceof Error ? reason.message : '未能核对备份，请检查网络后重试')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
      setParsing(false)
    }
  }

  async function handleExport() {
    if (!userId || busy) return
    setExporting(true)
    try {
      const content = await readBackup(userId)
      const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `打卡数据-${today()}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      toast.success(`已导出 ${content.habits.length} 项习惯、${content.combos.length} 个组合和 ${content.checkIns.length} 条记录${content.plans ? '、打卡计划' : ''}${content.dashboard ? '及首页设置' : ''}`)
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
      <ThemePicker />
      <div className="settings-grid">
        <section className="panel">
          <h2>账户安全</h2>
          <SettingRow icon={Mail} title="修改邮箱" hint="验证并更换登录邮箱" onClick={() => setAction('email')} />
          <SettingRow icon={KeyRound} title="修改密码" hint="设置或更新登录密码" onClick={() => setAction('password')} />
        </section>
        <section className="panel">
          <h2>数据管理</h2>
          <SettingRow icon={Download} title={exporting ? '正在导出…' : '导出数据'} hint="备份习惯、组合、打卡、计划与首页设置"
            onClick={handleExport} disabled={busy} busy={exporting} />
          <SettingRow icon={Upload} title={parsing ? '正在核对…' : '导入数据'} hint="预览备份，保留已有记录和本机设置"
            onClick={() => fileInput.current?.click()} disabled={busy} busy={parsing} />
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
      {pendingImport && pendingImport.plan.userId === userId && (
        <BackupDialog preview={pendingImport} onClose={() => setPendingImport(null)} onRefresh={setPendingImport} />
      )}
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
