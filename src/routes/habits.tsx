import { useState } from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { Archive, ChartNoAxesColumn, Layers, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Sprout, Trash2 } from 'lucide-react'
import { getCurrentAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/input'
import { ModalOverlay } from '@/components/ui/modal-overlay'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/Feedback'
import { HabitForm } from '@/components/habits/HabitForm'
import { ComboForm } from '@/components/habits/ComboForm'
import { HabitMark } from '@/components/habits/HabitMark'
import { useHabitPlans } from '@/hooks/useHabitPlans'
import { planFor, planLabel } from '@/lib/habitPlans'
import { useHabits, useArchiveHabit, useRestoreHabit } from '@/hooks/useHabits'
import { useCombos, useDeleteCombo } from '@/hooks/useCombos'
import { toast } from '@/hooks/useToast'
import type { Habit, HabitCombo } from '@/types'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export const Route = createFileRoute('/habits')({
  component: HabitsPage,
  beforeLoad: async () => {
    const auth = await getCurrentAuth()
    if (!auth.user) throw redirect({ to: '/login' })
  },
})

type Editor = { kind: 'habit'; item?: Habit } | { kind: 'combo'; item?: HabitCombo }
type Action = { kind: 'archive'; item: Habit } | { kind: 'delete'; item: HabitCombo }

function HabitsPage() {
  const all = useHabits(true)
  const { plans } = useHabitPlans()
  const combos = useCombos()
  const active = (all.data ?? []).filter(item => !item.archived)
  const archived = (all.data ?? []).filter(item => item.archived)
  const [tab, setTab] = useState('active')
  const [search, setSearch] = useState('')
  const [savingHabit, setSavingHabit] = useState(false)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const archive = useArchiveHabit()
  const restore = useRestoreHabit()
  const remove = useDeleteCombo()
  const isCombo = tab === 'combos'
  const isArchive = tab === 'archived'
  const term = search.trim().toLowerCase()
  const loading = all.isLoading || (isCombo && combos.isLoading)
  const error = all.error || (isCombo && combos.error)
  const source = isCombo ? combos.data ?? [] : isArchive ? archived : active
  const items = source.filter(item => item.name.toLowerCase().includes(term))
  const tabs = [
    ['active', '进行中', active.length], ['combos', '组合', combos.data?.length], ['archived', '已归档', archived.length],
  ] as const

  function openCreate() {
    if (isCombo && active.length) setEditor({ kind: 'combo' })
    else setEditor({ kind: 'habit' })
  }

  function returnHabit(item: Habit) {
    restore.mutate(item.id, { onSuccess: () => toast.success(`已恢复「${item.name}」`) })
  }

  async function confirmAction() {
    if (!action) return
    if (action.kind === 'archive') {
      const item = action.item
      await archive.mutateAsync(item.id)
      toast.success(`已归档「${item.name}」`, {
        duration: 5200, action: { label: '撤销', onClick: () => returnHabit(item) },
      })
    } else await remove.mutateAsync(action.item.id)
  }

  function handleCreated() {
    setEditor(null)
    setSearch('')
    if (editor?.kind === 'habit') setTab('active')
  }

  const createButton = <Button onClick={openCreate}><Plus />{isCombo && active.length ? '新建组合' : '新建习惯'}</Button>
  return (
    <div className="app-page">
      <header className="page-head">
        <div><h1>项目管理</h1><p className="page-subtitle">整理每日习惯和快捷组合</p></div>
        {createButton}
      </header>
      <Tabs className="panel manage-panel" value={tab} onValueChange={value => { setTab(value); setSearch('') }}>
        <div className="manage-toolbar">
          <TabsList aria-label="项目类型">
            {tabs.map(([value, label, count]) => (
              <TabsTrigger key={value} value={value}>{label}
                {all.data && count !== undefined && <span>{count}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
          <SearchField value={search} onChange={setSearch} placeholder={isCombo ? '搜索组合' : '搜索习惯'} />
        </div>
        <TabsContent value={tab} key={tab}>
          {loading ? <LoadingRows /> : error ? (
            <LoadError onRetry={() => { void all.refetch(); void combos.refetch() }} />
          ) : !items.length ? (
            term ? (
              <EmptyState icon={Search} title="没有找到匹配的项目">
                <Button variant="outline" onClick={() => setSearch('')}>清除搜索</Button>
              </EmptyState>
            ) : isArchive ? <EmptyState icon={Archive} title="没有已归档的习惯" detail="归档后保留历史记录，随时可以恢复。" />
              : (
                <EmptyState icon={isCombo ? Layers : Sprout} title={isCombo ? '创建第一个快捷组合' : '添加一项日常习惯'}
                  detail={isCombo ? active.length ? '把经常一起做的习惯放进组合，一键打卡。' : '先创建习惯，再把它们组合起来。' : '新建的习惯会出现在今日清单里。'}>
                  {createButton}
                </EmptyState>
              )
          ) : items.map(item => {
            const combo = 'habit_ids' in item
            const members = combo ? active.filter(h => item.habit_ids.includes(h.id)) : []
            return (
              <article key={item.id} className="manage-row">
                <HabitMark habit={item} />
                <div className="manage-description">
                  <h3>{item.name}</h3>
                  {combo ? (
                    <p>{members.length} 项可用{members.length > 0 && ' · ' + members.map(h => h.name).join('、')}
                      {members.length < item.habit_ids.length && ` · ${item.habit_ids.length - members.length} 项不可用`}</p>
                  ) : <p>{planLabel(planFor(plans, item.id))} · {new Date(item.created_at).toLocaleDateString('zh-CN')} 创建</p>}
                </div>
                {!combo && <Link className="text-btn row-stats" to="/stats/$habitId" params={{ habitId: item.id }} aria-label={`查看${item.name}统计`}><ChartNoAxesColumn /><span>查看统计</span></Link>}
                {isArchive && !combo ? (
                  <Button variant="outline" size="sm" onClick={() => returnHabit(item)} disabled={restore.isPending}>
                    <RotateCcw />恢复
                  </Button>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="icon-btn" aria-label={`管理${item.name}`}><MoreHorizontal size={20} /></button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditor(combo ? { kind: 'combo', item } : { kind: 'habit', item })}>
                        <Pencil size={16} />编辑
                      </DropdownMenuItem>
                      {combo ? <DropdownMenuItem className="text-red-700" onSelect={() => setAction({ kind: 'delete', item })}><Trash2 size={16} />删除组合</DropdownMenuItem>
                        : <DropdownMenuItem onSelect={() => setAction({ kind: 'archive', item })}><Archive size={16} />归档</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </article>
            )
          })}
        </TabsContent>
      </Tabs>
      <ModalOverlay busy={savingHabit} open={!!editor} onOpenChange={() => setEditor(null)}
        title={`${editor?.item ? '编辑' : '新建'}${editor?.kind === 'combo' ? '组合' : '习惯'}`}>
        {editor?.kind === 'combo' ? (
          <ComboForm existing={editor.item} habits={active} onClose={() => setEditor(null)} onSaved={handleCreated} />
        ) : editor && (
          <HabitForm onBusyChange={setSavingHabit} existing={editor.item} onClose={() => setEditor(null)} onSaved={handleCreated} />
        )}
      </ModalOverlay>
      <ConfirmDialog open={!!action} onOpenChange={() => setAction(null)}
        title={`${action?.kind === 'archive' ? '归档' : '删除组合'}「${action?.item.name ?? ''}」？`}
        description={action?.kind === 'archive' ? '归档后将移出今日清单，历史记录保留，可随时恢复。' : '组合删除后无法恢复，原有习惯和打卡记录会保留。'}
        confirmText={action?.kind === 'archive' ? '归档' : '删除'} variant={action?.kind === 'archive' ? 'default' : 'danger'}
        onConfirm={confirmAction} />
    </div>
  )
}
