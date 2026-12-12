import type { DB, WorkoutSetLog } from '@/data/types'

/** 1RM estimado (fórmula de Epley). */
export const e1rm = (w: number, r: number) => (r <= 1 ? w : w * (1 + r / 30))

export interface PR { exerciseId: string; name: string; maxWeight: number; maxWeightReps: number; maxWeightDate: string; best1rm: number; maxReps: number; maxVolumeSet: number }

export function completedLogs(db: DB): (WorkoutSetLog & { date: string })[] {
  const done = new Map(db.workoutSessions.filter((w) => w.status === 'completed' && w.startedAt).map((w) => [w.id, w.startedAt!]))
  return db.workoutSetLogs.filter((l) => l.completed && done.has(l.sessionId)).map((l) => ({ ...l, date: done.get(l.sessionId)! }))
}

export function personalRecords(db: DB): PR[] {
  const names = new Map(db.exercises.map((e) => [e.id, e.name]))
  const m = new Map<string, PR>()
  for (const l of completedLogs(db)) {
    const cur = m.get(l.exerciseId) ?? { exerciseId: l.exerciseId, name: names.get(l.exerciseId) ?? 'Ejercicio', maxWeight: 0, maxWeightReps: 0, maxWeightDate: l.date, best1rm: 0, maxReps: 0, maxVolumeSet: 0 }
    if (l.weight > cur.maxWeight || (l.weight === cur.maxWeight && l.reps > cur.maxWeightReps)) {
      cur.maxWeight = l.weight
      cur.maxWeightReps = l.reps
      cur.maxWeightDate = l.date
    }
    cur.best1rm = Math.max(cur.best1rm, e1rm(l.weight, l.reps))
    cur.maxReps = Math.max(cur.maxReps, l.reps)
    cur.maxVolumeSet = Math.max(cur.maxVolumeSet, l.weight * l.reps)
    m.set(l.exerciseId, cur)
  }
  return [...m.values()].sort((a, b) => b.best1rm - a.best1rm)
}

/** Detecta los récords batidos en una sesión comparando con todo lo anterior. */
export function sessionPRs(db: DB, sessionId: string) {
  const session = db.workoutSessions.find((w) => w.id === sessionId)
  if (!session?.startedAt) return []
  const prev = completedLogs(db).filter((l) => l.sessionId !== sessionId && l.date < session.startedAt!)
  const best = new Map<string, { w: number; r1m: number }>()
  for (const l of prev) {
    const b = best.get(l.exerciseId) ?? { w: 0, r1m: 0 }
    best.set(l.exerciseId, { w: Math.max(b.w, l.weight), r1m: Math.max(b.r1m, e1rm(l.weight, l.reps)) })
  }
  const out: { exerciseId: string; kind: 'peso' | '1RM'; value: number }[] = []
  const seen = new Set<string>()
  for (const l of db.workoutSetLogs.filter((x) => x.sessionId === sessionId && x.completed && x.weight > 0)) {
    const b = best.get(l.exerciseId)
    if (!b || seen.has(l.exerciseId)) continue
    if (l.weight > b.w) {
      out.push({ exerciseId: l.exerciseId, kind: 'peso', value: l.weight })
      seen.add(l.exerciseId)
    } else if (e1rm(l.weight, l.reps) > b.r1m + 0.01) {
      out.push({ exerciseId: l.exerciseId, kind: '1RM', value: Math.round(e1rm(l.weight, l.reps) * 10) / 10 })
      seen.add(l.exerciseId)
    }
  }
  return out
}

export function lastPerformance(db: DB, exerciseId: string, beforeSessionId?: string) {
  const logs = completedLogs(db).filter((l) => l.exerciseId === exerciseId && l.sessionId !== beforeSessionId)
  if (!logs.length) return null
  const lastDate = logs.reduce((a, b) => (a > b.date ? a : b.date), '')
  const sid = logs.find((l) => l.date === lastDate)!.sessionId
  return { date: lastDate, sets: logs.filter((l) => l.sessionId === sid).sort((a, b) => a.setOrder - b.setOrder) }
}
