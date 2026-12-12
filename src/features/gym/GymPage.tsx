import { useMemo, useState } from 'react'
import { addDays, startOfDay, subDays, startOfWeek, subWeeks } from 'date-fns'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Activity, CalendarPlus, ChartNoAxesColumn, Check, ChevronRight, Clock, Copy, Dumbbell, Flame, History, Layers, Medal, MoreHorizontal, Pencil, Play, Plus, Search, Star, Trash2, Trophy, Weight,
} from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, Card, CardHeader, EmptyState, Input, PageHeader, Segmented, Select, Stat } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import { EQUIPMENT_META, EXERCISE_TYPE_META, MUSCLE_META, WORKOUT_STATUS_META } from '@/data/meta'
import { MUSCLE_GROUPS, type MuscleGroup, type WorkoutSession } from '@/data/types'
import { completedWorkouts, sessionVolume } from '@/data/selectors'
import { capitalize, fmt, fmtTime, relativeDay, toDateStr, weekRange } from '@/lib/dates'
import { cn, formatDuration, formatNumber, norm, sum } from '@/lib/utils'
import { deleteWithUndo } from '@/features/editors/kit'
import { startNow, startWorkout } from './workoutActions'
import { completedLogs, personalRecords } from './stats'
import { RoutineBuilder, duplicateRoutine } from './RoutineBuilder'
import './GymEditors'

type Tab = 'resumen' | 'rutinas' | 'ejercicios' | 'historial' | 'estadisticas'
const GYM = '#65C995'

export function GymPage() {
  const sub = useUI((s) => s.sub)
  const setSub = useUI((s) => s.setSub)
  const { openEditor } = useUI()
  if (sub?.startsWith('rutina-')) return <RoutineBuilder routineId={sub.slice(7)} />
  if (sub?.startsWith('sesion-')) return <SessionDetail sessionId={sub.slice(7)} />
  const tab: Tab = (['resumen', 'rutinas', 'ejercicios', 'historial', 'estadisticas'] as Tab[]).includes(sub as Tab) ? (sub as Tab) : 'resumen'
  return (
    <>
      <PageHeader title="Gym Manager" description="Rutinas, ejercicios, entrenamientos y progreso." icon={Dumbbell}
        actions={<>
          <Button icon={CalendarPlus} onClick={() => openEditor({ kind: 'workout' })}>Programar</Button>
          <Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: tab === 'ejercicios' ? 'exercise' : 'routine' })}>{tab === 'ejercicios' ? 'Ejercicio' : 'Rutina'}</Button>
        </>}>
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1">
          <Segmented value={tab} onChange={(v) => setSub(v)} options={[
            { value: 'resumen', label: 'Resumen', icon: Activity },
            { value: 'rutinas', label: 'Rutinas', icon: Layers },
            { value: 'ejercicios', label: 'Ejercicios', icon: Dumbbell },
            { value: 'historial', label: 'Historial', icon: History },
            { value: 'estadisticas', label: 'Progreso', icon: ChartNoAxesColumn },
          ]} />
        </div>
      </PageHeader>
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {tab === 'resumen' && <Overview />}
        {tab === 'rutinas' && <RoutinesTab />}
        {tab === 'ejercicios' && <ExercisesTab />}
        {tab === 'historial' && <HistoryTab />}
        {tab === 'estadisticas' && <StatsTab />}
      </motion.div>
    </>
  )
}

