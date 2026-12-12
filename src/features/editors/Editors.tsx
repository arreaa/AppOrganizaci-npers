import { useMemo } from 'react'
import { toast } from 'sonner'
import { BookMarked, CheckSquare, ClipboardList, Dumbbell, GraduationCap, ListChecks, Target, Wallet } from 'lucide-react'
import { BookOpen, Sparkles, Lightbulb, Moon, Droplets, Footprints, Apple, Brain, Music, PenLine, Sun, Heart, Leaf, Coffee, Circle, type LucideIcon } from 'lucide-react'
import { ColorPicker, Field, Input, Select, Textarea } from '@/components/ui/primitives'
import { useStore } from '@/data/store'
import {
  GOAL_CATEGORY_META, GOAL_STATUS_META, PALETTE, PRIORITY_META, SESSION_STATUS_META, TASK_STATUS_META, EXPENSE_CATEGORIES, INCOME_CATEGORIES,
} from '@/data/meta'
import { GOAL_CATEGORIES, type GoalCategory, type GoalStatus, type HabitFrequency, type Priority, type SessionStatus, type TaskStatus } from '@/data/types'
import { combine, datePart, timePart, toDTStr, todayStr } from '@/lib/dates'
import { nowISO } from '@/lib/utils'
import { ChipSelect, EditorModal, Row2, Row3, deleteWithUndo, useFormState } from './kit'
import { roundToNextHalf } from './EventEditor'

type P = { id?: string; defaults?: Record<string, unknown>; onClose: () => void }

