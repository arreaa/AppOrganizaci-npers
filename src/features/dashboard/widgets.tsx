import { useMemo, useState } from 'react'
import { addDays, startOfDay } from 'date-fns'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import {
  CalendarClock, CheckSquare, GraduationCap, Dumbbell, ListChecks, PieChart as PieIcon, Plus, ArrowRight, Play, Clock, MapPin, Moon, Trophy, Check,
} from 'lucide-react'
import { Badge, Button, CardHeader, CheckCircle, EmptyState, Ring } from '@/components/ui/primitives'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { buildCalendarItems, SOURCE_LABEL, type CalendarItem } from '@/data/calendar'
import { CATEGORY_META, PRIORITY_META } from '@/data/meta'
import { completedWorkouts, studyByDay, studyBySubject, studyMinutes, timeDistribution } from '@/data/selectors'
import { fmt, fmtTime, relativeDay, todayStr, toDateStr, weekDays, weekRange, daysUntil } from '@/lib/dates'
import { cn, formatHours, formatMinutes, formatDuration } from '@/lib/utils'
import type { Task } from '@/data/types'
import { isScheduledOn, logsByHabit, weekDoneCount } from '@/features/habits/logic'
import { HabitIcon } from '@/features/editors/Editors'
import { canToggleItem, openItem, setItemStatus } from '@/features/calendar/itemActions'
import { startWorkout } from '@/features/gym/workoutActions'

const STATUS_LABEL = { pending: 'Pendiente', in_progress: 'En curso', done: 'Completada', cancelled: 'Cancelada' } as const
const STATUS_COLOR = { pending: '#9298A4', in_progress: '#69A8FF', done: '#65C995', cancelled: '#F0707A' } as const

/* ═════════════ 1. Agenda de hoy ═════════════ */
export function ScheduleWidget() {
  const db = useStore((s) => s.db)
  const tf = useStore((s) => s.settings.timeFormat)
  const { navigate, openEditor } = useUI()
  const items = useMemo(() => {
    const from = startOfDay(new Date())
    return buildCalendarItems(db, from, addDays(from, 1), { includeTasks: false })
  }, [db])
  const now = new Date()
  return (
    <>
      <CardHeader title="Agenda de hoy" subtitle={`${items.length} ${items.length === 1 ? 'actividad' : 'actividades'}`} icon={CalendarClock} iconColor="#8B7CFF"
        action={<Button size="xs" variant="ghost" iconRight={ArrowRight} onClick={() => navigate('agenda')}>Agenda</Button>} />
      <div className="px-3 pb-3 pt-2">
        {items.length === 0 ? (
          <EmptyState compact icon={CalendarClock} title="Día despejado" description="No hay nada programado para hoy." action={<Button size="sm" variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'event' })}>Añadir evento</Button>} />
        ) : (
          <ul className="relative flex flex-col">
            {items.map((it) => {
              const isNow = it.start <= now && it.end > now && it.status !== 'cancelled'
              return <ScheduleRow key={it.key} it={it} isNow={isNow} tf={tf} />
            })}
          </ul>
        )}
      </div>
    </>
  )
}

function ScheduleRow({ it, isNow, tf }: { it: CalendarItem; isNow: boolean; tf: '24h' | '12h' }) {
  const mins = Math.round((it.end.getTime() - it.start.getTime()) / 60000)
  const toggle = () => setItemStatus(it, it.status === 'done' ? 'pending' : 'done')
  const canToggle = canToggleItem(it)
  return (
    <li
      onClick={() => openItem(it)}
      className={cn('group relative flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-elevated/70', it.status === 'cancelled' && 'opacity-50')}
    >
      <div className="w-12 shrink-0 text-right">
        <div className={cn('text-[13px] font-semibold tabular', isNow && 'text-accent')}>{it.allDay ? 'Día' : fmtTime(it.start, tf)}</div>
        <div className="text-[11px] text-faint tabular">{formatMinutes(mins)}</div>
      </div>
      <div className="relative h-10 w-[3px] shrink-0 rounded-full" style={{ background: it.color }}>
        {isNow && <span className="absolute -left-[3px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 animate-pulse rounded-full ring-2 ring-card" style={{ background: it.color }} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn('truncate text-[13.5px] font-medium', it.status === 'done' && 'text-muted line-through decoration-faint')}>{it.title}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
          <span style={{ color: CATEGORY_META[it.category].color }}>{CATEGORY_META[it.category].label}</span>
          {it.source !== 'event' && <span className="text-faint">· {SOURCE_LABEL[it.source]}</span>}
          {it.location && <span className="flex min-w-0 items-center gap-0.5 truncate text-faint"><MapPin size={10} />{it.location}</span>}
        </div>
      </div>
      {isNow ? <Badge color="#8B7CFF">Ahora</Badge> : <Badge color={STATUS_COLOR[it.status]} className="hidden sm:inline-flex">{STATUS_LABEL[it.status]}</Badge>}
      {canToggle && (
        <span onClick={(e) => e.stopPropagation()}>
          <CheckCircle checked={it.status === 'done'} onChange={toggle} color={it.color} size={20} />
        </span>
      )}
    </li>
  )
}

