import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronRight, Dumbbell, Flag, History, Minus, MoreHorizontal, NotebookPen, Plus, SkipForward, Timer, Trash2, Trophy, X } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, EmptyState, Textarea } from '@/components/ui/primitives'
import { Modal, confirm, openMenu } from '@/components/ui/overlay'
import { localAdapter } from '@/data/persistence'
import { MUSCLE_META } from '@/data/meta'
import type { WorkoutSetLog } from '@/data/types'
import { cn, formatDuration, formatNumber, sum } from '@/lib/utils'
import { ExercisePicker } from './GymEditors'
import { lastPerformance, sessionPRs } from './stats'

interface WUI { exIdx: number; restEndsAt: number | null; restTotal: number; set: (p: Partial<WUI>) => void }
const useWUI = create<WUI>()(persist((set) => ({ exIdx: 0, restEndsAt: null, restTotal: 0, set: (p) => set(p) }), { name: 'lifeos:workout-ui', storage: createJSONStorage(() => localAdapter), partialize: (s) => ({ exIdx: s.exIdx, restEndsAt: s.restEndsAt, restTotal: s.restTotal }) }))

function useNow(active = true) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [active])
  return now
}

function ping() {
  try {
    navigator.vibrate?.([200, 100, 200])
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 660
    g.gain.setValueAtTime(0.2, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.5)
  } catch { /* noop */ }
}

