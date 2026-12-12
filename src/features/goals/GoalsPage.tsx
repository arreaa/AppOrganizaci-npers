import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { CalendarClock, CheckSquare, Flag, MoreHorizontal, Pause, Pencil, Play, Plus, Target, Trash2, Trophy } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, Card, CheckCircle, EmptyState, PageHeader, Progress, Segmented, Stat } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import { GOAL_CATEGORY_META, GOAL_STATUS_META } from '@/data/meta'
import { GOAL_CATEGORIES, type Goal, type GoalCategory } from '@/data/types'
import { goalProgress } from '@/data/selectors'
import { daysUntil, fmt, parseDate, todayStr } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { deleteWithUndo } from '@/features/editors/kit'

export function GoalsPage() {
  const db = useStore((s) => s.db)
  const { openEditor } = useUI()
  const [cat, setCat] = useState<GoalCategory | 'all'>('all')
  const [status, setStatus] = useState<'active' | 'completed' | 'all'>('active')
  const list = useMemo(() => db.goals
    .filter((g) => cat === 'all' || g.category === cat)
    .filter((g) => status === 'all' || (status === 'completed' ? g.status === 'completed' : g.status !== 'completed'))
    .sort((a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999')), [db.goals, cat, status])
  const active = db.goals.filter((g) => g.status !== 'completed')
  const avg = active.length ? Math.round(active.reduce((a, g) => a + goalProgress(db, g.id), 0) / active.length) : 0
  return (
    <>
      <PageHeader title="Objetivos" description="Metas grandes divididas en pasos pequeños." icon={Target}
        actions={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'goal' })}>Objetivo</Button>}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Objetivos activos" value={active.length} icon={Target} color="#8B7CFF" />
          <Stat label="Progreso medio" value={`${avg}%`} icon={Flag} color="#69A8FF" />
          <Stat label="Completados" value={db.goals.filter((g) => g.status === 'completed').length} icon={Trophy} color="#65C995" />
          <Stat label="Pasos pendientes" value={db.tasks.filter((t) => t.goalId && t.status !== 'done').length} icon={CheckSquare} color="#E8A45B" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented size="sm" value={status} onChange={setStatus} options={[{ value: 'active', label: 'Activos' }, { value: 'completed', label: 'Completados' }, { value: 'all', label: 'Todos' }]} />
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {(['all', ...GOAL_CATEGORIES] as const).map((c) => (
              <button key={c} onClick={() => setCat(c)} className={cn('flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium', cat === c ? 'border-accent/50 bg-accent/12 text-fg' : 'border-line text-muted')}>
                {c !== 'all' && <span className="h-2 w-2 rounded-full" style={{ background: GOAL_CATEGORY_META[c].color }} />}{c === 'all' ? 'Todas' : GOAL_CATEGORY_META[c].label}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>
      {!list.length ? (
        <Card><EmptyState icon={Target} title={db.goals.length ? 'Ningún objetivo con estos filtros' : 'Define tu primer objetivo'} description="Ponle fecha, divídelo en pasos y sigue su progreso." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'goal' })}>Crear objetivo</Button>} /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((g, i) => <GoalCard key={g.id} goal={g} index={i} />)}
        </div>
      )}
    </>
  )
}

