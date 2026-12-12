import { useEffect, useMemo, useState } from 'react'
import { addDays, startOfDay, startOfMonth, startOfWeek, subWeeks } from 'date-fns'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ArrowUpDown, BookMarked, CalendarClock, CheckSquare, ClipboardList, Clock, GraduationCap, MoreHorizontal, Pause, Pencil, Play, Plus, RotateCcw, Search,
  SkipForward, Timer, Trash2, Copy, User, Target, Hourglass, ChartNoAxesColumn, MapPin,
} from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, Card, CardHeader, CheckCircle, EmptyState, Input, PageHeader, Progress, Ring, Segmented, Select, Stat } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import { PRIORITY_META, SESSION_STATUS_META, TASK_STATUS_META } from '@/data/meta'
import { studyBySubject, studyMinutes, tasksCompleted } from '@/data/selectors'
import type { Exam, Priority, StudySession, Task, TaskStatus } from '@/data/types'
import { capitalize, daysUntil, fmt, fmtTime, parseDate, relativeDay, todayStr, toDateStr, weekRange } from '@/lib/dates'
import { cn, formatDuration, formatHours, formatMinutes, norm } from '@/lib/utils'
import { deleteWithUndo } from '@/features/editors/kit'
import { pomoRemaining, usePomodoro, type PomoMode } from './pomodoro'

type Tab = 'asignaturas' | 'tareas' | 'examenes' | 'planner' | 'estadisticas'

export function StudyPage() {
  const sub = useUI((s) => s.sub)
  const setSub = useUI((s) => s.setSub)
  const tab: Tab = (['asignaturas', 'tareas', 'examenes', 'planner', 'estadisticas'] as Tab[]).includes(sub as Tab) ? (sub as Tab) : 'asignaturas'
  const { openEditor } = useUI()
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const kpi = useMemo(() => {
    const { start } = weekRange(new Date(), ws)
    const to = addDays(start, 7)
    const next = db.exams.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0]
    return {
      week: studyMinutes(db, start, to),
      pending: db.tasks.filter((t) => t.status !== 'done' && t.subjectId).length,
      sessions: db.studySessions.filter((s) => s.status === 'completed' && parseDate(s.start) >= start && parseDate(s.start) < to).length,
      next,
    }
  }, [db, ws])
  const createLabel: Record<Tab, [string, () => void]> = {
    asignaturas: ['Asignatura', () => openEditor({ kind: 'subject' })],
    tareas: ['Tarea', () => openEditor({ kind: 'task', defaults: { subjectId: db.subjects[0]?.id } })],
    examenes: ['Examen', () => openEditor({ kind: 'exam' })],
    planner: ['Sesión', () => openEditor({ kind: 'studySession' })],
    estadisticas: ['Sesión', () => openEditor({ kind: 'studySession' })],
  }
  return (
    <>
      <PageHeader title="Estudios" description="Asignaturas, tareas, exámenes y sesiones en un solo lugar." icon={GraduationCap}
        actions={<Button variant="primary" icon={Plus} onClick={createLabel[tab][1]}>{createLabel[tab][0]}</Button>}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Estudiado esta semana" value={formatHours(kpi.week)} icon={Clock} color="#69A8FF" />
          <Stat label="Tareas académicas pendientes" value={kpi.pending} icon={CheckSquare} color="#E8A45B" />
          <Stat label="Sesiones completadas (semana)" value={kpi.sessions} icon={ClipboardList} color="#65C995" />
          <Stat label="Próximo examen" value={kpi.next ? (daysUntil(kpi.next.date) === 0 ? 'Hoy' : `${daysUntil(kpi.next.date)} días`) : '—'} hint={kpi.next?.title} icon={Hourglass} color="#F0707A" />
        </div>
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
          <Segmented value={tab} onChange={(v) => setSub(v)} options={[
            { value: 'asignaturas', label: 'Asignaturas', icon: BookMarked },
            { value: 'tareas', label: 'Tareas', icon: CheckSquare },
            { value: 'examenes', label: 'Exámenes', icon: GraduationCap },
            { value: 'planner', label: 'Planner y Pomodoro', icon: Timer },
            { value: 'estadisticas', label: 'Estadísticas', icon: ChartNoAxesColumn },
          ]} />
        </div>
      </PageHeader>
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {tab === 'asignaturas' && <SubjectsTab />}
        {tab === 'tareas' && <TasksTab />}
        {tab === 'examenes' && <ExamsTab />}
        {tab === 'planner' && <PlannerTab />}
        {tab === 'estadisticas' && <StatsTab />}
      </motion.div>
    </>
  )
}