/* ═════════════ Resumen ═════════════ */
function Overview() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const tf = useStore((s) => s.settings.timeFormat)
  const { navigate, openEditor, setSub } = useUI()
  const active = db.routines.find((r) => r.isActive)
  const days = active ? db.workoutDays.filter((d) => d.routineId === active.id).sort((a, b) => a.order - b.order) : []
  const inProgress = db.workoutSessions.find((w) => w.status === 'in_progress')
  const { start } = weekRange(new Date(), ws)
  const week = completedWorkouts(db, start, addDays(start, 7))
  const month = completedWorkouts(db, subDays(new Date(), 30), addDays(new Date(), 1))
  const upcoming = db.workoutSessions.filter((w) => w.status === 'scheduled' && w.scheduledStart && w.scheduledStart >= toDateStr(new Date())).sort((a, b) => (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? '')).slice(0, 5)
  const weekVol = sum(week.map((w) => sessionVolume(db, w.id)))
  const prs = personalRecords(db).slice(0, 4)
  // siguiente día sugerido: el que sigue al último hecho de la rutina activa
  const lastDone = db.workoutSessions.filter((w) => w.status === 'completed' && w.routineId === active?.id).sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))[0]
  const lastIdx = days.findIndex((d) => d.id === lastDone?.dayId)
  const suggested = days[(lastIdx + 1) % Math.max(1, days.length)]

  return (
    <div className="flex flex-col gap-4">
      {inProgress && (
        <button onClick={() => navigate('entrenamiento')} className="flex items-center gap-4 rounded-2xl border border-success/30 bg-success/10 p-4 text-left">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-success text-bg"><Play size={20} fill="currentColor" /></span>
          <span className="flex-1"><span className="block font-semibold text-success">Tienes un entrenamiento en curso</span><span className="text-[13px] text-muted">{inProgress.title} · empezado a las {fmt(new Date(inProgress.startedAt!), 'HH:mm')}</span></span>
          <ChevronRight className="text-success" />
        </button>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Esta semana" value={<>{week.length}<span className="text-[15px] text-muted"> / {active?.frequencyPerWeek ?? '—'}</span></>} hint="entrenamientos" icon={Flame} color={GYM} />
        <Stat label="Últimos 30 días" value={month.length} hint="entrenamientos" icon={Activity} color="#69A8FF" />
        <Stat label="Volumen semanal" value={`${formatNumber(weekVol)} kg`} hint="kg × repeticiones" icon={Weight} color="#E8A45B" />
        <Stat label="Tiempo entrenado (semana)" value={formatDuration(sum(week.map((w) => w.durationSeconds)))} hint="h:min:s" icon={Clock} color="#8B7CFF" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Rutina activa */}
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-success/15 blur-3xl" />
          {active ? (
            <div className="relative p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Badge color={GYM}><Star size={11} fill="currentColor" />Rutina activa</Badge>
                  <h2 className="mt-2 text-[24px] font-semibold">{active.name}</h2>
                  <p className="text-[13px] text-muted">{active.goal} · {active.frequencyPerWeek} días/semana</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" icon={Pencil} onClick={() => setSub(`rutina-${active.id}`)}>Editar rutina</Button>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {days.map((d) => {
                  const res = db.routineExercises.filter((r) => r.dayId === d.id).sort((a, b) => a.order - b.order)
                  const sets = db.exerciseSets.filter((s) => res.some((r) => r.id === s.routineExerciseId)).length
                  const isSug = suggested?.id === d.id
                  return (
                    <div key={d.id} className={cn('flex flex-col rounded-2xl border p-4', isSug ? 'border-success/40 bg-success/[0.06]' : 'border-line/70 bg-bg2/60')}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-[14.5px] font-semibold">{d.name}</h3>
                        {isSug && <Badge color={GYM}>Siguiente</Badge>}
                      </div>
                      <p className="text-[12px] text-muted">{res.length} ejercicios · {sets} series</p>
                      <ul className="mt-3 flex-1 space-y-1 text-[12.5px] text-fg/80">
                        {res.slice(0, 5).map((r) => <li key={r.id} className="truncate">· {db.exercises.find((e) => e.id === r.exerciseId)?.name}</li>)}
                        {res.length > 5 && <li className="text-faint">+{res.length - 5} más</li>}
                      </ul>
                      <div className="mt-4 flex gap-2">
                        <Button size="sm" variant="primary" icon={Play} className="flex-1 !bg-success text-bg !shadow-none" disabled={!res.length || !!inProgress} onClick={() => startNow(active.id, d.id)}>Empezar</Button>
                        <Button size="icon-sm" variant="secondary" icon={CalendarPlus} aria-label="Programar" title="Programar" onClick={() => openEditor({ kind: 'workout', defaults: { routineId: active.id, dayId: d.id } })} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <EmptyState icon={Layers} title="No tienes una rutina activa" description="Crea una rutina o activa una de tu biblioteca." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'routine' })}>Crear rutina</Button>} />
          )}
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Próximos entrenamientos" subtitle="Sincronizados con la agenda" icon={CalendarPlus} iconColor={GYM}
              action={<Button size="xs" variant="ghost" icon={Plus} onClick={() => openEditor({ kind: 'workout' })}>Programar</Button>} />
            <ul className="p-2">
              {upcoming.map((w) => (
                <li key={w.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-elevated/60">
                  <div className="w-14 text-center"><div className="text-[11px] text-muted">{relativeDay(w.scheduledStart!)}</div><div className="text-[13px] font-semibold tabular">{fmtTime(w.scheduledStart!, tf)}</div></div>
                  <button className="min-w-0 flex-1 truncate text-left text-[13.5px] font-medium" onClick={() => openEditor({ kind: 'workout', id: w.id })}>{w.title}</button>
                  <Button size="icon-sm" variant="ghost" icon={Play} aria-label="Empezar" disabled={!!inProgress} onClick={() => startWorkout(w.id)} />
                </li>
              ))}
              {!upcoming.length && <EmptyState compact icon={CalendarPlus} title="Nada programado" />}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Récords personales" icon={Trophy} iconColor="#E8A45B" action={<Button size="xs" variant="ghost" onClick={() => setSub('estadisticas')}>Ver todos</Button>} />
            <ul className="p-2">
              {prs.map((p) => (
                <li key={p.exerciseId} className="flex items-center gap-3 rounded-xl px-3 py-2">
                  <Medal size={16} className="text-warning" />
                  <span className="flex-1 truncate text-[13px]">{p.name}</span>
                  <span className="text-[13px] font-semibold tabular">{p.maxWeight ? `${formatNumber(p.maxWeight, 1)} kg × ${p.maxWeightReps}` : `${p.maxReps} reps`}</span>
                </li>
              ))}
              {!prs.length && <EmptyState compact icon={Trophy} title="Tus récords aparecerán al entrenar" />}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

/* ═════════════ Rutinas ═════════════ */
function RoutinesTab() {
  const db = useStore((s) => s.db)
  const { openEditor, setSub } = useUI()
  const setActive = (id: string) => {
    const s = useStore.getState()
    s.updateWhere('routines', () => true, { isActive: false })
    s.update('routines', id, { isActive: true })
    toast.success('Rutina activada')
  }
  if (!db.routines.length) return <Card><EmptyState icon={Layers} title="Tu biblioteca de rutinas está vacía" description="Crea tu primera rutina: Push/Pull/Legs, Torso/Pierna, Full Body o la tuya propia." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'routine' })}>Crear rutina</Button>} /></Card>
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {db.routines.map((r, i) => {
        const days = db.workoutDays.filter((d) => d.routineId === r.id).sort((a, b) => a.order - b.order)
        const exCount = db.routineExercises.filter((re) => days.some((d) => d.id === re.dayId)).length
        const groups = new Set(db.routineExercises.filter((re) => days.some((d) => d.id === re.dayId)).map((re) => db.exercises.find((e) => e.id === re.exerciseId)?.muscleGroup).filter(Boolean) as MuscleGroup[])
        const done = db.workoutSessions.filter((w) => w.routineId === r.id && w.status === 'completed').length
        const menu = [
          { label: 'Abrir constructor', icon: Pencil, onSelect: () => setSub(`rutina-${r.id}`) },
          { label: 'Editar datos', icon: Pencil, onSelect: () => openEditor({ kind: 'routine', id: r.id }) },
          { label: 'Marcar como activa', icon: Star, onSelect: () => setActive(r.id), disabled: r.isActive },
          { label: 'Duplicar', icon: Copy, onSelect: () => duplicateRoutine(r.id) },
          'separator' as const,
          { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('routines', r.id, 'rutina', { description: 'Se eliminarán sus días y ejercicios. El historial se conserva.' }) },
        ]
        return (
          <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
            onClick={() => setSub(`rutina-${r.id}`)} onContextMenu={(e) => openMenu(e, menu)}
            className={cn('card card-hover group relative cursor-pointer overflow-hidden p-5', r.isActive && 'ring-1 ring-success/40')}>
            {r.isActive && <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-success/15 blur-3xl" />}
            <div className="relative flex items-start justify-between gap-2">
              <div className="min-w-0">
                {r.isActive ? <Badge color={GYM}><Star size={11} fill="currentColor" />Activa</Badge> : <Badge>Biblioteca</Badge>}
                <h3 className="mt-2 truncate text-[17px] font-semibold">{r.name}</h3>
                <p className="line-clamp-2 text-[12.5px] text-muted">{r.description || 'Sin descripción'}</p>
              </div>
              <button onClick={(e) => openMenu(e, menu)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-elevated" aria-label="Opciones"><MoreHorizontal size={16} /></button>
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
              {[[days.length, 'días'], [exCount, 'ejercicios'], [`${r.frequencyPerWeek}×`, 'por semana']].map(([v, l]) => (
                <div key={l as string} className="rounded-xl border border-line/60 bg-bg2/50 py-2"><div className="font-display text-[17px] font-semibold tabular">{v}</div><div className="text-[10.5px] text-muted">{l}</div></div>
              ))}
            </div>
            <div className="relative mt-4 flex flex-wrap gap-1">{[...groups].slice(0, 6).map((g) => <Badge key={g}>{MUSCLE_META[g].label}</Badge>)}</div>
            <div className="relative mt-4 flex items-center justify-between border-t border-line/60 pt-3 text-[12px] text-muted">
              <span>{r.goal || 'Objetivo libre'}</span>
              <span>{done} sesiones hechas</span>
            </div>
          </motion.div>
        )
      })}
      <button onClick={() => openEditor({ kind: 'routine' })} className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-muted transition-colors hover:border-success/50 hover:text-success">
        <Plus size={22} /><span className="text-[13px] font-medium">Nueva rutina</span>
      </button>
    </div>
  )
}