function GoalCard({ goal: g, index }: { goal: Goal; index: number }) {
  const db = useStore((s) => s.db)
  const { openEditor } = useUI()
  const { update, insert } = useStore.getState()
  const [draft, setDraft] = useState('')
  const steps = db.tasks.filter((t) => t.goalId === g.id).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'))
  const pct = goalProgress(db, g.id)
  const meta = GOAL_CATEGORY_META[g.category]
  const left = g.targetDate ? daysUntil(g.targetDate) : null
  // ritmo: % de tiempo transcurrido vs progreso
  const elapsedPct = g.targetDate ? Math.min(100, Math.max(0, ((Date.now() - parseDate(g.startDate).getTime()) / (parseDate(g.targetDate).getTime() - parseDate(g.startDate).getTime())) * 100)) : null
  const menu = [
    { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'goal', id: g.id }) },
    g.status === 'paused' ? { label: 'Reanudar', icon: Play, onSelect: () => update('goals', g.id, { status: 'in_progress' }) } : { label: 'Pausar', icon: Pause, onSelect: () => update('goals', g.id, { status: 'paused' }) },
    g.status === 'completed' ? { label: 'Reabrir', icon: Flag, onSelect: () => update('goals', g.id, { status: 'in_progress' }) } : { label: 'Marcar como conseguido', icon: Trophy, onSelect: () => { update('goals', g.id, { status: 'completed' }); toast.success('¡Objetivo conseguido!', { description: g.title }) } },
    'separator' as const,
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('goals', g.id, 'objetivo', { description: 'Sus pasos se conservan como tareas sueltas.' }) },
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className="card relative overflow-hidden p-5" onContextMenu={(e) => openMenu(e, menu)}>
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full opacity-[0.14] blur-3xl" style={{ background: meta.color }} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5"><Badge color={meta.color}>{meta.label}</Badge><Badge color={GOAL_STATUS_META[g.status].color} variant="outline">{GOAL_STATUS_META[g.status].label}</Badge></div>
          <h3 className="mt-2 text-[17px] font-semibold leading-snug">{g.title}</h3>
          {g.description && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{g.description}</p>}
        </div>
        <button onClick={(e) => openMenu(e, menu)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-elevated" aria-label="Opciones"><MoreHorizontal size={16} /></button>
      </div>
      <div className="relative mt-4">
        <div className="mb-1.5 flex items-end justify-between">
          <span className="font-display text-[28px] font-semibold leading-none tabular">{pct}%</span>
          <span className="flex items-center gap-1 text-[12px] text-muted"><CalendarClock size={12} />{g.targetDate ? (left! < 0 ? `Venció el ${fmt(g.targetDate, 'd MMM')}` : left === 0 ? 'Vence hoy' : `${left} días · ${fmt(g.targetDate, 'd MMM yyyy')}`) : 'Sin fecha límite'}</span>
        </div>
        <div className="relative">
          <Progress value={pct} color={meta.color} height={8} />
          {elapsedPct != null && g.status !== 'completed' && <span className="absolute -top-1 h-4 w-[2px] rounded bg-fg/50" style={{ left: `${elapsedPct}%` }} title={`Tiempo transcurrido: ${Math.round(elapsedPct)}%`} />}
        </div>
        {elapsedPct != null && g.status !== 'completed' && <p className="mt-1.5 text-[11px] text-faint">La marca indica el tiempo transcurrido ({Math.round(elapsedPct)}%). Es una referencia, no una exigencia.</p>}
        {g.progressMode === 'manual' && g.status !== 'completed' && (
          <input type="range" min={0} max={100} value={g.manualProgress} aria-label="Progreso manual" onChange={(e) => update('goals', g.id, { manualProgress: Number(e.target.value), status: g.status === 'not_started' ? 'in_progress' : g.status })} className="mt-3 w-full accent-[rgb(var(--accent))]" />
        )}
      </div>
      {(

        <div className="relative mt-4 border-t border-line/60 pt-3">
          <div className="mb-1.5 text-[12px] font-medium text-muted">Pasos · {steps.filter((s) => s.status === 'done').length}/{steps.length}</div>
          <ul className="flex flex-col">
            {steps.map((t) => (
              <li key={t.id} className="group flex items-center gap-2.5 rounded-lg px-1 py-1.5 hover:bg-elevated/50">
                <CheckCircle size={18} checked={t.status === 'done'} color={meta.color} onChange={(v) => update('tasks', t.id, { status: v ? 'done' : 'todo', completedAt: v ? new Date().toISOString() : null })} />
                <button onClick={() => openEditor({ kind: 'task', id: t.id })} className={cn('flex-1 truncate text-left text-[13px]', t.status === 'done' && 'text-muted line-through')}>{t.title}</button>
                {t.dueDate && <span className="text-[11px] text-faint">{fmt(t.dueDate, 'd MMM')}</span>}
              </li>
            ))}
          </ul>
          <form onSubmit={(e) => {
            e.preventDefault()
            if (!draft.trim()) return
            insert('tasks', { title: draft.trim(), description: '', subjectId: null, goalId: g.id, dueDate: null, dueTime: null, priority: 'medium', status: 'todo', estimatedMinutes: 30, spentMinutes: 0, completedAt: null })
            if (g.status === 'not_started') update('goals', g.id, { status: 'in_progress' })
            setDraft('')
          }} className="mt-1 flex items-center gap-2 rounded-lg px-1">
            <Plus size={15} className="text-faint" />
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Añadir un paso…" className="h-8 flex-1 bg-transparent text-[13px] placeholder:text-faint focus:outline-none" />
          </form>
        </div>
      )}
      <div className="relative mt-3 text-[11px] text-faint">Desde el {fmt(g.startDate, "d 'de' MMMM yyyy")}{g.startDate > todayStr() ? ' (aún no ha empezado)' : ''}</div>
    </motion.div>
  )
}