/* ═════════════ Asignaturas ═════════════ */
function SubjectsTab() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const { openEditor, setSub } = useUI()
  const { start } = weekRange(new Date(), ws)
  if (!db.subjects.length)
    return <Card><EmptyState icon={BookMarked} title="Aún no tienes asignaturas" description="Crea tus asignaturas para organizar tareas, exámenes y sesiones de estudio." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'subject' })}>Crear asignatura</Button>} /></Card>
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {db.subjects.map((s, i) => {
        const pending = db.tasks.filter((t) => t.subjectId === s.id && t.status !== 'done')
        const total = db.tasks.filter((t) => t.subjectId === s.id)
        const exams = db.exams.filter((e) => e.subjectId === s.id && daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))
        const mins = studyMinutes(db, start, addDays(start, 7), s.id)
        const pct = total.length ? ((total.length - pending.length) / total.length) * 100 : 0
        return (
          <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
            className="card card-hover group relative cursor-pointer overflow-hidden p-5"
            onClick={() => openEditor({ kind: 'subject', id: s.id })}
            onContextMenu={(e) => openMenu(e, subjectMenu(s.id))}>
            <div className="absolute inset-x-0 top-0 h-1" style={{ background: s.color }} />
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-[0.12] blur-2xl" style={{ background: s.color }} />
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-[16px] font-bold" style={{ background: `color-mix(in srgb, ${s.color} 18%, transparent)`, color: s.color }}>{s.name.charAt(0)}</div>
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-semibold">{s.name}</h3>
                  {s.teacher && <p className="flex items-center gap-1 truncate text-[12px] text-muted"><User size={11} />{s.teacher}</p>}
                </div>
              </div>
              <button onClick={(e) => openMenu(e, subjectMenu(s.id))} className="grid h-8 w-8 place-items-center rounded-lg text-muted opacity-0 transition-opacity hover:bg-elevated group-hover:opacity-100" aria-label="Opciones"><MoreHorizontal size={16} /></button>
            </div>
            {s.description && <p className="mt-3 line-clamp-2 text-[13px] text-muted">{s.description}</p>}
            {s.goal && <p className="mt-3 flex items-start gap-1.5 text-[12.5px] text-fg/85"><Target size={13} className="mt-0.5 shrink-0" style={{ color: s.color }} />{s.goal}</p>}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <MiniKpi label="Pendientes" value={pending.length} onClick={(e) => { e.stopPropagation(); setSub('tareas') }} />
              <MiniKpi label="Exámenes" value={exams.length} onClick={(e) => { e.stopPropagation(); setSub('examenes') }} />
              <MiniKpi label="Esta semana" value={formatHours(mins)} />
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[11.5px] text-muted"><span>Tareas completadas</span><span className="tabular">{total.length - pending.length}/{total.length}</span></div>
              <Progress value={pct} color={s.color} />
            </div>
            {exams[0] && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-bg2/70 px-3 py-2 text-[12.5px]">
                <CalendarClock size={14} style={{ color: s.color }} />
                <span className="flex-1 truncate">{exams[0].title}</span>
                <span className={cn('font-semibold tabular', daysUntil(exams[0].date) <= 3 ? 'text-warning' : 'text-muted')}>{relativeDay(exams[0].date)}</span>
              </div>
            )}
          </motion.div>
        )
      })}
      <button onClick={() => openEditor({ kind: 'subject' })} className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-muted transition-colors hover:border-accent/50 hover:text-accent">
        <Plus size={22} />
        <span className="text-[13px] font-medium">Nueva asignatura</span>
      </button>
    </div>
  )
}