/* ═════════════ Ejercicios ═════════════ */
function ExercisesTab() {
  const exercises = useStore((s) => s.db.exercises)
  const { openEditor } = useUI()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all')
  const [onlyCustom, setOnlyCustom] = useState(false)
  const list = useMemo(() => {
    const nq = norm(q)
    return exercises
      .filter((e) => !e.archived && (group === 'all' || e.muscleGroup === group) && (!onlyCustom || e.custom))
      .filter((e) => !nq || norm(`${e.name} ${MUSCLE_META[e.muscleGroup].label} ${EQUIPMENT_META[e.equipment]} ${e.secondaryMuscles.map((m) => MUSCLE_META[m].label).join(' ')}`).includes(nq))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [exercises, q, group, onlyCustom])
  const grouped = MUSCLE_GROUPS.map((g) => ({ g, items: list.filter((e) => e.muscleGroup === g) })).filter((x) => x.items.length)
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar entre ${exercises.filter((e) => !e.archived).length} ejercicios…`} className="h-9 pl-9" />
          </div>
          <Segmented size="sm" value={onlyCustom ? 'custom' : 'all'} onChange={(v) => setOnlyCustom(v === 'custom')} options={[{ value: 'all', label: 'Todos' }, { value: 'custom', label: 'Personalizados' }]} />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {(['all', ...MUSCLE_GROUPS] as const).map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={cn('h-7 shrink-0 rounded-full border px-3 text-[12px] font-medium transition-colors', group === g ? 'border-success/50 bg-success/15 text-fg' : 'border-line text-muted hover:text-fg')}>
              {g === 'all' ? 'Todos' : MUSCLE_META[g].label}
            </button>
          ))}
        </div>
      </Card>
      {grouped.length === 0 && <Card><EmptyState icon={Search} title="Sin resultados" description="Prueba con otro término o crea el ejercicio." action={<Button variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'exercise', defaults: { name: q } })}>Crear “{q || 'ejercicio'}”</Button>} /></Card>}
      {grouped.map(({ g, items }) => (
        <section key={g}>
          <h3 className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold text-muted">{MUSCLE_META[g].label}<span className="text-faint">{items.length}</span></h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((e) => (
              <button key={e.id} onClick={() => openEditor({ kind: 'exercise', id: e.id })} className="card card-hover flex items-start gap-3 p-3.5 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-success/12 text-success"><Dumbbell size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate text-[13.5px] font-semibold">{e.name}</span>{e.custom && <Badge color="#8B7CFF">Propio</Badge>}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-muted">{EXERCISE_TYPE_META[e.type]} · {EQUIPMENT_META[e.equipment]}{e.secondaryMuscles.length ? ` · ${e.secondaryMuscles.map((m) => MUSCLE_META[m].label).join(', ')}` : ''}</span>
                  {e.notes && <span className="mt-1 block truncate text-[11.5px] text-accent">Nota: {e.notes}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/* ═════════════ Historial ═════════════ */
function HistoryTab() {
  const db = useStore((s) => s.db)
  const { setSub } = useUI()
  const [routine, setRoutine] = useState('all')
  const sessions = db.workoutSessions.filter((w) => (w.status === 'completed' || w.status === 'cancelled') && (routine === 'all' || w.routineId === routine)).sort((a, b) => (b.startedAt ?? b.scheduledStart ?? '').localeCompare(a.startedAt ?? a.scheduledStart ?? ''))
  const byMonth = new Map<string, WorkoutSession[]>()
  sessions.forEach((s) => {
    const k = (s.startedAt ?? s.scheduledStart ?? '').slice(0, 7)
    if (!byMonth.has(k)) byMonth.set(k, [])
    byMonth.get(k)!.push(s)
  })
  return (
    <div className="flex flex-col gap-4">
      <Select value={routine} onChange={(e) => setRoutine(e.target.value)} className="h-9 w-auto self-start">
        <option value="all">Todas las rutinas</option>
        {db.routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </Select>
      {!sessions.length && <Card><EmptyState icon={History} title="Aún no hay entrenamientos registrados" description="Cuando termines una sesión aparecerá aquí con todas sus series." /></Card>}
      {[...byMonth.entries()].map(([month, list]) => (
        <Card key={month}>
          <CardHeader title={capitalize(fmt(`${month}-01`, 'MMMM yyyy'))} subtitle={`${list.length} sesiones`} icon={History} iconColor={GYM} />
          <ul className="divide-y divide-line/50 p-2">
            {list.map((w) => {
              const logs = db.workoutSetLogs.filter((l) => l.sessionId === w.id && l.completed)
              const exCount = new Set(logs.map((l) => l.exerciseId)).size
              const vol = sum(logs.map((l) => l.reps * l.weight))
              const date = w.startedAt ? new Date(w.startedAt) : new Date(w.scheduledStart!)
              return (
                <li key={w.id}>
                  <button onClick={() => setSub(`sesion-${w.id}`)} className="flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-elevated/60">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-bg2 text-center leading-none">
                      <div><div className="text-[15px] font-semibold tabular">{fmt(date, 'd')}</div><div className="mt-0.5 text-[9.5px] uppercase text-muted">{fmt(date, 'EEE')}</div></div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-semibold">{w.title}</div>
                      <div className="flex flex-wrap gap-x-3 text-[12px] text-muted">
                        <span>{db.routines.find((r) => r.id === w.routineId)?.name ?? 'Libre'}</span>
                        {w.status === 'completed' ? <><span>{formatDuration(w.durationSeconds)}</span><span>{exCount} ejercicios · {logs.length} series</span><span>{formatNumber(vol)} kg</span></> : <span>Cancelado</span>}
                      </div>
                    </div>
                    <Badge color={WORKOUT_STATUS_META[w.status].color}>{WORKOUT_STATUS_META[w.status].label}</Badge>
                    <ChevronRight size={16} className="text-faint" />
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
    </div>
  )
}

function SessionDetail({ sessionId }: { sessionId: string }) {
  const db = useStore((s) => s.db)
  const { setSub, openEditor } = useUI()
  const w = db.workoutSessions.find((x) => x.id === sessionId)
  if (!w) return <Card><EmptyState icon={History} title="Sesión no encontrada" action={<Button onClick={() => setSub('historial')}>Volver al historial</Button>} /></Card>
  const logs = db.workoutSetLogs.filter((l) => l.sessionId === w.id).sort((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder)
  const exIds = [...new Set(logs.map((l) => l.exerciseId))]
  const done = logs.filter((l) => l.completed)
  return (
    <>
      <button onClick={() => setSub('historial')} className="mb-3 text-[13px] text-muted hover:text-fg">← Historial</button>
      <PageHeader title={w.title} description={`${w.startedAt ? capitalize(fmt(new Date(w.startedAt), "EEEE d 'de' MMMM · HH:mm")) : ''} · ${db.routines.find((r) => r.id === w.routineId)?.name ?? 'Entrenamiento libre'}`} icon={Dumbbell}
        actions={<>
          <Button icon={Pencil} onClick={() => openEditor({ kind: 'workout', id: w.id })}>Editar</Button>
          <Button variant="danger" icon={Trash2} onClick={async () => { if (await deleteWithUndo('workoutSessions', w.id, 'entrenamiento', { description: 'Se borrará del historial junto con sus series.' })) setSub('historial') }}>Eliminar</Button>
        </>}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Duración" value={formatDuration(w.durationSeconds)} icon={Clock} color="#8B7CFF" />
          <Stat label="Series completadas" value={`${done.length}/${logs.length}`} icon={Check} color={GYM} />
          <Stat label="Repeticiones" value={sum(done.map((l) => l.reps))} icon={Activity} color="#69A8FF" />
          <Stat label="Volumen" value={`${formatNumber(sum(done.map((l) => l.reps * l.weight)))} kg`} icon={Weight} color="#E8A45B" />
        </div>
      </PageHeader>
      {w.notes && <Card className="mb-4 p-4 text-[13.5px] text-fg/85"><span className="text-muted">Notas: </span>{w.notes}</Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {exIds.map((id) => {
          const ex = db.exercises.find((e) => e.id === id)
          const sets = logs.filter((l) => l.exerciseId === id)
          return (
            <Card key={id} className="p-4">
              <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{ex?.name ?? 'Ejercicio'}</h3>{ex && <Badge>{MUSCLE_META[ex.muscleGroup].label}</Badge>}</div>
              <table className="w-full text-[13px]">
                <thead><tr className="text-left text-[11.5px] text-muted"><th className="pb-1 font-medium">Serie</th><th className="pb-1 font-medium">Objetivo</th><th className="pb-1 font-medium">Realizado</th><th /></tr></thead>
                <tbody>
                  {sets.map((s, i) => (
                    <tr key={s.id} className={cn('border-t border-line/50', !s.completed && 'text-faint')}>
                      <td className="py-1.5 tabular">{i + 1}</td>
                      <td className="py-1.5 tabular text-muted">{s.targetReps ?? '—'} × {s.targetWeight ?? 0} kg</td>
                      <td className="py-1.5 font-semibold tabular">{s.reps} × {formatNumber(s.weight, 1)} kg</td>
                      <td className="py-1.5 text-right">{s.completed ? <Check size={14} className="ml-auto text-success" /> : <span className="text-[11px]">no hecha</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )
        })}
      </div>
    </>
  )
}

/* ═════════════ Progreso ═════════════ */
function StatsTab() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const logs = useMemo(() => completedLogs(db), [db])
  const usedExercises = useMemo(() => {
    const ids = [...new Set(logs.map((l) => l.exerciseId))]
    return ids.map((id) => db.exercises.find((e) => e.id === id)).filter(Boolean).sort((a, b) => logs.filter((l) => l.exerciseId === b!.id).length - logs.filter((l) => l.exerciseId === a!.id).length) as typeof db.exercises
  }, [logs, db.exercises])
  const [exId, setExId] = useState<string>('')
  const ex = exId || usedExercises[0]?.id || ''
  const prs = useMemo(() => personalRecords(db), [db])

  const weekly = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const s = startOfWeek(subWeeks(new Date(), 11 - i), { weekStartsOn: ws })
    const list = completedWorkouts(db, s, addDays(s, 7))
    return { label: fmt(s, 'd MMM'), sesiones: list.length, volumen: Math.round(sum(list.map((w) => sessionVolume(db, w.id)))) }
  }), [db, ws])

  const evolution = useMemo(() => {
    const bySession = new Map<string, { date: string; max: number; reps: number; vol: number }>()
    for (const l of logs.filter((x) => x.exerciseId === ex)) {
      const cur = bySession.get(l.sessionId) ?? { date: l.date, max: 0, reps: 0, vol: 0 }
      cur.max = Math.max(cur.max, l.weight)
      cur.reps += l.reps
      cur.vol += l.reps * l.weight
      bySession.set(l.sessionId, cur)
    }
    return [...bySession.values()].sort((a, b) => a.date.localeCompare(b.date)).map((x) => ({ ...x, label: fmt(new Date(x.date), 'd MMM') }))
  }, [logs, ex])

  const muscle = useMemo(() => {
    const from = subDays(startOfDay(new Date()), 30).toISOString()
    const counts = new Map<MuscleGroup, number>()
    for (const l of logs.filter((x) => x.date >= from)) {
      const g = db.exercises.find((e) => e.id === l.exerciseId)?.muscleGroup
      if (g) counts.set(g, (counts.get(g) ?? 0) + 1)
    }
    return MUSCLE_GROUPS.map((g) => ({ g, label: MUSCLE_META[g].label, sets: counts.get(g) ?? 0 })).sort((a, b) => b.sets - a.sets)
  }, [logs, db.exercises])
  const maxMuscle = Math.max(1, ...muscle.map((m) => m.sets))

  if (!logs.length) return <Card><EmptyState icon={ChartNoAxesColumn} title="Todavía no hay datos de entrenamiento" description="Completa tu primera sesión y aquí verás tu evolución." /></Card>
  const axis = { tick: { fill: 'rgb(var(--muted))', fontSize: 11 }, axisLine: false, tickLine: false }
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl border border-line/60 bg-bg2/60 px-4 py-2.5 text-[12.5px] text-muted">Estas gráficas son una herramienta de seguimiento, no metas obligatorias. Los días de descanso también construyen progreso.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Entrenamientos por semana" subtitle="Últimas 12 semanas" icon={Flame} iconColor={GYM} />
          <div className="h-[220px] p-3 pr-5"><ResponsiveContainer>
            <BarChart data={weekly} margin={{ top: 10, right: 0, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
              <XAxis dataKey="label" {...axis} interval={1} /><YAxis allowDecimals={false} {...axis} />
              <Tooltip cursor={{ fill: 'rgb(var(--elevated))' }} content={<Tip unit=" sesiones" />} />
              <Bar dataKey="sesiones" fill={GYM} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
        <Card>
          <CardHeader title="Volumen de entrenamiento" subtitle="kg × repeticiones por semana" icon={Weight} iconColor="#E8A45B" />
          <div className="h-[220px] p-3 pr-5"><ResponsiveContainer>
            <BarChart data={weekly} margin={{ top: 10, right: 0, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
              <XAxis dataKey="label" {...axis} interval={1} /><YAxis {...axis} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
              <Tooltip cursor={{ fill: 'rgb(var(--elevated))' }} content={<Tip unit=" kg" />} />
              <Bar dataKey="volumen" fill="#E8A45B" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <div className="flex items-center gap-2.5"><span className="grid h-7 w-7 place-items-center rounded-lg bg-info/15 text-info"><Activity size={15} /></span><h3 className="text-[14px] font-semibold">Evolución por ejercicio</h3></div>
          <Select value={ex} onChange={(e) => setExId(e.target.value)} className="h-9 w-auto min-w-[220px]">
            {usedExercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </div>
        <div className="grid gap-2 p-3 pr-5 lg:grid-cols-2">
          <div>
            <p className="px-3 pb-1 text-[12px] text-muted">Carga máxima (kg)</p>
            <div className="h-[200px]"><ResponsiveContainer>
              <LineChart data={evolution} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
                <XAxis dataKey="label" {...axis} /><YAxis {...axis} domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip content={<Tip unit=" kg" />} />
                <Line type="monotone" dataKey="max" stroke="#69A8FF" strokeWidth={2} dot={{ r: 4, fill: '#69A8FF', stroke: 'rgb(var(--card))', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer></div>
          </div>
          <div>
            <p className="px-3 pb-1 text-[12px] text-muted">Repeticiones totales por sesión</p>
            <div className="h-[200px]"><ResponsiveContainer>
              <LineChart data={evolution} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
                <XAxis dataKey="label" {...axis} /><YAxis {...axis} />
                <Tooltip content={<Tip unit=" reps" />} />
                <Line type="monotone" dataKey="reps" stroke="#8B7CFF" strokeWidth={2} dot={{ r: 4, fill: '#8B7CFF', stroke: 'rgb(var(--card))', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer></div>
          </div>
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card>
          <CardHeader title="Frecuencia por grupo muscular" subtitle="Series completadas · últimos 30 días" icon={Dumbbell} iconColor={GYM} />
          <ul className="flex flex-col gap-2 p-5">
            {muscle.map((m) => (
              <li key={m.g} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-[12.5px]">
                <span className="truncate text-fg/85">{m.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-line/50"><motion.span initial={{ width: 0 }} animate={{ width: `${(m.sets / maxMuscle) * 100}%` }} className="block h-full rounded-full" style={{ background: GYM }} /></span>
                <span className="text-right font-medium tabular">{m.sets}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Marcas personales" subtitle="Calculadas con tus series completadas" icon={Trophy} iconColor="#E8A45B" />
          <div className="scroll overflow-x-auto p-3">
            <table className="w-full min-w-[480px] text-[13px]">
              <thead><tr className="text-left text-[11.5px] text-muted"><th className="px-2 pb-2 font-medium">Ejercicio</th><th className="px-2 pb-2 font-medium">Peso máx.</th><th className="px-2 pb-2 font-medium">1RM est.</th><th className="px-2 pb-2 font-medium">Reps máx.</th><th className="px-2 pb-2 font-medium">Fecha</th></tr></thead>
              <tbody>
                {prs.map((p) => (
                  <tr key={p.exerciseId} className="border-t border-line/50">
                    <td className="px-2 py-2 font-medium">{p.name}</td>
                    <td className="px-2 py-2 tabular">{p.maxWeight ? `${formatNumber(p.maxWeight, 1)} kg × ${p.maxWeightReps}` : '—'}</td>
                    <td className="px-2 py-2 tabular text-muted">{p.best1rm ? `${formatNumber(p.best1rm, 1)} kg` : '—'}</td>
                    <td className="px-2 py-2 tabular">{p.maxReps}</td>
                    <td className="px-2 py-2 text-muted">{fmt(new Date(p.maxWeightDate), 'd MMM')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}

function Tip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null
  return <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop"><div className="text-muted">{label}</div><div className="font-semibold tabular">{formatNumber(payload[0].value, 1)}{unit}</div></div>
}