export function WorkoutMode() {
  const session = useStore((s) => s.db.workoutSessions.find((w) => w.status === 'in_progress'))
  const allLogs = useStore((s) => s.db.workoutSetLogs)
  const exercises = useStore((s) => s.db.exercises)
  const routineExercises = useStore((s) => s.db.routineExercises)
  const routineName = useStore((s) => s.db.routines.find((r) => r.id === session?.routineId)?.name)
  const { navigate } = useUI()
  const wui = useWUI()
  const now = useNow()
  const [picker, setPicker] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const { update, insert, remove } = useStore.getState()

  const logs = useMemo(() => (session ? allLogs.filter((l) => l.sessionId === session.id) : []), [allLogs, session])
  const groups = useMemo(() => {
    const m = new Map<number, WorkoutSetLog[]>()
    for (const l of [...logs].sort((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder)) {
      if (!m.has(l.exerciseOrder)) m.set(l.exerciseOrder, [])
      m.get(l.exerciseOrder)!.push(l)
    }
    return [...m.entries()].map(([order, sets]) => ({ order, exerciseId: sets[0].exerciseId, routineExerciseId: sets[0].routineExerciseId, sets }))
  }, [logs])

  // descanso terminado
  useEffect(() => {
    if (wui.restEndsAt && now >= wui.restEndsAt) {
      wui.set({ restEndsAt: null })
      ping()
      toast('¡Descanso terminado!', { description: 'A por la siguiente serie.' })
    }
  }, [now, wui])

  if (!session) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <EmptyState icon={Dumbbell} title="No hay ningún entrenamiento en curso" description="Empieza uno desde Gym Manager o desde tu agenda." action={<Button variant="primary" onClick={() => navigate('gym')}>Ir a Gym Manager</Button>} />
      </div>
    )
  }

  const exIdx = Math.min(wui.exIdx, Math.max(0, groups.length - 1))
  const cur = groups[exIdx]
  const ex = cur ? exercises.find((e) => e.id === cur.exerciseId) : undefined
  const re = cur?.routineExerciseId ? routineExercises.find((r) => r.id === cur.routineExerciseId) : undefined
  const restSec = re?.restSeconds ?? 90
  const elapsed = Math.floor((now - new Date(session.startedAt!).getTime()) / 1000)
  const doneSets = logs.filter((l) => l.completed).length
  const curSetIdx = cur ? cur.sets.findIndex((s) => !s.completed) : -1
  const restLeft = wui.restEndsAt ? Math.max(0, Math.ceil((wui.restEndsAt - now) / 1000)) : 0
  const prev = ex ? lastPerformance(useStore.getState().db, ex.id, session.id) : null

  const completeSet = (l: WorkoutSetLog) => {
    const done = !l.completed
    update('workoutSetLogs', l.id, { completed: done, completedAt: done ? new Date().toISOString() : null })
    if (done) {
      const isLastOfEx = cur.sets.filter((s) => !s.completed && s.id !== l.id).length === 0
      if (restSec > 0) wui.set({ restEndsAt: Date.now() + restSec * 1000, restTotal: restSec })
      if (isLastOfEx && exIdx < groups.length - 1) toast.success(`${ex?.name} completado`, { description: 'Pasa al siguiente ejercicio cuando quieras.' })
    }
  }
  const nextExercise = () => wui.set({ exIdx: Math.min(groups.length - 1, exIdx + 1) })
  const nextSet = () => {
    if (!cur) return
    if (curSetIdx >= 0) completeSet(cur.sets[curSetIdx])
    else nextExercise()
  }
  const addSet = () => {
    if (!cur) return
    const last = cur.sets[cur.sets.length - 1]
    insert('workoutSetLogs', { ...strip(last), setOrder: last.setOrder + 1, completed: false, completedAt: null, targetReps: null, targetWeight: null })
  }
  const addExercises = (ids: string[]) => {
    const base = groups.length ? Math.max(...groups.map((g) => g.order)) + 1 : 0
    ids.forEach((id, k) => {
      const last = lastPerformance(useStore.getState().db, id, session.id)
      const n = last?.sets.length ? Math.min(4, last.sets.length) : 3
      useStore.getState().insertMany('workoutSetLogs', Array.from({ length: n }, (_, i) => ({
        sessionId: session.id, exerciseId: id, routineExerciseId: null, exerciseOrder: base + k, setOrder: i,
        targetReps: null, targetWeight: null, reps: last?.sets[i]?.reps ?? 10, weight: last?.sets[i]?.weight ?? 0, completed: false, completedAt: null, notes: '',
      })))
    })
    wui.set({ exIdx: groups.length })
    toast.success('Ejercicio añadido al entrenamiento')
  }
  const discard = async () => {
    const ok = await confirm({ title: '¿Descartar entrenamiento?', description: 'Se borrarán las series registradas en esta sesión. Si estaba programado, volverá a quedar pendiente en la agenda.', confirmLabel: 'Descartar' })
    if (!ok) return
    const s = useStore.getState()
    s.db.workoutSetLogs.filter((l) => l.sessionId === session.id).forEach((l) => s.remove('workoutSetLogs', l.id))
    s.update('workoutSessions', session.id, { status: 'scheduled', startedAt: null })
    wui.set({ exIdx: 0, restEndsAt: null })
    navigate('gym')
    toast('Entrenamiento descartado')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      {/* Cabecera */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-3 sm:px-5">
          <button onClick={() => navigate('gym')} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-elevated" aria-label="Minimizar (el entrenamiento sigue)" title="Minimizar">
            <ChevronDown size={22} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[12px] text-muted">{routineName ?? 'Entrenamiento libre'}</div>
            <div className="truncate text-[15px] font-semibold">{session.title}</div>
          </div>
          <div className="hidden text-right sm:block">
            <div className="font-display text-[20px] font-semibold tabular text-success">{formatDuration(elapsed)}</div>
          </div>
          <button onClick={(e) => openMenu(e, [
            { label: 'Notas del entrenamiento', icon: NotebookPen, onSelect: () => setNotesOpen(true) },
            { label: 'Añadir ejercicio', icon: Plus, onSelect: () => setPicker(true) },
            'separator',
            { label: 'Descartar entrenamiento', icon: Trash2, danger: true, onSelect: discard },
          ])} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-elevated" aria-label="Más opciones"><MoreHorizontal size={20} /></button>
          <Button variant="primary" icon={Flag} onClick={() => setFinishing(true)} className="!bg-success text-bg !shadow-none">Finalizar</Button>
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pb-2 sm:hidden">
          <span className="font-display text-[18px] font-semibold tabular text-success">{formatDuration(elapsed)}</span>
          <span className="text-[12px] text-muted">{doneSets}/{logs.length} series</span>
        </div>
        <div className="h-1 bg-line/50"><motion.div className="h-full bg-success" animate={{ width: `${logs.length ? (doneSets / logs.length) * 100 : 0}%` }} /></div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-44 pt-4 sm:px-5">
        {/* Navegador de ejercicios */}
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-3 sm:mx-0 sm:px-0">
          {groups.map((g, i) => {
            const e = exercises.find((x) => x.id === g.exerciseId)
            const d = g.sets.filter((s) => s.completed).length
            const all = d === g.sets.length
            return (
              <button key={g.order} onClick={() => wui.set({ exIdx: i })} className={cn('flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12.5px] transition-colors', i === exIdx ? 'border-success/60 bg-success/12 text-fg' : 'border-line/70 bg-card text-muted')}>
                <span className={cn('grid h-5 w-5 place-items-center rounded-full text-[10.5px] font-bold', all ? 'bg-success text-bg' : 'bg-line text-fg')}>{all ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
                <span className="max-w-[140px] truncate font-medium">{e?.name}</span>
                <span className="tabular text-faint">{d}/{g.sets.length}</span>
              </button>
            )
          })}
          <button onClick={() => setPicker(true)} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2 text-[12.5px] text-muted"><Plus size={14} />Ejercicio</button>
        </div>

        {!cur ? (
          <div className="card mt-2"><EmptyState icon={Dumbbell} title="Entrenamiento libre" description="Añade los ejercicios que vayas a hacer." action={<Button variant="primary" icon={Plus} onClick={() => setPicker(true)}>Añadir ejercicio</Button>} /></div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.section key={cur.order} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }} className="card overflow-hidden">
              <div className="relative p-5">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-success/15 blur-3xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-success">Ejercicio {exIdx + 1} de {groups.length}</div>
                    <h2 className="mt-1 text-[24px] font-semibold leading-tight">{ex?.name ?? 'Ejercicio'}</h2>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {ex && <Badge color="#65C995">{MUSCLE_META[ex.muscleGroup].label}</Badge>}
                      <Badge><Timer size={11} />{restSec}s descanso</Badge>
                    </div>
                  </div>
                </div>
                {prev && (
                  <p className="relative mt-3 flex items-center gap-1.5 text-[12.5px] text-muted"><History size={13} />La última vez: {prev.sets.map((s) => `${s.reps}×${formatNumber(s.weight, 1)}`).join(' · ')} kg</p>
                )}
                {re?.notes && <p className="relative mt-1.5 text-[12.5px] text-accent">{re.notes}</p>}
              </div>
              <div className="flex flex-col gap-2 px-3 pb-4 sm:px-5">
                {cur.sets.map((l, i) => (
                  <SetRow key={l.id} l={l} n={i + 1} current={i === curSetIdx} onToggle={() => completeSet(l)} onChange={(p) => update('workoutSetLogs', l.id, p)} onRemove={() => remove('workoutSetLogs', l.id)} />
                ))}
                <Button variant="ghost" icon={Plus} onClick={addSet} className="self-start">Añadir serie</Button>
              </div>
            </motion.section>
          </AnimatePresence>
        )}
      </main>

      {/* Barra inferior de acciones / descanso */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg2/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <AnimatePresence>
          {wui.restEndsAt && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3">
                <div className="relative grid h-14 w-14 shrink-0 place-items-center">
                  <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90"><circle cx="28" cy="28" r="25" fill="none" stroke="rgb(var(--line))" strokeWidth="4" /><circle cx="28" cy="28" r="25" fill="none" stroke="#69A8FF" strokeWidth="4" strokeLinecap="round" strokeDasharray={157} strokeDashoffset={157 - (restLeft / Math.max(1, wui.restTotal)) * 157} /></svg>
                  <Timer size={18} className="text-info" />
                </div>
                <div className="flex-1">
                  <div className="text-[12px] text-muted">Descanso</div>
                  <div className="font-display text-[28px] font-semibold leading-none tabular">{formatDuration(restLeft)}</div>
                </div>
                <Button size="icon" variant="secondary" aria-label="Restar 15 segundos" onClick={() => wui.set({ restEndsAt: Math.max(Date.now(), (wui.restEndsAt ?? 0) - 15000) })}><span className="text-[12px] font-semibold">−15</span></Button>
                <Button size="icon" variant="secondary" aria-label="Sumar 15 segundos" onClick={() => wui.set({ restEndsAt: (wui.restEndsAt ?? Date.now()) + 15000, restTotal: wui.restTotal + 15 })}><span className="text-[12px] font-semibold">+15</span></Button>
                <Button variant="subtle" onClick={() => wui.set({ restEndsAt: null })}>Saltar</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mx-auto flex max-w-3xl gap-2 px-4 pt-3">
          <Button size="lg" variant="secondary" icon={SkipForward} className="flex-1" disabled={!cur || exIdx >= groups.length - 1} onClick={nextExercise}>
            <span className="hidden sm:inline">Siguiente ejercicio</span><span className="sm:hidden">Siguiente ej.</span>
          </Button>
          <Button size="lg" variant="primary" icon={curSetIdx >= 0 ? Check : ChevronRight} className="flex-[1.4] !bg-success text-bg !shadow-none" disabled={!cur} onClick={nextSet}>
            {curSetIdx >= 0 ? `Completar serie ${curSetIdx + 1}` : 'Siguiente'}
          </Button>
        </div>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercises} />
      <Modal open={notesOpen} onClose={() => setNotesOpen(false)} title="Notas del entrenamiento" icon={NotebookPen} size="sm" footer={<Button variant="primary" onClick={() => setNotesOpen(false)}>Listo</Button>}>
        <Textarea autoFocus rows={5} defaultValue={session.notes} placeholder="Sensaciones, energía, ajustes para la próxima vez…" onChange={(e) => update('workoutSessions', session.id, { notes: e.target.value })} />
      </Modal>
      {finishing && <FinishModal sessionId={session.id} elapsed={elapsed} onClose={() => setFinishing(false)} />}
    </div>
  )
}