function subjectMenu(id: string) {
  const { openEditor } = useUI.getState()
  return [
    { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'subject', id }) },
    { label: 'Nueva tarea', icon: CheckSquare, onSelect: () => openEditor({ kind: 'task', defaults: { subjectId: id } }) },
    { label: 'Nuevo examen', icon: GraduationCap, onSelect: () => openEditor({ kind: 'exam', defaults: { subjectId: id } }) },
    { label: 'Planificar sesión', icon: ClipboardList, onSelect: () => openEditor({ kind: 'studySession', defaults: { subjectId: id } }) },
    'separator' as const,
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('subjects', id, 'asignatura', { description: 'Se eliminarán también sus exámenes. Las tareas y sesiones quedarán sin asignatura.' }) },
  ]
}

function MiniKpi({ label, value, onClick }: { label: string; value: React.ReactNode; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <button onClick={onClick} disabled={!onClick} className="rounded-xl border border-line/60 bg-bg2/50 py-2 enabled:hover:border-line">
      <div className="font-display text-[17px] font-semibold tabular">{value}</div>
      <div className="text-[10.5px] text-muted">{label}</div>
    </button>
  )
}

/* ═════════════ Tareas ═════════════ */
export function TasksTab({ onlyStudy = false }: { onlyStudy?: boolean }) {
  const tasks = useStore((s) => s.db.tasks)
  const subjects = useStore((s) => s.db.subjects)
  const { update } = useStore.getState()
  const { openEditor } = useUI()
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState<string>('all')
  const [status, setStatus] = useState<'open' | TaskStatus | 'all'>('open')
  const [sort, setSort] = useState<'priority' | 'date' | 'created'>('date')
  const subj = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])
  const today = todayStr()

  const list = useMemo(() => {
    const nq = norm(q)
    return tasks
      .filter((t) => !onlyStudy || t.subjectId)
      .filter((t) => subject === 'all' || (subject === 'none' ? !t.subjectId : t.subjectId === subject))
      .filter((t) => status === 'all' || (status === 'open' ? t.status !== 'done' : t.status === status))
      .filter((t) => !nq || norm(`${t.title} ${t.description}`).includes(nq))
      .sort((a, b) => {
        if (sort === 'priority') return PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')
        if (sort === 'date') return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight
        return b.createdAt.localeCompare(a.createdAt)
      })
  }, [tasks, q, subject, status, sort, onlyStudy])

  const toggle = (t: Task) => {
    const done = t.status !== 'done'
    update('tasks', t.id, { status: done ? 'done' : 'todo', completedAt: done ? new Date().toISOString() : null })
    if (done) toast.success('Tarea completada', { action: { label: 'Deshacer', onClick: () => update('tasks', t.id, { status: t.status, completedAt: t.completedAt }) } })
  }
  const menu = (t: Task) => [
    { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'task', id: t.id }) },
    { label: t.status === 'done' ? 'Marcar pendiente' : 'Completar', icon: CheckSquare, onSelect: () => toggle(t) },
    { label: 'Marcar en curso', icon: Play, onSelect: () => update('tasks', t.id, { status: 'in_progress' }), disabled: t.status === 'in_progress' },
    { label: 'Duplicar', icon: Copy, onSelect: () => { useStore.getState().insert('tasks', { ...t, id: undefined, title: `${t.title} (copia)`, status: 'todo', completedAt: null } as never); toast.success('Tarea duplicada') } },
    'separator' as const,
    ...(['urgent', 'high', 'medium', 'low'] as Priority[]).map((p) => ({ label: `Prioridad ${PRIORITY_META[p].label.toLowerCase()}`, onSelect: () => update('tasks', t.id, { priority: p }), disabled: t.priority === p })),
    'separator' as const,
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('tasks', t.id, 'tarea', { skipConfirm: true }) },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/70 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tareas…" className="h-9 pl-9" />
        </div>
        <Select value={subject} onChange={(e) => setSubject(e.target.value)} className="h-9 w-auto min-w-[150px]">
          <option value="all">Todas las asignaturas</option>
          {!onlyStudy && <option value="none">Sin asignatura</option>}
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="h-9 w-auto">
          <option value="open">Abiertas</option>
          <option value="todo">Pendientes</option>
          <option value="in_progress">En curso</option>
          <option value="done">Completadas</option>
          <option value="all">Todas</option>
        </Select>
        <Button size="sm" variant="outline" icon={ArrowUpDown} onClick={(e) => openMenu(e, [
          { label: `${sort === 'date' ? '✓ ' : ' '}Fecha de entrega`, onSelect: () => setSort('date') },
          { label: `${sort === 'priority' ? '✓ ' : ' '}Prioridad`, onSelect: () => setSort('priority') },
          { label: `${sort === 'created' ? '✓ ' : ' '}Más recientes`, onSelect: () => setSort('created') },
        ])}>{sort === 'date' ? 'Fecha' : sort === 'priority' ? 'Prioridad' : 'Recientes'}</Button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={CheckSquare} title={q || subject !== 'all' || status !== 'open' ? 'Ninguna tarea coincide' : 'No hay tareas abiertas'} description={q ? 'Prueba con otra búsqueda o cambia los filtros.' : 'Añade una tarea para empezar.'} action={<Button variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'task', defaults: { subjectId: subject !== 'all' && subject !== 'none' ? subject : undefined } })}>Nueva tarea</Button>} />
      ) : (
        <ul className="divide-y divide-line/50">
          {list.map((t) => {
            const s = t.subjectId ? subj.get(t.subjectId) : undefined
            const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today
            const pct = t.estimatedMinutes ? Math.min(100, (t.spentMinutes / t.estimatedMinutes) * 100) : 0
            return (
              <li key={t.id} onClick={() => openEditor({ kind: 'task', id: t.id })} onContextMenu={(e) => openMenu(e, menu(t))}
                className="group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-elevated/50">
                <CheckCircle checked={t.status === 'done'} onChange={() => toggle(t)} color={PRIORITY_META[t.priority].color} size={21} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('truncate text-[14px] font-medium', t.status === 'done' && 'text-muted line-through decoration-faint')}>{t.title}</span>
                    {t.status === 'in_progress' && <Badge color={TASK_STATUS_META.in_progress.color}>En curso</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                    {s && <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>}
                    {t.dueDate && <span className={cn('flex items-center gap-1', overdue && 'font-medium text-danger')}><CalendarClock size={12} />{overdue ? 'Vencida · ' : ''}{relativeDay(t.dueDate)}{t.dueTime ? ` · ${t.dueTime}` : ''}</span>}
                    {t.estimatedMinutes > 0 && (
                      <span className="flex items-center gap-1.5"><Clock size={12} />{formatMinutes(t.spentMinutes)} / {formatMinutes(t.estimatedMinutes)}
                        <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-line sm:inline-block"><span className="block h-full rounded-full bg-info" style={{ width: `${pct}%` }} /></span>
                      </span>
                    )}
                  </div>
                </div>
                <Badge color={PRIORITY_META[t.priority].color}>{PRIORITY_META[t.priority].label}</Badge>
                <button onClick={(e) => openMenu(e, menu(t))} className="grid h-8 w-8 place-items-center rounded-lg text-muted opacity-0 hover:bg-elevated group-hover:opacity-100" aria-label="Opciones"><MoreHorizontal size={16} /></button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/* ═════════════ Exámenes ═════════════ */
function ExamsTab() {
  const exams = useStore((s) => s.db.exams)
  const subjects = useStore((s) => s.db.subjects)
  const { openEditor } = useUI()
  const subj = new Map(subjects.map((s) => [s.id, s]))
  const upcoming = exams.filter((e) => parseDate(e.date) >= startOfDay(new Date())).sort((a, b) => a.date.localeCompare(b.date))
  const past = exams.filter((e) => parseDate(e.date) < startOfDay(new Date())).sort((a, b) => b.date.localeCompare(a.date))
  if (!exams.length)
    return <Card><EmptyState icon={GraduationCap} title="Sin exámenes" description="Añade tus exámenes para ver la cuenta atrás y seguir tu preparación." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'exam' })}>Añadir examen</Button>} /></Card>
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {upcoming.map((e, i) => <ExamCard key={e.id} exam={e} color={subj.get(e.subjectId)?.color ?? '#69A8FF'} subject={subj.get(e.subjectId)?.name ?? ''} index={i} />)}
        {!upcoming.length && <Card className="md:col-span-2 xl:col-span-3"><EmptyState compact icon={GraduationCap} title="No tienes exámenes próximos" /></Card>}
      </div>
      {past.length > 0 && (
        <Card>
          <CardHeader title="Exámenes realizados" icon={CheckSquare} iconColor="#65C995" />
          <ul className="divide-y divide-line/50 px-2 pb-2 pt-2">
            {past.map((e) => (
              <li key={e.id} onClick={() => openEditor({ kind: 'exam', id: e.id })} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-elevated/50">
                <span className="h-2 w-2 rounded-full" style={{ background: subj.get(e.subjectId)?.color }} />
                <span className="flex-1 truncate text-[13.5px]">{e.title}</span>
                <span className="text-[12px] text-muted">{fmt(e.date, 'd MMM yyyy')}</span>
                <span className="w-16 text-right font-semibold tabular">{e.grade != null ? String(e.grade).replace('.', ',') : <span className="text-[12px] font-normal text-faint">Sin nota</span>}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function ExamCard({ exam: e, color, subject, index }: { exam: Exam; color: string; subject: string; index: number }) {
  const { openEditor } = useUI()
  const update = useStore((s) => s.update)
  const tf = useStore((s) => s.settings.timeFormat)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  const ms = Math.max(0, parseDate(e.date).getTime() - now)
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  const mins = Math.floor((ms % 3600000) / 60000)
  const urgent = days < 3
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}
      className="card relative overflow-hidden p-5"
      onContextMenu={(ev) => openMenu(ev, [
        { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'exam', id: e.id }) },
        { label: 'Planificar sesión de repaso', icon: ClipboardList, onSelect: () => openEditor({ kind: 'studySession', defaults: { subjectId: e.subjectId } }) },
        'separator',
        { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('exams', e.id, 'examen') },
      ])}>
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-20 blur-3xl" style={{ background: color }} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge color={color}>{subject}</Badge>
          <h3 className="mt-2 truncate text-[16px] font-semibold">{e.title}</h3>
          <p className="mt-0.5 text-[12.5px] text-muted">{capitalize(fmt(e.date, "EEEE d 'de' MMMM"))} · {fmtTime(e.date, tf)}</p>
          {e.location && <p className="flex items-center gap-1 text-[12px] text-faint"><MapPin size={11} />{e.location}</p>}
        </div>
        <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Editar examen" onClick={() => openEditor({ kind: 'exam', id: e.id })} />
      </div>
      {/* Cuenta atrás */}
      <div className="relative mt-4 grid grid-cols-3 gap-2">
        {[[days, 'días'], [hours, 'horas'], [mins, 'min']].map(([v, l]) => (
          <div key={l as string} className={cn('rounded-xl border py-2.5 text-center', urgent ? 'border-warning/30 bg-warning/[0.07]' : 'border-line/60 bg-bg2/60')}>
            <div className={cn('font-display text-[26px] font-semibold leading-none tabular', urgent && 'text-warning')}>{String(v).padStart(2, '0')}</div>
            <div className="mt-1 text-[10.5px] text-muted">{l}</div>
          </div>
        ))}
      </div>
      <div className="relative mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[12px]">
          <span className="text-muted">Preparación</span>
          <span className="font-semibold tabular">{e.preparation}%</span>
        </div>
        <input type="range" min={0} max={100} step={5} value={e.preparation} aria-label="Nivel de preparación"
          onChange={(ev) => update('exams', e.id, { preparation: Number(ev.target.value) })}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow"
          style={{ background: `linear-gradient(to right, ${color} ${e.preparation}%, rgb(var(--line)) ${e.preparation}%)` }} />
      </div>
      {e.syllabus && <p className="relative mt-4 line-clamp-3 text-[12.5px] leading-relaxed text-fg/80"><span className="font-medium text-muted">Temario: </span>{e.syllabus}</p>}
      {e.notes && <p className="relative mt-1.5 line-clamp-2 text-[12px] text-muted">{e.notes}</p>}
    </motion.div>
  )
}

/* ═════════════ Planner + Pomodoro ═════════════ */
function PlannerTab() {
  const sessions = useStore((s) => s.db.studySessions)
  const subjects = useStore((s) => s.db.subjects)
  const tf = useStore((s) => s.settings.timeFormat)
  const { openEditor } = useUI()
  const { update } = useStore.getState()
  const subj = new Map(subjects.map((s) => [s.id, s]))
  const today = todayStr()
  const upcoming = sessions.filter((s) => s.status !== 'completed' && s.status !== 'cancelled').sort((a, b) => a.start.localeCompare(b.start))
  const recent = sessions.filter((s) => s.status === 'completed').sort((a, b) => b.start.localeCompare(a.start)).slice(0, 8)
  const pomo = usePomodoro()

  const row = (s: StudySession) => {
    const sub = s.subjectId ? subj.get(s.subjectId) : undefined
    const linked = pomo.sessionId === s.id
    return (
      <li key={s.id} onClick={() => openEditor({ kind: 'studySession', id: s.id })}
        onContextMenu={(e) => openMenu(e, [
          { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'studySession', id: s.id }) },
          { label: 'Estudiar con Pomodoro', icon: Timer, onSelect: () => { pomo.link(s.id, s.subjectId); toast.success('Pomodoro vinculado a la sesión') } },
          { label: 'Marcar completada', icon: CheckSquare, onSelect: () => update('studySessions', s.id, { status: 'completed', actualMinutes: s.actualMinutes || s.durationMinutes }) },
          { label: 'Cancelar sesión', onSelect: () => update('studySessions', s.id, { status: 'cancelled' }) },
          'separator',
          { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('studySessions', s.id, 'sesión') },
        ])}
        className={cn('group flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-elevated/60', linked && 'bg-accent/[0.08] ring-1 ring-accent/30')}>
        <div className="w-14 shrink-0 text-center">
          <div className="text-[11px] text-muted">{s.start.slice(0, 10) === today ? 'Hoy' : capitalize(fmt(s.start, 'EEE d'))}</div>
          <div className="text-[13px] font-semibold tabular">{fmtTime(s.start, tf)}</div>
        </div>
        <span className="h-9 w-1 rounded-full" style={{ background: sub?.color ?? '#9298A4' }} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-medium">{s.objective || 'Sesión de estudio'}</div>
          <div className="text-[12px] text-muted">{sub?.name ?? 'General'} · {formatMinutes(s.durationMinutes)}{s.actualMinutes ? ` · ${formatMinutes(s.actualMinutes)} hechos` : ''}</div>
        </div>
        <Badge color={SESSION_STATUS_META[s.status].color}>{SESSION_STATUS_META[s.status].label}</Badge>
        {s.status !== 'completed' && (
          <Button size="icon-sm" variant={linked ? 'subtle' : 'ghost'} icon={Timer} aria-label="Estudiar con Pomodoro" title="Estudiar con Pomodoro"
            onClick={(e) => { e.stopPropagation(); pomo.link(s.id, s.subjectId); if (!pomo.running) { pomo.setMode('focus'); usePomodoro.getState().start() } }} />
        )}
      </li>
    )
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader title="Sesiones planificadas" subtitle="Aparecen automáticamente en la agenda" icon={ClipboardList} iconColor="#69A8FF"
            action={<Button size="sm" variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'studySession' })}>Planificar</Button>} />
          <div className="p-2">
            {upcoming.length ? <ul className="flex flex-col gap-0.5">{upcoming.map(row)}</ul> : <EmptyState compact icon={ClipboardList} title="No hay sesiones planificadas" description="Planifica bloques de estudio y aparecerán en tu agenda." />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Últimas sesiones completadas" icon={CheckSquare} iconColor="#65C995" />
          <div className="p-2">{recent.length ? <ul className="flex flex-col gap-0.5">{recent.map(row)}</ul> : <EmptyState compact icon={CheckSquare} title="Todavía no hay sesiones completadas" />}</div>
        </Card>
      </div>
      <PomodoroCard />
    </div>
  )
}

