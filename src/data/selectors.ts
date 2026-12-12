/**
 * Cálculos derivados. Todas las estadísticas salen de aquí y sólo usan
 * actividad realmente registrada en la base de datos (nada inventado).
 */
import { addDays, endOfDay, startOfDay } from 'date-fns'
import type { DB, EventCategory, WorkoutSession } from './types'
import { buildCalendarItems, itemMinutes } from './calendar'
import { parseDate } from '@/lib/dates'
import { sum } from '@/lib/utils'

export const inRange = (d: Date, from: Date, to: Date) => d >= from && d < to

/** Minutos de estudio reales: sesiones completadas (o en curso con tiempo registrado). */
export function studyMinutes(db: DB, from: Date, to: Date, subjectId?: string) {
  return sum(
    db.studySessions
      .filter((s) => (s.status === 'completed' || s.actualMinutes > 0) && inRange(parseDate(s.start), from, to))
      .filter((s) => !subjectId || s.subjectId === subjectId)
      .map((s) => s.actualMinutes || (s.status === 'completed' ? s.durationMinutes : 0)),
  )
}

export function studyByDay(db: DB, days: Date[]) {
  return days.map((d) => ({ date: d, minutes: studyMinutes(db, startOfDay(d), addDays(startOfDay(d), 1)) }))
}

export function studyBySubject(db: DB, from: Date, to: Date) {
  const m = new Map<string, number>()
  for (const s of db.studySessions) {
    if (!(s.status === 'completed' || s.actualMinutes > 0) || !inRange(parseDate(s.start), from, to)) continue
    const k = s.subjectId ?? 'none'
    m.set(k, (m.get(k) ?? 0) + (s.actualMinutes || s.durationMinutes))
  }
  return [...m.entries()].map(([subjectId, minutes]) => {
    const sub = db.subjects.find((x) => x.id === subjectId)
    return { subjectId, name: sub?.name ?? 'General', color: sub?.color ?? '#9298A4', minutes }
  }).sort((a, b) => b.minutes - a.minutes)
}

export function completedWorkouts(db: DB, from: Date, to: Date): WorkoutSession[] {
  return db.workoutSessions.filter((w) => w.status === 'completed' && w.startedAt && inRange(new Date(w.startedAt), from, to))
}

export function tasksCompleted(db: DB, from: Date, to: Date) {
  return db.tasks.filter((t) => t.status === 'done' && t.completedAt && inRange(new Date(t.completedAt), from, to))
}

export function habitLogsInRange(db: DB, from: Date, to: Date) {
  return db.habitLogs.filter((l) => l.status === 'done' && inRange(parseDate(l.date), from, to))
}

/** Volumen (kg × reps) de una sesión. */
export function sessionVolume(db: DB, sessionId: string) {
  return sum(db.workoutSetLogs.filter((l) => l.sessionId === sessionId && l.completed).map((l) => l.reps * l.weight))
}

/**
 * Distribución del tiempo agendado por grupos. Usa la agenda (eventos, sesiones,
 * entrenamientos, exámenes) excepto lo cancelado.
 */
export const TIME_GROUPS: { key: string; label: string; color: string; cats: EventCategory[] }[] = [
  { key: 'study', label: 'Estudios', color: '#69A8FF', cats: ['study'] },
  { key: 'gym', label: 'Gimnasio', color: '#65C995', cats: ['gym'] },
  { key: 'personal', label: 'Vida personal', color: '#D98BD0', cats: ['personal'] },
  { key: 'work', label: 'Trabajo', color: '#E8A45B', cats: ['work'] },
  { key: 'free', label: 'Tiempo libre', color: '#3FC2BC', cats: ['rest', 'other'] },
]

export function timeDistribution(db: DB, from: Date, to: Date) {
  const items = buildCalendarItems(db, from, to, { includeTasks: false }).filter((i) => i.status !== 'cancelled' && !i.allDay)
  return TIME_GROUPS.map((g) => ({
    ...g,
    minutes: sum(items.filter((i) => g.cats.includes(i.category)).map((i) => {
      // recorta a rango
      const s = i.start < from ? from : i.start
      const e = i.end > to ? to : i.end
      return Math.max(0, (e.getTime() - s.getTime()) / 60000) || itemMinutes(i) * 0
    })),
  }))
}

export function dayBounds(d: Date) {
  return { from: startOfDay(d), to: addDays(startOfDay(d), 1), end: endOfDay(d) }
}

export function goalProgress(db: DB, goalId: string): number {
  const g = db.goals.find((x) => x.id === goalId)
  if (!g) return 0
  if (g.status === 'completed') return 100
  if (g.progressMode === 'manual') return g.manualProgress
  const ts = db.tasks.filter((t) => t.goalId === goalId)
  if (!ts.length) return 0
  return Math.round((ts.filter((t) => t.status === 'done').length / ts.length) * 100)
}