function SetRow({ l, n, current, onToggle, onChange, onRemove }: { l: WorkoutSetLog; n: number; current: boolean; onToggle: () => void; onChange: (p: Partial<WorkoutSetLog>) => void; onRemove: () => void }) {
  return (
    <div className={cn('flex items-center gap-2 rounded-2xl border p-2 transition-colors sm:gap-3 sm:p-2.5', l.completed ? 'border-success/30 bg-success/[0.08]' : current ? 'border-accent/40 bg-accent/[0.06]' : 'border-line/60 bg-bg2/50')}>
      <div className="w-9 shrink-0 text-center">
        <div className="text-[15px] font-bold tabular">{n}</div>
        {l.targetReps != null && <div className="text-[10px] leading-tight text-faint tabular">{l.targetReps}×{formatNumber(l.targetWeight ?? 0, 1)}</div>}
      </div>
      <Stepper label="reps" value={l.reps} step={1} onChange={(v) => onChange({ reps: v })} />
      <Stepper label="kg" value={l.weight} step={2.5} decimals onChange={(v) => onChange({ weight: v })} />
      <button onClick={onToggle} className={cn('ml-auto grid h-12 w-12 shrink-0 place-items-center rounded-xl transition-all active:scale-90', l.completed ? 'bg-success text-bg' : 'border-2 border-line text-faint hover:border-success hover:text-success')} aria-label={l.completed ? `Desmarcar serie ${n}` : `Completar serie ${n}`}>
        <Check size={22} strokeWidth={3} />
      </button>
      <button onClick={onRemove} className="hidden h-8 w-6 place-items-center text-faint hover:text-danger sm:grid" aria-label="Eliminar serie"><X size={14} /></button>
    </div>
  )
}