/* ═════════════ Tarea ═════════════ */
export function TaskEditor({ id, defaults, onClose }: P) {
  const t = useStore((s) => (id ? s.db.tasks.find((x) => x.id === id) : undefined))
  const subjects = useStore((s) => s.db.subjects)
  const goals = useStore((s) => s.db.goals)
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({
    title: t?.title ?? (defaults?.title as string) ?? '',
    description: t?.description ?? '',
    subjectId: t?.subjectId ?? (defaults?.subjectId as string) ?? '',
    goalId: t?.goalId ?? (defaults?.goalId as string) ?? '',
    dueDate: t?.dueDate ?? (defaults?.dueDate as string) ?? '',
    dueTime: t?.dueTime ?? '',
    priority: (t?.priority ?? 'medium') as Priority,
    status: (t?.status ?? 'todo') as TaskStatus,
    estimatedMinutes: t?.estimatedMinutes ?? 30,
    spentMinutes: t?.spentMinutes ?? 0,
  })
  const canSave = f.title.trim().length > 0
  const save = () => {
    if (!canSave) return
    const data = {
      title: f.title.trim(),
      description: f.description,
      subjectId: f.subjectId || null,
      goalId: f.goalId || null,
      dueDate: f.dueDate || null,
      dueTime: f.dueDate && f.dueTime ? f.dueTime : null,
      priority: f.priority,
      status: f.status,
      estimatedMinutes: Math.max(0, Number(f.estimatedMinutes) || 0),
      spentMinutes: Math.max(0, Number(f.spentMinutes) || 0),
      completedAt: f.status === 'done' ? t?.completedAt ?? nowISO() : null,
    }
    if (t) update('tasks', t.id, data)
    else insert('tasks', data)
    toast.success(t ? 'Tarea actualizada' : 'Tarea creada')
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={t ? 'Editar tarea' : 'Nueva tarea'} icon={CheckSquare} onSave={save} canSave={canSave}
      onDelete={t ? async () => (await deleteWithUndo('tasks', t.id, 'tarea')) && onClose() : undefined}>
      <Input autoFocus placeholder="¿Qué hay que hacer?" value={f.title} onChange={(e) => set('title', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Prioridad">
        <ChipSelect value={f.priority} onChange={(v) => set('priority', v)} options={(['low', 'medium', 'high', 'urgent'] as Priority[]).map((p) => ({ value: p, label: PRIORITY_META[p].label, color: PRIORITY_META[p].color }))} />
      </Field>
      <Row2>
        <Field label="Asignatura">
          <Select value={f.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
            <option value="">Sin asignatura</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Objetivo vinculado">
          <Select value={f.goalId} onChange={(e) => set('goalId', e.target.value)}>
            <option value="">Ninguno</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </Select>
        </Field>
      </Row2>
      <Row3>
        <Field label="Fecha de entrega">
          <Input type="date" value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
        </Field>
        <Field label="Hora (opcional)" hint="Aparecerá en la agenda">
          <Input type="time" value={f.dueTime} disabled={!f.dueDate} onChange={(e) => set('dueTime', e.target.value)} />
        </Field>
        <Field label="Estado">
          <Select value={f.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
            {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((s) => <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>)}
          </Select>
        </Field>
      </Row3>
      <Row2>
        <Field label="Tiempo estimado (min)">
          <Input type="number" min={0} step={5} value={f.estimatedMinutes} onChange={(e) => set('estimatedMinutes', Number(e.target.value))} />
        </Field>
        <Field label="Tiempo empleado (min)">
          <Input type="number" min={0} step={5} value={f.spentMinutes} onChange={(e) => set('spentMinutes', Number(e.target.value))} />
        </Field>
      </Row2>
      <Field label="Descripción">
        <Textarea rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Detalles, enlaces, pasos…" />
      </Field>
    </EditorModal>
  )
}

/* ═════════════ Asignatura ═════════════ */
export function SubjectEditor({ id, onClose }: P) {
  const s0 = useStore((s) => (id ? s.db.subjects.find((x) => x.id === id) : undefined))
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({ name: s0?.name ?? '', color: s0?.color ?? PALETTE[1], teacher: s0?.teacher ?? '', description: s0?.description ?? '', goal: s0?.goal ?? '' })
  const canSave = f.name.trim().length > 0
  const save = () => {
    if (!canSave) return
    if (s0) update('subjects', s0.id, { ...f, name: f.name.trim() })
    else insert('subjects', { ...f, name: f.name.trim() })
    toast.success(s0 ? 'Asignatura actualizada' : 'Asignatura creada')
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={s0 ? 'Editar asignatura' : 'Nueva asignatura'} icon={BookMarked} onSave={save} canSave={canSave}
      onDelete={s0 ? async () => (await deleteWithUndo('subjects', s0.id, 'asignatura', { description: 'Se eliminarán también sus exámenes. Las tareas y sesiones quedarán sin asignatura.' })) && onClose() : undefined}>
      <Input autoFocus placeholder="Nombre de la asignatura" value={f.name} onChange={(e) => set('name', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Color"><ColorPicker value={f.color} onChange={(c) => set('color', c)} colors={PALETTE} /></Field>
      <Field label="Profesor/a (opcional)"><Input value={f.teacher} onChange={(e) => set('teacher', e.target.value)} /></Field>
      <Field label="Objetivo académico"><Input placeholder="Ej. Aprobar con más de un 7" value={f.goal} onChange={(e) => set('goal', e.target.value)} /></Field>
      <Field label="Descripción"><Textarea rows={2} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
    </EditorModal>
  )
}

/* ═════════════ Examen ═════════════ */
export function ExamEditor({ id, defaults, onClose }: P) {
  const e0 = useStore((s) => (id ? s.db.exams.find((x) => x.id === id) : undefined))
  const subjects = useStore((s) => s.db.subjects)
  const { insert, update } = useStore.getState()
  const start = e0?.date ?? (defaults?.start as string) ?? combine(todayStr(), '09:00')
  const [f, set] = useFormState({
    title: e0?.title ?? '',
    subjectId: e0?.subjectId ?? (defaults?.subjectId as string) ?? subjects[0]?.id ?? '',
    date: datePart(start),
    time: timePart(start),
    durationMinutes: e0?.durationMinutes ?? 90,
    syllabus: e0?.syllabus ?? '',
    preparation: e0?.preparation ?? 0,
    notes: e0?.notes ?? '',
    location: e0?.location ?? '',
    grade: e0?.grade ?? '',
  })
  const canSave = f.title.trim().length > 0 && !!f.subjectId && !!f.date
  const save = () => {
    if (!canSave) return
    const data = {
      title: f.title.trim(), subjectId: f.subjectId, date: combine(f.date, f.time || '09:00'), durationMinutes: Number(f.durationMinutes) || 60,
      syllabus: f.syllabus, preparation: Math.max(0, Math.min(100, Number(f.preparation))), notes: f.notes, location: f.location,
      grade: f.grade === '' || f.grade == null ? null : Number(f.grade),
    }
    if (e0) update('exams', e0.id, data)
    else insert('exams', data)
    toast.success(e0 ? 'Examen actualizado' : 'Examen creado', { description: 'Ya aparece en la agenda.' })
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={e0 ? 'Editar examen' : 'Nuevo examen'} icon={GraduationCap} onSave={save} canSave={canSave}
      onDelete={e0 ? async () => (await deleteWithUndo('exams', e0.id, 'examen')) && onClose() : undefined}>
      {subjects.length === 0 && <p className="rounded-xl bg-warning/10 px-3 py-2 text-[13px] text-warning">Primero crea una asignatura en Estudios.</p>}
      <Input autoFocus placeholder="Nombre del examen" value={f.title} onChange={(e) => set('title', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Row2>
        <Field label="Asignatura">
          <Select value={f.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Lugar (opcional)"><Input value={f.location} onChange={(e) => set('location', e.target.value)} /></Field>
      </Row2>
      <Row3>
        <Field label="Fecha"><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Hora"><Input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} /></Field>
        <Field label="Duración (min)"><Input type="number" min={5} step={5} value={f.durationMinutes} onChange={(e) => set('durationMinutes', Number(e.target.value))} /></Field>
      </Row3>
      <Field label={`Nivel de preparación · ${f.preparation}%`}>
        <input type="range" min={0} max={100} step={5} value={f.preparation} onChange={(e) => set('preparation', Number(e.target.value))} className="accent-[rgb(var(--accent))]" />
      </Field>
      <Field label="Temario"><Textarea rows={3} value={f.syllabus} onChange={(e) => set('syllabus', e.target.value)} placeholder="Temas que entran…" /></Field>
      <Row2>
        <Field label="Notas"><Input value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        <Field label="Nota obtenida (opcional)"><Input type="number" step={0.1} value={f.grade ?? ''} onChange={(e) => set('grade', e.target.value as unknown as number)} /></Field>
      </Row2>
    </EditorModal>
  )
}

/* ═════════════ Sesión de estudio ═════════════ */
export function StudySessionEditor({ id, defaults, onClose }: P) {
  const s0 = useStore((s) => (id ? s.db.studySessions.find((x) => x.id === id) : undefined))
  const subjects = useStore((s) => s.db.subjects)
  const { insert, update } = useStore.getState()
  const start = s0?.start ?? (defaults?.start as string) ?? toDTStr(roundToNextHalf(new Date()))
  const [f, set] = useFormState({
    subjectId: s0?.subjectId ?? (defaults?.subjectId as string) ?? subjects[0]?.id ?? '',
    date: datePart(start),
    time: timePart(start),
    durationMinutes: s0?.durationMinutes ?? (defaults?.durationMinutes as number) ?? 60,
    actualMinutes: s0?.actualMinutes ?? 0,
    objective: s0?.objective ?? '',
    status: (s0?.status ?? 'planned') as SessionStatus,
    notes: s0?.notes ?? '',
  })
  const save = () => {
    const data = {
      subjectId: f.subjectId || null, start: combine(f.date, f.time), durationMinutes: Math.max(5, Number(f.durationMinutes) || 60),
      actualMinutes: f.status === 'completed' && !Number(f.actualMinutes) ? Number(f.durationMinutes) : Math.max(0, Number(f.actualMinutes) || 0),
      objective: f.objective, status: f.status, notes: f.notes, pomodoros: s0?.pomodoros ?? 0,
    }
    if (s0) update('studySessions', s0.id, data)
    else insert('studySessions', data)
    toast.success(s0 ? 'Sesión actualizada' : 'Sesión planificada', { description: 'Visible en la agenda.' })
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={s0 ? 'Editar sesión de estudio' : 'Nueva sesión de estudio'} icon={ClipboardList} onSave={save}
      onDelete={s0 ? async () => (await deleteWithUndo('studySessions', s0.id, 'sesión')) && onClose() : undefined}>
      <Field label="Asignatura">
        <Select value={f.subjectId} onChange={(e) => set('subjectId', e.target.value)}>
          <option value="">General</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <Field label="Objetivo de la sesión"><Input autoFocus placeholder="Ej. Terminar el tema 3" value={f.objective} onChange={(e) => set('objective', e.target.value)} /></Field>
      <Row3>
        <Field label="Fecha"><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Hora"><Input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} /></Field>
        <Field label="Duración (min)"><Input type="number" min={5} step={5} value={f.durationMinutes} onChange={(e) => set('durationMinutes', Number(e.target.value))} /></Field>
      </Row3>
      <Row2>
        <Field label="Estado">
          <Select value={f.status} onChange={(e) => set('status', e.target.value as SessionStatus)}>
            {(Object.keys(SESSION_STATUS_META) as SessionStatus[]).map((s) => <option key={s} value={s}>{SESSION_STATUS_META[s].label}</option>)}
          </Select>
        </Field>
        <Field label="Minutos estudiados" hint="Se rellena solo con el Pomodoro"><Input type="number" min={0} value={f.actualMinutes} onChange={(e) => set('actualMinutes', Number(e.target.value))} /></Field>
      </Row2>
      <Field label="Notas"><Textarea rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
    </EditorModal>
  )
}

/* ═════════════ Entrenamiento programado ═════════════ */
export function WorkoutEditor({ id, defaults, onClose }: P) {
  const w0 = useStore((s) => (id ? s.db.workoutSessions.find((x) => x.id === id) : undefined))
  const routines = useStore((s) => s.db.routines)
  const days = useStore((s) => s.db.workoutDays)
  const { insert, update } = useStore.getState()
  const active = routines.find((r) => r.isActive) ?? routines[0]
  const start = w0?.scheduledStart ?? (defaults?.start as string) ?? combine(todayStr(), '18:00')
  const [f, set] = useFormState({
    routineId: w0?.routineId ?? (defaults?.routineId as string) ?? active?.id ?? '',
    dayId: w0?.dayId ?? (defaults?.dayId as string) ?? '',
    title: w0?.title ?? '',
    date: datePart(start),
    time: timePart(start),
    plannedMinutes: w0?.plannedMinutes ?? 75,
    notes: w0?.notes ?? '',
  })
  const routineDays = useMemo(() => days.filter((d) => d.routineId === f.routineId).sort((a, b) => a.order - b.order), [days, f.routineId])
  const dayId = f.dayId && routineDays.some((d) => d.id === f.dayId) ? f.dayId : routineDays[0]?.id ?? ''
  const day = routineDays.find((d) => d.id === dayId)
  const save = () => {
    const data = {
      routineId: f.routineId || null, dayId: dayId || null, title: f.title.trim() || day?.name || 'Entrenamiento libre',
      scheduledStart: combine(f.date, f.time), plannedMinutes: Number(f.plannedMinutes) || 60, notes: f.notes,
    }
    if (w0) update('workoutSessions', w0.id, data)
    else insert('workoutSessions', { ...data, startedAt: null, endedAt: null, durationSeconds: 0, status: 'scheduled' })
    toast.success(w0 ? 'Entrenamiento actualizado' : 'Entrenamiento programado', { description: 'Ya aparece en la agenda.' })
    onClose()
  }
  const locked = w0 && w0.status !== 'scheduled'
  return (
    <EditorModal open onClose={onClose} title={w0 ? 'Editar entrenamiento' : 'Programar entrenamiento'} icon={Dumbbell} onSave={save}
      onDelete={w0 ? async () => (await deleteWithUndo('workoutSessions', w0.id, 'entrenamiento', w0.status === 'completed' ? { description: 'Se borrará del historial junto con sus series registradas.' } : {})) && onClose() : undefined}>
      <Row2>
        <Field label="Rutina">
          <Select value={f.routineId} disabled={!!locked} onChange={(e) => { set('routineId', e.target.value); set('dayId', '') }}>
            <option value="">Entrenamiento libre</option>
            {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <Field label="Día / sesión">
          <Select value={dayId} disabled={!f.routineId || !!locked} onChange={(e) => set('dayId', e.target.value)}>
            {routineDays.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
      </Row2>
      <Field label="Título (opcional)"><Input placeholder={day?.name ?? 'Entrenamiento'} value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
      <Row3>
        <Field label="Fecha"><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Hora"><Input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} /></Field>
        <Field label="Duración prevista"><Input type="number" min={10} step={5} value={f.plannedMinutes} onChange={(e) => set('plannedMinutes', Number(e.target.value))} /></Field>
      </Row3>
      <Field label="Notas"><Textarea rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
    </EditorModal>
  )
}

/* ═════════════ Hábito ═════════════ */
const HABIT_ICON_MAP: Record<string, LucideIcon> = { BookOpen, GraduationCap, Dumbbell, Sparkles, Lightbulb, Moon, Droplets, Footprints, Apple, Brain, Music, PenLine, Sun, Heart, Leaf, Coffee }
export const HABIT_ICONS = Object.keys(HABIT_ICON_MAP)
export function HabitIcon({ name, size = 16, className, style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const C = HABIT_ICON_MAP[name] ?? Circle
  return <C size={size} className={className} style={style} />
}

export function HabitEditor({ id, onClose }: P) {
  const h0 = useStore((s) => (id ? s.db.habits.find((x) => x.id === id) : undefined))
  const count = useStore((s) => s.db.habits.length)
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({
    name: h0?.name ?? '',
    icon: h0?.icon ?? 'Sparkles',
    color: h0?.color ?? PALETTE[0],
    ftype: (h0?.frequency.type ?? 'daily') as HabitFrequency['type'],
    days: h0?.frequency.type === 'weekdays' ? h0.frequency.days : [1, 2, 3, 4, 5],
    times: h0?.frequency.type === 'times_per_week' ? h0.frequency.count : 3,
    reminderTime: h0?.reminderTime ?? '',
  })
  const canSave = f.name.trim().length > 0 && (f.ftype !== 'weekdays' || f.days.length > 0)
  const save = () => {
    if (!canSave) return
    const frequency: HabitFrequency = f.ftype === 'daily' ? { type: 'daily' } : f.ftype === 'weekdays' ? { type: 'weekdays', days: f.days } : { type: 'times_per_week', count: Math.max(1, Math.min(7, f.times)) }
    const data = { name: f.name.trim(), icon: f.icon, color: f.color, frequency, reminderTime: f.reminderTime || null }
    if (h0) update('habits', h0.id, data)
    else insert('habits', { ...data, archived: false, order: count })
    toast.success(h0 ? 'Hábito actualizado' : 'Hábito creado')
    onClose()
  }
  const WD = [{ v: 1, l: 'L' }, { v: 2, l: 'M' }, { v: 3, l: 'X' }, { v: 4, l: 'J' }, { v: 5, l: 'V' }, { v: 6, l: 'S' }, { v: 0, l: 'D' }]
  return (
    <EditorModal open onClose={onClose} title={h0 ? 'Editar hábito' : 'Nuevo hábito'} icon={ListChecks} onSave={save} canSave={canSave}
      onDelete={h0 ? async () => (await deleteWithUndo('habits', h0.id, 'hábito', { description: 'Se borrará también su historial. Si sólo quieres pausarlo, archívalo.' })) && onClose() : undefined}>
      <Input autoFocus placeholder="Ej. Leer 20 minutos" value={f.name} onChange={(e) => set('name', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Icono">
        <div className="flex flex-wrap gap-1.5">
          {HABIT_ICONS.map((ic) => (
            <button key={ic} type="button" onClick={() => set('icon', ic)} className={`grid h-9 w-9 place-items-center rounded-xl border transition-colors ${f.icon === ic ? 'border-transparent' : 'border-line text-muted hover:text-fg'}`} style={f.icon === ic ? { background: `color-mix(in srgb, ${f.color} 22%, transparent)`, color: f.color } : undefined}>
              <HabitIcon name={ic} size={17} />
            </button>
          ))}
        </div>
      </Field>
      <Field label="Color"><ColorPicker value={f.color} onChange={(c) => set('color', c)} colors={PALETTE} /></Field>
      <Field label="Frecuencia">
        <ChipSelect value={f.ftype} onChange={(v) => set('ftype', v)} options={[{ value: 'daily', label: 'Cada día' }, { value: 'weekdays', label: 'Días concretos' }, { value: 'times_per_week', label: 'Veces por semana' }]} />
      </Field>
      {f.ftype === 'weekdays' && (
        <div className="flex gap-1.5">
          {WD.map((d) => {
            const on = f.days.includes(d.v)
            return <button key={d.v} type="button" onClick={() => set('days', on ? f.days.filter((x) => x !== d.v) : [...f.days, d.v])} className={`grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold ${on ? 'bg-accent text-white' : 'border border-line text-muted'}`}>{d.l}</button>
          })}
        </div>
      )}
      {f.ftype === 'times_per_week' && (
        <Field label={`${f.times} veces por semana`}>
          <input type="range" min={1} max={7} value={f.times} onChange={(e) => set('times', Number(e.target.value))} className="accent-[rgb(var(--accent))]" />
        </Field>
      )}
      <Field label="Recordatorio (opcional)" hint="Se avisará dentro de la app a esta hora si aún no lo has marcado.">
        <Input type="time" value={f.reminderTime} onChange={(e) => set('reminderTime', e.target.value)} />
      </Field>
    </EditorModal>
  )
}

/* ═════════════ Objetivo ═════════════ */
export function GoalEditor({ id, onClose }: P) {
  const g0 = useStore((s) => (id ? s.db.goals.find((x) => x.id === id) : undefined))
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({
    title: g0?.title ?? '',
    description: g0?.description ?? '',
    category: (g0?.category ?? 'personal') as GoalCategory,
    startDate: g0?.startDate ?? todayStr(),
    targetDate: g0?.targetDate ?? '',
    status: (g0?.status ?? 'not_started') as GoalStatus,
    progressMode: g0?.progressMode ?? ('tasks' as 'tasks' | 'manual'),
    manualProgress: g0?.manualProgress ?? 0,
  })
  const canSave = f.title.trim().length > 0
  const save = () => {
    if (!canSave) return
    const data = { ...f, title: f.title.trim(), targetDate: f.targetDate || null }
    if (g0) update('goals', g0.id, data)
    else insert('goals', data)
    toast.success(g0 ? 'Objetivo actualizado' : 'Objetivo creado')
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={g0 ? 'Editar objetivo' : 'Nuevo objetivo'} icon={Target} onSave={save} canSave={canSave}
      onDelete={g0 ? async () => (await deleteWithUndo('goals', g0.id, 'objetivo', { description: 'Sus tareas se conservarán, pero sin objetivo vinculado.' })) && onClose() : undefined}>
      <Input autoFocus placeholder="¿Qué quieres conseguir?" value={f.title} onChange={(e) => set('title', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Categoría">
        <ChipSelect value={f.category} onChange={(v) => set('category', v)} options={GOAL_CATEGORIES.map((c) => ({ value: c, label: GOAL_CATEGORY_META[c].label, color: GOAL_CATEGORY_META[c].color }))} />
      </Field>
      <Field label="Descripción"><Textarea rows={2} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Row3>
        <Field label="Inicio"><Input type="date" value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></Field>
        <Field label="Fecha objetivo"><Input type="date" value={f.targetDate} onChange={(e) => set('targetDate', e.target.value)} /></Field>
        <Field label="Estado">
          <Select value={f.status} onChange={(e) => set('status', e.target.value as GoalStatus)}>
            {(Object.keys(GOAL_STATUS_META) as GoalStatus[]).map((s) => <option key={s} value={s}>{GOAL_STATUS_META[s].label}</option>)}
          </Select>
        </Field>
      </Row3>
      <Field label="Cómo se mide el progreso">
        <ChipSelect value={f.progressMode} onChange={(v) => set('progressMode', v)} options={[{ value: 'tasks', label: 'Con sus tareas' }, { value: 'manual', label: 'Manualmente' }]} />
      </Field>
      {f.progressMode === 'manual' && (
        <Field label={`Progreso · ${f.manualProgress}%`}>
          <input type="range" min={0} max={100} step={1} value={f.manualProgress} onChange={(e) => set('manualProgress', Number(e.target.value))} className="accent-[rgb(var(--accent))]" />
        </Field>
      )}
    </EditorModal>
  )
}

/* ═════════════ Movimiento financiero ═════════════ */
export function TransactionEditor({ id, defaults, onClose }: P) {
  const t0 = useStore((s) => (id ? s.db.transactions.find((x) => x.id === id) : undefined))
  const currency = useStore((s) => s.settings.currency)
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({
    type: (t0?.type ?? (defaults?.type as 'income' | 'expense') ?? 'expense') as 'income' | 'expense',
    amount: t0 ? String(t0.amount) : '',
    category: t0?.category ?? 'Comida',
    date: t0?.date ?? todayStr(),
    description: t0?.description ?? '',
  })
  const cats = f.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const amount = Number(String(f.amount).replace(',', '.'))
  const canSave = amount > 0 && !!f.date
  const save = () => {
    if (!canSave) return
    const data = { type: f.type, amount: Math.round(amount * 100) / 100, category: cats.includes(f.category) ? f.category : cats[0], date: f.date, description: f.description }
    if (t0) update('transactions', t0.id, data)
    else insert('transactions', data)
    toast.success(t0 ? 'Movimiento actualizado' : f.type === 'income' ? 'Ingreso registrado' : 'Gasto registrado')
    onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={t0 ? 'Editar movimiento' : 'Nuevo movimiento'} icon={Wallet} onSave={save} canSave={canSave} size="sm"
      onDelete={t0 ? async () => (await deleteWithUndo('transactions', t0.id, 'movimiento')) && onClose() : undefined}>
      <ChipSelect value={f.type} onChange={(v) => { set('type', v); set('category', v === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]) }} options={[{ value: 'expense', label: 'Gasto', color: '#F0707A' }, { value: 'income', label: 'Ingreso', color: '#65C995' }]} />
      <Field label={`Importe (${currency})`}>
        <Input autoFocus inputMode="decimal" placeholder="0,00" value={f.amount} onChange={(e) => set('amount', e.target.value)} className="h-14 text-[24px] font-semibold tabular" />
      </Field>
      <Row2>
        <Field label="Categoría">
          <Select value={cats.includes(f.category) ? f.category : cats[0]} onChange={(e) => set('category', e.target.value)}>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Fecha"><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
      </Row2>
      <Field label="Descripción"><Input placeholder="Ej. Supermercado" value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
    </EditorModal>
  )
}