export function PomodoroCard() {
  const pomo = usePomodoro()
  const cfg = useStore((s) => s.settings.pomodoro)
  const setSettings = useStore((s) => s.setSettings)
  const subjects = useStore((s) => s.db.subjects)
  const sessions = useStore((s) => s.db.studySessions)
  const [, force] = useState(0)
  useEffect(() => {
    if (!pomo.running) return
    const t = setInterval(() => force((x) => x + 1), 500)
    return () => clearInterval(t)
  }, [pomo.running])
  const rem = pomoRemaining(pomo)
  const total = (pomo.mode === 'focus' ? cfg.focus : pomo.mode === 'short' ? cfg.short : cfg.long) * 60
  const pct = total ? ((total - rem) / total) * 100 : 0
  const color = pomo.mode === 'focus' ? 'rgb(var(--accent))' : '#65C995'
  const linked = pomo.sessionId ? sessions.find((s) => s.id === pomo.sessionId) : undefined
  const planned = sessions.filter((s) => s.status === 'planned' || s.status === 'in_progress').sort((a, b) => a.start.localeCompare(b.start))
  const [showCfg, setShowCfg] = useState(false)
  return (
    <Card className="relative overflow-hidden xl:sticky xl:top-4 xl:self-start">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-30 blur-3xl" style={{ background: `radial-gradient(circle at 50% 0%, ${color}, transparent 70%)` }} />
      <CardHeader title="Pomodoro" subtitle={`Ciclo ${(pomo.cycle % cfg.cyclesBeforeLong) + 1} de ${cfg.cyclesBeforeLong}`} icon={Timer}
        action={<Button size="xs" variant="ghost" onClick={() => setShowCfg((v) => !v)}>{showCfg ? 'Listo' : 'Ajustar'}</Button>} />
      <div className="relative flex flex-col items-center gap-5 px-5 pb-6 pt-4">
        <Segmented size="sm" value={pomo.mode} onChange={(m: PomoMode) => pomo.setMode(m)} options={[{ value: 'focus', label: 'Foco' }, { value: 'short', label: 'Descanso' }, { value: 'long', label: 'Descanso largo' }]} />
        <Ring value={pct} size={220} stroke={10} color={color}>
          <div className="text-center">
            <div className="font-display text-[52px] font-semibold leading-none tracking-tight tabular">{formatDuration(rem)}</div>
            <div className="mt-2 text-[12.5px] text-muted">{pomo.mode === 'focus' ? (pomo.running ? 'Concéntrate' : 'Listo para enfocar') : 'Respira y descansa'}</div>
          </div>
        </Ring>
        <div className="flex items-center gap-3">
          <Button size="icon" variant="secondary" icon={RotateCcw} aria-label="Reiniciar" onClick={pomo.reset} />
          <button onClick={() => (pomo.running ? pomo.pause() : pomo.start())} className="grid h-16 w-16 place-items-center rounded-full text-white shadow-glow transition-transform active:scale-95" style={{ background: color }} aria-label={pomo.running ? 'Pausar' : 'Empezar'}>
            {pomo.running ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-1" />}
          </button>
          <Button size="icon" variant="secondary" icon={SkipForward} aria-label="Saltar bloque" title="Terminar bloque ahora" onClick={pomo.skip} />
        </div>
        <div className="w-full">
          <label className="label mb-1.5 block">Vincular a</label>
          <Select value={pomo.sessionId ? `s:${pomo.sessionId}` : pomo.subjectId ? `a:${pomo.subjectId}` : ''} onChange={(e) => {
            const v = e.target.value
            if (v.startsWith('s:')) { const s = sessions.find((x) => x.id === v.slice(2)); pomo.link(v.slice(2), s?.subjectId ?? null) }
            else if (v.startsWith('a:')) pomo.link(null, v.slice(2))
            else pomo.link(null, null)
          }}>
            <option value="">Estudio general (crea una sesión al terminar)</option>
            <optgroup label="Sesiones planificadas">
              {planned.map((s) => <option key={s.id} value={`s:${s.id}`}>{fmt(s.start, 'd MMM HH:mm')} · {s.objective || subjects.find((x) => x.id === s.subjectId)?.name || 'Sesión'}</option>)}
            </optgroup>
            <optgroup label="Asignatura">
              {subjects.map((s) => <option key={s.id} value={`a:${s.id}`}>{s.name}</option>)}
            </optgroup>
          </Select>
          {linked && <p className="mt-1.5 text-[11.5px] text-muted">{formatMinutes(linked.actualMinutes)} de {formatMinutes(linked.durationMinutes)} registrados · {linked.pomodoros} pomodoros</p>}
          <p className="mt-2 text-[11.5px] text-faint">Cada bloque de foco terminado se suma como tiempo real de estudio en tus estadísticas.</p>
        </div>
        {showCfg && (
          <div className="grid w-full grid-cols-2 gap-3 rounded-xl border border-line/70 bg-bg2/60 p-3">
            {([['focus', 'Foco (min)'], ['short', 'Descanso (min)'], ['long', 'Descanso largo'], ['cyclesBeforeLong', 'Ciclos hasta largo']] as const).map(([k, l]) => (
              <label key={k} className="flex flex-col gap-1"><span className="label">{l}</span>
                <Input type="number" min={1} max={120} value={cfg[k]} onChange={(e) => { setSettings({ pomodoro: { ...cfg, [k]: Math.max(1, Number(e.target.value) || 1) } }); if (!pomo.running) setTimeout(() => usePomodoro.getState().reset(), 0) }} className="h-9" />
              </label>
            ))}
            <label className="col-span-2 flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={cfg.autoStartBreaks} onChange={(e) => setSettings({ pomodoro: { ...cfg, autoStartBreaks: e.target.checked } })} className="accent-[rgb(var(--accent))]" />Empezar los descansos automáticamente</label>
          </div>
        )}
      </div>
    </Card>
  )
}

/* ═════════════ Estadísticas académicas ═════════════ */
function StatsTab() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('week')
  const data = useMemo(() => {
    const now = new Date()
    const from = period === 'week' ? startOfWeek(now, { weekStartsOn: ws }) : period === 'month' ? startOfMonth(now) : new Date(2000, 0, 1)
    const to = addDays(startOfDay(now), 1)
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const s = startOfWeek(subWeeks(now, 7 - i), { weekStartsOn: ws })
      return { label: fmt(s, 'd MMM'), horas: +(studyMinutes(db, s, addDays(s, 7)) / 60).toFixed(1) }
    })
    return {
      minutes: studyMinutes(db, from, to),
      sessions: db.studySessions.filter((s) => s.status === 'completed' && parseDate(s.start) >= from && parseDate(s.start) < to).length,
      tasks: tasksCompleted(db, from, to).filter((t) => t.subjectId).length,
      bySubject: studyBySubject(db, from, to),
      weeks,
    }
  }, [db, ws, period])
  const maxSub = Math.max(1, ...data.bySubject.map((s) => s.minutes))
  return (
    <div className="flex flex-col gap-4">
      <Segmented value={period} onChange={setPeriod} className="self-start" options={[{ value: 'week', label: 'Esta semana' }, { value: 'month', label: 'Este mes' }, { value: 'all', label: 'Todo' }]} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Horas estudiadas" value={formatHours(data.minutes)} icon={Clock} color="#69A8FF" />
        <Stat label="Sesiones realizadas" value={data.sessions} icon={ClipboardList} color="#8B7CFF" />
        <Stat label="Tareas académicas completadas" value={data.tasks} icon={CheckSquare} color="#65C995" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Horas por asignatura" icon={BookMarked} iconColor="#69A8FF" />
          <div className="flex flex-col gap-3 p-5">
            {data.bySubject.length === 0 && <EmptyState compact icon={BookMarked} title="Sin tiempo registrado en este periodo" />}
            {data.bySubject.map((s) => (
              <div key={s.subjectId}>
                <div className="mb-1 flex justify-between text-[13px]"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span><span className="font-medium tabular">{formatHours(s.minutes)}</span></div>
                <Progress value={(s.minutes / maxSub) * 100} color={s.color} height={8} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Evolución semanal" subtitle="Horas de estudio de las últimas 8 semanas" icon={ChartNoAxesColumn} iconColor="#8B7CFF" />
          <div className="h-[240px] p-3 pr-5">
            <ResponsiveContainer>
              <BarChart data={data.weeks} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgb(var(--elevated))' }} content={({ active, payload, label }) => active && payload?.length ? (
                  <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop"><div className="text-muted">Semana del {label}</div><div className="font-semibold">{String(payload[0].value).replace('.', ',')} h</div></div>) : null} />
                <Bar dataKey="horas" fill="#69A8FF" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <p className="text-[12px] text-faint">Todas las cifras salen de tus sesiones completadas y del tiempo registrado con el Pomodoro.</p>
    </div>
  )
}

export { toDateStr }