function Stepper({ value, onChange, step, label, decimals }: { value: number; onChange: (v: number) => void; step: number; label: string; decimals?: boolean }) {
  const [txt, setTxt] = useState<string | null>(null)
  return (
    <div className="flex items-center rounded-xl border border-line bg-card">
      <button onClick={() => onChange(Math.max(0, +(value - step).toFixed(2)))} className="grid h-11 w-9 place-items-center text-muted active:bg-elevated sm:w-10" aria-label={`Menos ${label}`}><Minus size={15} /></button>
      <div className="flex w-12 flex-col items-center sm:w-14">
        <input inputMode={decimals ? 'decimal' : 'numeric'} value={txt ?? String(value).replace('.', ',')}
          onFocus={(e) => { setTxt(String(value).replace('.', ',')); e.target.select() }}
          onChange={(e) => setTxt(e.target.value)}
          onBlur={() => { const v = Number((txt ?? '').replace(',', '.')); if (!isNaN(v)) onChange(Math.max(0, v)); setTxt(null) }}
          className="w-full bg-transparent text-center text-[17px] font-semibold tabular focus:outline-none" aria-label={label} />
        <span className="-mt-0.5 text-[10px] text-faint">{label}</span>
      </div>
      <button onClick={() => onChange(+(value + step).toFixed(2))} className="grid h-11 w-9 place-items-center text-muted active:bg-elevated sm:w-10" aria-label={`Más ${label}`}><Plus size={15} /></button>
    </div>
  )
}