/* ═════════════ 2. Tareas ═════════════ */
export function TasksWidget() {
  const tasks = useStore((s) => s.db.tasks)
  const subjects = useStore((s) => s.db.subjects)
  const { update, insert } = useStore.getState()
  const { navigate, openEditor } = useUI()
  const [tab, setTab] = useState<'pending' | 'done'>('pending')
  const [draft, setDraft] = useState('')
  const subj = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])
  const today = todayStr()
  const pending = useMemo(
    () => tasks.filter((t) => t.status !== 'done').sort((a, b) =>
      (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight),
    [tasks],
  )
  const done = useMemo(() => tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')), [tasks])
  const list = tab === 'pending' ? pending : done
  const toggle = (t: Task) => {
    const nowDone = t.status !== 'done'
    update('tasks', t.id, { status: nowDone ? 'done' : 'todo', completedAt: nowDone ? new Date().toISOString() : null })
    if (nowDone) toast.success('Tarea completada', { description: t.title, action: { label: 'Deshacer', onClick: () => update('tasks', t.id, { status: t.status, completedAt: null }) } })
  }
  return (
    <>
      <CardHeader title="Tareas" subtitle={`${pending.length} pendientes · ${done.length} completadas`} icon={CheckSquare} iconColor="#69A8FF"
        action={
          <div className="flex rounded-lg bg-bg2 p-0.5 text-[11.5px] font-medium">
            {(['pending', 'done'] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={cn('rounded-md px-2 py-1', tab === k ? 'bg-elevated text-fg' : 'text-muted')}>{k === 'pending' ? 'Pendientes' : 'Hechas'}</button>
            ))}
          </div>
        } />
      <div className="px-3 pb-3 pt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.trim()) return
            insert('tasks', { title: draft.trim(), description: '', subjectId: null, goalId: null, dueDate: today, dueTime: null, priority: 'medium', status: 'todo', estimatedMinutes: 30, spentMinutes: 0, completedAt: null })
            setDraft('')
            setTab('pending')
            toast.success('Tarea añadida para hoy')
          }}
          className="mb-1 flex items-center gap-2 rounded-xl border border-dashed border-line px-2.5 focus-within:border-accent/50"
        >
          <Plus size={15} className="text-faint" />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Añadir tarea rápida para hoy…" className="h-9 flex-1 bg-transparent text-[13px] placeholder:text-faint focus:outline-none" />
          {draft && <span className="kbd">↵</span>}
        </form>
        {list.length === 0 ? (
          <EmptyState compact icon={tab === 'pending' ? Trophy : CheckSquare} title={tab === 'pending' ? 'Todo al día' : 'Aún no has completado tareas'} description={tab === 'pending' ? 'No tienes tareas pendientes.' : undefined} />
        ) : (
          <ul className="flex flex-col">
            <AnimatePresence initial={false}>
              {list.slice(0, 6).map((t) => {
                const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today
                const s = t.subjectId ? subj.get(t.subjectId) : undefined
                return (
                  <motion.li key={t.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-elevated/70" onClick={() => openEditor({ kind: 'task', id: t.id })}>
                    <CheckCircle checked={t.status === 'done'} onChange={() => toggle(t)} color={PRIORITY_META[t.priority].color} />
                    <div className="min-w-0 flex-1">
                      <div className={cn('truncate text-[13.5px]', t.status === 'done' && 'text-muted line-through decoration-faint')}>{t.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted">
                        {s && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.name}</span>}
                        {t.dueDate && <span className={cn(overdue && 'text-danger')}>{overdue ? 'Vencida · ' : ''}{relativeDay(t.dueDate)}</span>}
                      </div>
                    </div>
                    <Badge color={PRIORITY_META[t.priority].color}>{PRIORITY_META[t.priority].label}</Badge>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}
        {list.length > 6 && (
          <button onClick={() => navigate('estudios', 'tareas')} className="mt-1 w-full rounded-lg py-1.5 text-center text-[12px] text-muted hover:bg-elevated hover:text-fg">Ver las {list.length} tareas</button>
        )}
      </div>
    </>
  )
}

/* ═════════════ 3. Progreso de estudio ═════════════ */
export function StudyWidget() {
  const db = useStore((s) => s.db)
  const { weekStartsOn, studyWeeklyGoalHours } = useStore((s) => s.settings)
  const { navigate } = useUI()
  const data = useMemo(() => {
    const { start, end } = weekRange(new Date(), weekStartsOn)
    const to = addDays(startOfDay(end), 1)
    const days = weekDays(new Date(), weekStartsOn)
    return {
      minutes: studyMinutes(db, start, to),
      byDay: studyByDay(db, days),
      bySubject: studyBySubject(db, start, to),
      exams: db.exams.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2),
    }
  }, [db, weekStartsOn])
  const goalMin = studyWeeklyGoalHours * 60
  const pct = goalMin ? (data.minutes / goalMin) * 100 : 0
  const maxDay = Math.max(60, ...data.byDay.map((d) => d.minutes))
  const subj = new Map(db.subjects.map((s) => [s.id, s]))
  return (
    <>
      <CardHeader title="Progreso de estudio" subtitle="Esta semana" icon={GraduationCap} iconColor="#69A8FF"
        action={<Button size="xs" variant="ghost" iconRight={ArrowRight} onClick={() => navigate('estudios')}>Estudios</Button>} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4">
        <div className="flex items-center gap-4">
          <Ring value={pct} size={84} stroke={8} color="#69A8FF">
            <div className="text-center">
              <div className="font-display text-[17px] font-semibold leading-none tabular">{Math.round(pct)}%</div>
            </div>
          </Ring>
          <div className="min-w-0">
            <div className="font-display text-[26px] font-semibold leading-none tabular">{formatHours(data.minutes)}</div>
            <div className="mt-1 text-[12.5px] text-muted">de {studyWeeklyGoalHours} h objetivo semanal</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {data.bySubject.slice(0, 3).map((s) => (
                <Badge key={s.subjectId} color={s.color}>{s.name} · {formatHours(s.minutes)}</Badge>
              ))}
              {data.bySubject.length === 0 && <span className="text-[12px] text-faint">Sin sesiones registradas todavía</span>}
            </div>
          </div>
        </div>
        <div className="flex h-16 items-end gap-1.5" role="img" aria-label="Minutos de estudio por día">
          {data.byDay.map((d) => {
            const isToday = toDateStr(d.date) === todayStr()
            return (
              <div key={d.date.toISOString()} className="group flex flex-1 flex-col items-center gap-1" title={`${fmt(d.date, 'EEEE')}: ${formatMinutes(d.minutes)}`}>
                <div className="relative flex h-12 w-full items-end">
                  <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(d.minutes ? 8 : 3, (d.minutes / maxDay) * 100)}%` }} transition={{ duration: 0.7 }}
                    className="w-full rounded-t-[4px] rounded-b-[2px]" style={{ background: d.minutes ? (isToday ? '#69A8FF' : 'color-mix(in srgb, #69A8FF 55%, transparent)') : 'rgb(var(--line))' }} />
                </div>
                <span className={cn('text-[10.5px] capitalize', isToday ? 'font-semibold text-fg' : 'text-faint')}>{fmt(d.date, 'EEEEE')}</span>
              </div>
            )
          })}
        </div>
        {data.exams.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-line/70 pt-3">
            {data.exams.map((e) => {
              const s = subj.get(e.subjectId)
              const d = daysUntil(e.date)
              return (
                <div key={e.id} className="flex items-center gap-2.5 text-[12.5px]">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: s?.color }} />
                  <span className="flex-1 truncate">{e.title}</span>
                  <span className={cn('font-semibold tabular', d <= 3 ? 'text-warning' : 'text-muted')}>{d === 0 ? 'Hoy' : `${d} d`}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

/* ═════════════ 4. Actividad de gimnasio ═════════════ */
export function GymWidget() {
  const db = useStore((s) => s.db)
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn)
  const tf = useStore((s) => s.settings.timeFormat)
  const { navigate, openEditor } = useUI()
  const d = useMemo(() => {
    const { start, end } = weekRange(new Date(), weekStartsOn)
    const week = completedWorkouts(db, start, addDays(startOfDay(end), 1))
    const active = db.routines.find((r) => r.isActive)
    const inProgress = db.workoutSessions.find((w) => w.status === 'in_progress')
    const next = db.workoutSessions
      .filter((w) => w.status === 'scheduled' && w.scheduledStart && w.scheduledStart >= toDateStr(new Date()))
      .sort((a, b) => (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? ''))[0]
    const last = db.workoutSessions.filter((w) => w.status === 'completed' && w.startedAt).sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))[0]
    const days = weekDays(new Date(), weekStartsOn).map((day) => ({ day, done: week.some((w) => toDateStr(new Date(w.startedAt!)) === toDateStr(day)) }))
    return { week, active, next, last, days, inProgress }
  }, [db, weekStartsOn])
  const freq = d.active?.frequencyPerWeek ?? 3
  return (
    <>
      <CardHeader title="Gimnasio" subtitle={d.active ? `Rutina: ${d.active.name}` : 'Sin rutina activa'} icon={Dumbbell} iconColor="#65C995"
        action={<Button size="xs" variant="ghost" iconRight={ArrowRight} onClick={() => navigate('gym')}>Gym</Button>} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-display text-[26px] font-semibold leading-none tabular">{d.week.length}<span className="text-[15px] text-muted"> / {freq}</span></div>
            <div className="mt-1 text-[12.5px] text-muted">entrenamientos esta semana</div>
          </div>
          <div className="flex gap-1.5">
            {d.days.map(({ day, done }) => (
              <div key={day.toISOString()} className="flex flex-col items-center gap-1">
                <div className={cn('grid h-7 w-7 place-items-center rounded-lg text-[10px]', done ? 'bg-success text-bg' : toDateStr(day) === todayStr() ? 'border border-success/50 text-success' : 'bg-line/50 text-faint')}>
                  {done ? <Check size={13} strokeWidth={3} /> : fmt(day, 'EEEEE').toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </div>
        {d.inProgress ? (
          <button onClick={() => navigate('entrenamiento')} className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/10 p-3 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-success text-bg"><Play size={16} fill="currentColor" /></span>
            <span className="flex-1"><span className="block text-[13px] font-semibold text-success">Entrenamiento en curso</span><span className="text-[12px] text-muted">{d.inProgress.title}</span></span>
            <ArrowRight size={16} className="text-success" />
          </button>
        ) : d.next ? (
          <div className="flex items-center gap-3 rounded-xl border border-line/70 bg-bg2/60 p-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-medium text-muted">Próximo · {relativeDay(d.next.scheduledStart!)} {fmtTime(d.next.scheduledStart!, tf)}</div>
              <div className="truncate text-[13.5px] font-semibold">{d.next.title}</div>
            </div>
            <Button size="sm" variant="primary" icon={Play} onClick={() => startWorkout(d.next!.id)} className="!bg-success !shadow-none text-bg">Empezar</Button>
          </div>
        ) : (
          <Button variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'workout' })}>Programar entrenamiento</Button>
        )}
        {d.last && (
          <div className="flex items-center gap-2 text-[12.5px] text-muted">
            <Clock size={13} />
            Último: <span className="text-fg">{d.last.title}</span> · {relativeDay(toDateStr(new Date(d.last.startedAt!)))} · {formatDuration(d.last.durationSeconds)}
          </div>
        )}
      </div>
    </>
  )
}

/* ═════════════ 5. Hábitos ═════════════ */
export function HabitsWidget() {
  const habits = useStore((s) => s.db.habits)
  const logs = useStore((s) => s.db.habitLogs)
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn)
  const { navigate, openEditor } = useUI()
  const today = new Date()
  const ds = toDateStr(today)
  const byHabit = useMemo(() => logsByHabit(logs), [logs])
  const list = habits.filter((h) => !h.archived && isScheduledOn(h, today)).sort((a, b) => a.order - b.order)
  const doneCount = list.filter((h) => byHabit.get(h.id)?.get(ds)?.status === 'done').length
  return (
    <>
      <CardHeader title="Hábitos de hoy" subtitle={`${doneCount} de ${list.length} hechos`} icon={ListChecks} iconColor="#D98BD0"
        action={<Button size="xs" variant="ghost" iconRight={ArrowRight} onClick={() => navigate('habitos')}>Hábitos</Button>} />
      <div className="px-3 pb-3 pt-2">
        {list.length === 0 ? (
          <EmptyState compact icon={ListChecks} title="Sin hábitos para hoy" action={<Button size="sm" variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'habit' })}>Crear hábito</Button>} />
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {list.map((h) => {
              const log = byHabit.get(h.id)?.get(ds)
              const weekly = h.frequency.type === 'times_per_week' ? `${weekDoneCount(h, byHabit.get(h.id), today, weekStartsOn)}/${h.frequency.count} sem.` : null
              return <HabitPill key={h.id} habitId={h.id} name={h.name} icon={h.icon} color={h.color} status={log?.status} weekly={weekly} date={ds} />
            })}
          </div>
        )}
      </div>
    </>
  )
}

export function HabitPill({ habitId, name, icon, color, status, weekly, date }: { habitId: string; name: string; icon: string; color: string; status?: 'done' | 'rest'; weekly: string | null; date: string }) {
  const toggle = (next: 'done' | 'rest' | null) => toggleHabitLog(habitId, date, next)
  const done = status === 'done'
  return (
    <div className={cn('group flex items-center gap-2.5 rounded-xl border p-2 transition-colors', done ? 'border-transparent' : 'border-line/70 hover:bg-elevated/50')} style={done ? { background: `color-mix(in srgb, ${color} 12%, transparent)` } : undefined}>
      <button onClick={() => toggle(done ? null : 'done')} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-all active:scale-90" style={{ background: done ? color : `color-mix(in srgb, ${color} 14%, transparent)`, color: done ? '#101114' : color }} aria-label={done ? `Desmarcar ${name}` : `Marcar ${name}`}>
        {done ? <Check size={16} strokeWidth={3} /> : <HabitIcon name={icon} size={16} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={cn('truncate text-[13px] font-medium', done && 'text-fg')}>{name}</div>
        <div className="text-[11px] text-faint">{status === 'rest' ? 'Día de descanso' : weekly ?? (done ? 'Hecho' : 'Pendiente')}</div>
      </div>
      <button onClick={() => toggle(status === 'rest' ? null : 'rest')} title="Marcar como día de descanso (no rompe la racha)" className={cn('grid h-7 w-7 place-items-center rounded-lg text-faint opacity-0 transition-opacity hover:bg-elevated hover:text-fg group-hover:opacity-100', status === 'rest' && 'text-info opacity-100')} aria-label="Día de descanso">
        <Moon size={14} />
      </button>
    </div>
  )
}

export function toggleHabitLog(habitId: string, date: string, next: 'done' | 'rest' | null) {
  const s = useStore.getState()
  const existing = s.db.habitLogs.find((l) => l.habitId === habitId && l.date === date)
  if (existing) s.remove('habitLogs', existing.id)
  if (next) s.insert('habitLogs', { habitId, date, status: next })
}

/* ═════════════ 6. Resumen semanal ═════════════ */
export function OverviewWidget() {
  const db = useStore((s) => s.db)
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn)
  const data = useMemo(() => {
    const { start, end } = weekRange(new Date(), weekStartsOn)
    return timeDistribution(db, start, addDays(startOfDay(end), 1)).filter((g) => g.minutes > 0 || g.key !== 'work')
  }, [db, weekStartsOn])
  const total = data.reduce((a, b) => a + b.minutes, 0)
  return (
    <>
      <CardHeader title="Resumen semanal" subtitle="Tiempo agendado por área" icon={PieIcon} iconColor="#E8A45B" />
      <div className="flex flex-col items-center gap-4 px-5 pb-5 pt-3">
        {total === 0 ? (
          <EmptyState compact icon={PieIcon} title="Sin actividad esta semana" description="Añade eventos o sesiones para ver tu distribución." />
        ) : (
          <>
            <div className="relative h-[150px] w-[150px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={data.filter((d) => d.minutes > 0)} dataKey="minutes" nameKey="label" innerRadius={50} outerRadius={72} paddingAngle={2} stroke="rgb(var(--card))" strokeWidth={2} cornerRadius={4} isAnimationActive>
                    {data.filter((d) => d.minutes > 0).map((d) => <Cell key={d.key} fill={d.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTip total={total} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="font-display text-[19px] font-semibold leading-none tabular">{formatHours(total, 0)}</div>
                  <div className="mt-1 text-[10.5px] text-faint">total</div>
                </div>
              </div>
            </div>
            <ul className="flex w-full flex-col gap-1.5">
              {data.map((d) => (
                <li key={d.key} className="flex items-center gap-2.5 text-[13px]">
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: d.color }} />
                  <span className="min-w-0 flex-1 truncate text-fg/90">{d.label}</span>
                  <span className="font-medium tabular">{formatHours(d.minutes)}</span>
                  <span className="w-9 text-right text-[11.5px] text-faint tabular">{total ? Math.round((d.minutes / total) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}

export function ChartTip({ active, payload, total }: { active?: boolean; payload?: { name: string; value: number; payload: { color?: string } }[]; total?: number }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop">
      <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: p.payload.color }} />{p.name}</div>
      <div className="font-semibold tabular">{formatHours(p.value)}{total ? ` · ${Math.round((p.value / total) * 100)}%` : ''}</div>
    </div>
  )
}
