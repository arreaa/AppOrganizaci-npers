import { useState } from 'react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowDown, ArrowUp, CalendarPlus, Copy, Dumbbell, Layers, MoreHorizontal, Pencil, Play, Plus, Star, Timer, Trash2, X } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, Card, EmptyState, Input, PageHeader } from '@/components/ui/primitives'
import { confirm, openMenu } from '@/components/ui/overlay'
import { MUSCLE_META } from '@/data/meta'
import type { ExerciseSet } from '@/data/types'
import { cn } from '@/lib/utils'
import { deleteWithUndo } from '@/features/editors/kit'
import { ExercisePicker } from './GymEditors'
import { startNow } from './workoutActions'
import { lastPerformance } from './stats'

export function duplicateRoutine(id: string) {
  const s = useStore.getState()
  const r = s.db.routines.find((x) => x.id === id)
  if (!r) return
  const nr = s.insert('routines', { name: `${r.name} (copia)`, description: r.description, goal: r.goal, frequencyPerWeek: r.frequencyPerWeek, isActive: false })
  for (const d of s.db.workoutDays.filter((x) => x.routineId === id)) copyDay(d.id, nr.id, d.name, d.order)
  toast.success('Rutina duplicada')
}

function copyDay(dayId: string, routineId: string, name: string, order: number) {
  const s = useStore.getState()
  const d = s.db.workoutDays.find((x) => x.id === dayId)!
  const nd = s.insert('workoutDays', { routineId, name, focus: d.focus, order })
  for (const re of s.db.routineExercises.filter((x) => x.dayId === dayId)) {
    const nre = s.insert('routineExercises', { dayId: nd.id, exerciseId: re.exerciseId, order: re.order, restSeconds: re.restSeconds, notes: re.notes })
    s.insertMany('exerciseSets', s.db.exerciseSets.filter((x) => x.routineExerciseId === re.id).map((x) => ({ routineExerciseId: nre.id, order: x.order, targetReps: x.targetReps, targetWeight: x.targetWeight, kind: x.kind })))
  }
  return nd.id
}