function FinishModal({ sessionId, elapsed, onClose }: { sessionId: string; elapsed: number; onClose: () => void }) {
  const db = useStore((s) => s.db)
  const { navigate } = useUI()
  const logs = db.workoutSetLogs.filter((l) => l.sessionId === sessionId)
  const done = logs.filter((l) => l.completed)
  const vol = sum(done.map((l) => l.reps * l.weight))
  const prs = sessionPRs({ ...db, workoutSessions: db.workoutSessions.map((w) => (w.id === sessionId ? { ...w, status: 'completed' as const } : w)) }, sessionId)
  const finish = () => {
    const s = useStore.getState()
    s.update('workoutSessions', sessionId, { status: 'completed', endedAt: new Date().toISOString(), durationSeconds: elapsed })
    useWUI.getState().set({ exIdx: 0, restEndsAt: null })
    // marca el hábito "Entrenar" si existe uno con ese nombre (conexión opcional entre módulos)
    const habit = s.db.habits.find((h) => !h.archived && /entren/i.test(h.name))
    const today = new Date().toISOString().slice(0, 10)
    if (habit && !s.db.habitLogs.some((l) => l.habitId === habit.id && l.date === today)) s.insert('habitLogs', { habitId: habit.id, date: today, status: 'done' })
    toast.success('Entrenamiento guardado', { description: `${done.length} series · ${formatDuration(elapsed)}` })
    navigate('gym', `sesion-${sessionId}`)
  }
  return (
    <Modal open onClose={onClose} title="Finalizar entrenamiento" icon={Flag} size="sm"
      footer={<><Button onClick={onClose}>Seguir entrenando</Button><Button variant="primary" className="!bg-success text-bg !shadow-none" onClick={finish} disabled={!done.length}>Guardar sesión</Button></>}>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[formatDuration(elapsed), 'Duración'], [`${done.length}/${logs.length}`, 'Series'], [`${formatNumber(vol)}`, 'kg de volumen']].map(([v, l]) => (
          <div key={l} className="rounded-xl border border-line/60 bg-bg2/60 py-3"><div className="font-display text-[19px] font-semibold tabular">{v}</div><div className="text-[11px] text-muted">{l}</div></div>
        ))}
      </div>
      {prs.length > 0 && (
        <div className="mt-4 rounded-xl border border-warning/30 bg-warning/[0.08] p-3">
          <div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-warning"><Trophy size={15} />¡Nuevas marcas personales!</div>
          <ul className="text-[12.5px] text-fg/85">{prs.map((p) => <li key={p.exerciseId}>· {db.exercises.find((e) => e.id === p.exerciseId)?.name}: {p.kind === 'peso' ? `${formatNumber(p.value, 1)} kg` : `1RM est. ${formatNumber(p.value, 1)} kg`}</li>)}</ul>
        </div>
      )}
      {!done.length && <p className="mt-3 text-[12.5px] text-warning">Marca al menos una serie como completada para guardar la sesión, o descártala desde el menú.</p>}
      {done.length > 0 && done.length < logs.length && <p className="mt-3 text-[12.5px] text-muted">Las series no completadas se guardarán como no realizadas.</p>}
    </Modal>
  )
}

function strip(l: WorkoutSetLog) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, createdAt, updatedAt, demo, ...rest } = l
  void id; void createdAt; void updatedAt; void demo
  return rest
}
