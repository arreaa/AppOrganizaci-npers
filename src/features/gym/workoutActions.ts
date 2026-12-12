import { toast } from 'sonner'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { toDTStr } from '@/lib/dates'
import type { WorkoutSetLog } from '@/data/types'
import { lastPerformance } from './stats'

/** Genera los registros de series a partir de la plantilla del día de rutina. */
function buildLogsFromTemplate(sessionId: string, dayId: string | null): Omit<WorkoutSetLog, 'id' | 'createdAt' | 'updatedAt'>[] {
  const { db } = useStore.getState()
  if (!dayId) return []
  const res = db.routineExercises.filter((r) => r.dayId === dayId).sort((a, b) => a.order - b.order)
  // última vez que se hizo cada ejercicio → proponer ese peso si es mayor que el objetivo
  return res.flatMap((re, exIdx) => {
    const last = lastPerformance(db, re.exerciseId)
    return db.exerciseSets
      .filter((s) => s.routineExerciseId === re.id)
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        sessionId, exerciseId: re.exerciseId, routineExerciseId: re.id, exerciseOrder: exIdx, setOrder: s.order,
        targetReps: s.targetReps, targetWeight: s.targetWeight, reps: s.targetReps,
        // propone el peso de la última vez si fue mayor que el objetivo de la plantilla
        weight: Math.max(s.targetWeight, last?.sets.find((x) => x.setOrder === s.order)?.weight ?? 0),
        completed: false, completedAt: null, notes: '',
      }))
  })
}

export function startWorkout(sessionId: string) {
  const s = useStore.getState()
  const current = s.db.workoutSessions.find((w) => w.status === 'in_progress')
  if (current && current.id !== sessionId) {
    toast.error('Ya hay un entrenamiento en curso', { description: 'Finalízalo o descártalo antes de empezar otro.' })
    useUI.getState().navigate('entrenamiento')
    return
  }
  const w = s.db.workoutSessions.find((x) => x.id === sessionId)
  if (!w) return
  if (w.status !== 'in_progress') {
    s.update('workoutSessions', w.id, { status: 'in_progress', startedAt: new Date().toISOString(), endedAt: null, durationSeconds: 0 })
    const already = s.db.workoutSetLogs.some((l) => l.sessionId === w.id)
    if (!already) s.insertMany('workoutSetLogs', buildLogsFromTemplate(w.id, w.dayId))
  }
  useUI.getState().navigate('entrenamiento')
}

/** Empieza ahora un día de una rutina (o un entrenamiento libre si no hay día). */
export function startNow(routineId: string | null, dayId: string | null) {
  const s = useStore.getState()
  if (s.db.workoutSessions.some((w) => w.status === 'in_progress')) {
    toast.error('Ya hay un entrenamiento en curso')
    useUI.getState().navigate('entrenamiento')
    return
  }
  const day = dayId ? s.db.workoutDays.find((d) => d.id === dayId) : undefined
  // si había uno programado hoy para ese día, se reutiliza (evita duplicados en la agenda)
  const today = toDTStr(new Date()).slice(0, 10)
  const scheduled = s.db.workoutSessions.find((w) => w.status === 'scheduled' && w.dayId === dayId && w.scheduledStart?.startsWith(today))
  if (scheduled) return startWorkout(scheduled.id)
  const row = s.insert('workoutSessions', {
    routineId, dayId, title: day?.name ?? 'Entrenamiento libre', scheduledStart: toDTStr(new Date()), plannedMinutes: 60,
    startedAt: null, endedAt: null, durationSeconds: 0, status: 'scheduled', notes: '',
  })
  startWorkout(row.id)
}