export function RoutineBuilder({ routineId }: { routineId: string }) {
  const db = useStore((s) => s.db)
  const { setSub, openEditor } = useUI()
  const r = db.routines.find((x) => x.id === routineId)
  const days = db.workoutDays.filter((d) => d.routineId === routineId).sort((a, b) => a.order - b.order)
  const [dayId, setDayId] = useState<string | null>(null)
  const [picker, setPicker] = useState(false)
  const active = days.find((d) => d.id === dayId) ?? days[0]
  const { insert, update, insertMany } = useStore.getState()
  const inProgress = db.workoutSessions.some((w) => w.status === 'in_progress')

  if (!r) return <Card><EmptyState icon={Layers} title="Rutina no encontrada" action={<Button onClick={() => setSub('rutinas')}>Volver</Button>} /></Card>

  const res = active ? db.routineExercises.filter((x) => x.dayId === active.id).sort((a, b) => a.order - b.order) : []

  const addDay = () => {
    const d = insert('workoutDays', { routineId, name: `Día ${days.length + 1}`, focus: '', order: days.length })
    setDayId(d.id)
  }
  const moveDay = (dir: -1 | 1) => {
    if (!active) return
    const i = days.findIndex((d) => d.id === active.id)
    const j = i + dir
    if (j < 0 || j >= days.length) return
    update('workoutDays', days[i].id, { order: days[j].order })
    update('workoutDays', days[j].id, { order: days[i].order })
  }
  const addExercises = (ids: string[]) => {
    if (!active) return
    ids.forEach((exId, k) => {
      const last = lastPerformance(useStore.getState().db, exId)
      const re = insert('routineExercises', { dayId: active.id, exerciseId: exId, order: res.length + k, restSeconds: 90, notes: '' })
      const base = last?.sets.length ? last.sets.slice(0, 4).map((s, i) => ({ order: i, targetReps: s.reps, targetWeight: s.weight })) : [0, 1, 2].map((i) => ({ order: i, targetReps: 10, targetWeight: 0 }))
      insertMany('exerciseSets', base.map((b) => ({ ...b, routineExerciseId: re.id, kind: 'normal' as const })))
    })
    toast.success(`${ids.length} ${ids.length === 1 ? 'ejercicio añadido' : 'ejercicios añadidos'}`)
  }
  const moveEx = (id: string, dir: -1 | 1) => {
    const i = res.findIndex((x) => x.id === id)
    const j = i + dir
    if (j < 0 || j >= res.length) return
    update('routineExercises', res[i].id, { order: res[j].order })
    update('routineExercises', res[j].id, { order: res[i].order })
  }
  const setActive = () => {
    useStore.getState().updateWhere('routines', () => true, { isActive: false })
    update('routines', r.id, { isActive: true })
    toast.success('Rutina activada')
  }

  return (
    <>
      <button onClick={() => setSub('rutinas')} className="mb-3 text-[13px] text-muted hover:text-fg">← Biblioteca de rutinas</button>
      <PageHeader title={r.name} description={<>{r.goal || 'Sin objetivo'} · {r.frequencyPerWeek} días por semana{r.description ? ` · ${r.description}` : ''}</>} icon={Layers}
        actions={<>
          {!r.isActive && <Button icon={Star} onClick={setActive}>Activar</Button>}
          {r.isActive && <Badge color="#65C995"><Star size={11} fill="currentColor" />Rutina activa</Badge>}
          <Button icon={Pencil} onClick={() => openEditor({ kind: 'routine', id: r.id })}>Datos</Button>
          <Button size="icon" variant="ghost" icon={MoreHorizontal} aria-label="Más" onClick={(e) => openMenu(e, [
            { label: 'Duplicar rutina', icon: Copy, onSelect: () => duplicateRoutine(r.id) },
            'separator',
            { label: 'Eliminar rutina', icon: Trash2, danger: true, onSelect: async () => { if (await deleteWithUndo('routines', r.id, 'rutina', { description: 'El historial de entrenamientos se conserva.' })) setSub('rutinas') } },
          ])} />
        </>} />

      {/* Días */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-line/70 bg-bg2 p-1">
          {days.map((d) => (
            <button key={d.id} onClick={() => setDayId(d.id)} className={cn('relative h-9 shrink-0 rounded-xl px-3.5 text-[13px] font-medium transition-colors', active?.id === d.id ? 'text-fg' : 'text-muted hover:text-fg')}>
              {active?.id === d.id && <motion.span layoutId="day-tab" className="absolute inset-0 rounded-xl bg-elevated ring-1 ring-line" />}
              <span className="relative">{d.name}</span>
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" icon={Plus} onClick={addDay}>Añadir día</Button>
      </div>

      {!active ? (
        <Card><EmptyState icon={Layers} title="Esta rutina no tiene días" description="Divide tu rutina en días o sesiones." action={<Button variant="primary" icon={Plus} onClick={addDay}>Añadir día</Button>} /></Card>
      ) : (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-wrap items-end gap-3 p-4">
            <label className="flex min-w-[200px] flex-1 flex-col gap-1"><span className="label">Nombre del día</span>
              <Input key={`n-${active.id}`} defaultValue={active.name} onBlur={(e) => e.target.value.trim() && update('workoutDays', active.id, { name: e.target.value.trim() })} />
            </label>
            <label className="flex min-w-[200px] flex-1 flex-col gap-1"><span className="label">Enfoque</span>
              <Input key={`f-${active.id}`} defaultValue={active.focus} placeholder="Ej. Pecho, hombro y tríceps" onBlur={(e) => update('workoutDays', active.id, { focus: e.target.value })} />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={Play} className="!bg-success text-bg !shadow-none" disabled={!res.length || inProgress} onClick={() => startNow(r.id, active.id)}>Empezar ahora</Button>
              <Button icon={CalendarPlus} onClick={() => openEditor({ kind: 'workout', defaults: { routineId: r.id, dayId: active.id } })}>Programar</Button>
              <Button size="icon" variant="ghost" icon={MoreHorizontal} aria-label="Opciones del día" onClick={(e) => openMenu(e, [
                { label: 'Mover a la izquierda', icon: ArrowUp, onSelect: () => moveDay(-1) },
                { label: 'Mover a la derecha', icon: ArrowDown, onSelect: () => moveDay(1) },
                { label: 'Duplicar día', icon: Copy, onSelect: () => { setDayId(copyDay(active.id, r.id, `${active.name} (copia)`, days.length)); toast.success('Día duplicado') } },
                'separator',
                { label: 'Eliminar día', icon: Trash2, danger: true, onSelect: async () => { if (await deleteWithUndo('workoutDays', active.id, 'día', { description: 'Se quitarán sus ejercicios. El historial se conserva.' })) setDayId(null) } },
              ])} />
            </div>
          </Card>

          <AnimatePresence initial={false}>
            {res.map((re, i) => (
              <motion.div key={re.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
                <RoutineExerciseCard reId={re.id} index={i} total={res.length} onMove={(d) => moveEx(re.id, d)} />
              </motion.div>
            ))}
          </AnimatePresence>
          {!res.length && <Card><EmptyState icon={Dumbbell} title="Añade ejercicios a este día" description="Elige de la biblioteca o crea los tuyos. Luego ajusta series, repeticiones, peso y descanso." /></Card>}
          <button onClick={() => setPicker(true)} className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-[14px] font-medium text-muted transition-colors hover:border-success/50 hover:text-success">
            <Plus size={18} />Añadir ejercicios
          </button>
        </div>
      )}
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercises} />
    </>
  )
}

function RoutineExerciseCard({ reId, index, total, onMove }: { reId: string; index: number; total: number; onMove: (d: -1 | 1) => void }) {
  const re = useStore((s) => s.db.routineExercises.find((x) => x.id === reId))
  const ex = useStore((s) => s.db.exercises.find((x) => x.id === re?.exerciseId))
  const allSets = useStore((s) => s.db.exerciseSets)
  const { update, insert, remove } = useStore.getState()
  if (!re) return null
  const sets = allSets.filter((s) => s.routineExerciseId === reId).sort((a, b) => a.order - b.order)
  const addSet = () => {
    const last = sets[sets.length - 1]
    insert('exerciseSets', { routineExerciseId: reId, order: (last?.order ?? -1) + 1, targetReps: last?.targetReps ?? 10, targetWeight: last?.targetWeight ?? 0, kind: 'normal' })
  }
  const setField = (s: ExerciseSet, patch: Partial<ExerciseSet>) => update('exerciseSets', s.id, patch)
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/60 p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-success/12 font-display text-[14px] font-semibold text-success tabular">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold">{ex?.name ?? 'Ejercicio eliminado'}</h3>
          <div className="mt-0.5 flex flex-wrap gap-1">
            {ex && <Badge color="#65C995">{MUSCLE_META[ex.muscleGroup].label}</Badge>}
            {ex?.secondaryMuscles.slice(0, 3).map((m) => <Badge key={m}>{MUSCLE_META[m].label}</Badge>)}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <Button size="icon-sm" variant="ghost" icon={ArrowUp} aria-label="Subir" disabled={index === 0} onClick={() => onMove(-1)} />
          <Button size="icon-sm" variant="ghost" icon={ArrowDown} aria-label="Bajar" disabled={index === total - 1} onClick={() => onMove(1)} />
          <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Quitar ejercicio" onClick={async () => {
            if (await confirm({ title: `¿Quitar ${ex?.name ?? 'el ejercicio'} de este día?`, confirmLabel: 'Quitar' })) remove('routineExercises', reId)
          }} />
        </div>
      </div>
      <div className="p-3 sm:p-4">
        <div className="max-w-2xl">
        <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_32px] items-center gap-2 px-1 pb-1.5 text-[11px] font-medium text-muted">
          <span>Serie</span><span>Reps</span><span>Peso (kg)</span><span>Tipo</span><span />
        </div>
        {sets.map((s, i) => (
          <div key={s.id} className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_32px] items-center gap-2 py-1">
            <span className="grid h-9 place-items-center rounded-lg bg-bg2 text-[13px] font-semibold tabular">{s.kind === 'warmup' ? 'C' : i + 1}</span>
            <Input type="number" inputMode="numeric" min={0} value={s.targetReps} onChange={(e) => setField(s, { targetReps: Math.max(0, Number(e.target.value)) })} className="h-9 text-center tabular" aria-label={`Repeticiones serie ${i + 1}`} />
            <Input type="number" inputMode="decimal" min={0} step={0.5} value={s.targetWeight} onChange={(e) => setField(s, { targetWeight: Math.max(0, Number(e.target.value)) })} className="h-9 text-center tabular" aria-label={`Peso serie ${i + 1}`} />
            <select value={s.kind} onChange={(e) => setField(s, { kind: e.target.value as ExerciseSet['kind'] })} className="h-9 rounded-xl border border-line bg-bg2 px-2 text-[12.5px]">
              <option value="normal">Normal</option><option value="warmup">Calentamiento</option><option value="drop">Drop set</option><option value="failure">Al fallo</option>
            </select>
            <button onClick={() => remove('exerciseSets', s.id)} className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-elevated hover:text-danger" aria-label="Eliminar serie"><X size={15} /></button>
          </div>
        ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button size="sm" variant="subtle" icon={Plus} onClick={addSet}>Añadir serie</Button>
          <label className="flex items-center gap-2 text-[12.5px] text-muted"><Timer size={14} />Descanso
            <Input type="number" min={0} step={15} value={re.restSeconds} onChange={(e) => update('routineExercises', re.id, { restSeconds: Math.max(0, Number(e.target.value)) })} className="h-8 w-20 text-center tabular" />s
          </label>
          <Input key={`notes-${re.id}`} defaultValue={re.notes} placeholder="Notas (tempo, agarre, RIR…)" onBlur={(e) => update('routineExercises', re.id, { notes: e.target.value })} className="h-8 min-w-[180px] flex-1 text-[13px]" />
        </div>
      </div>
    </Card>
  )
}
