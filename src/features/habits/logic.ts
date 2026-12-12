import { addDays, startOfWeek } from 'date-fns'
import type { Habit, HabitLog } from '@/data/types'
import { parseDate, toDateStr } from '@/lib/dates'

/** ¿Toca este hábito en esta fecha? (para frecuencia semanal "x veces" siempre se muestra) */
export function isScheduledOn(h: Habit, date: Date): boolean {
  if (h.frequency.type === 'daily') return true
  if (h.frequency.type === 'weekdays') return h.frequency.days.includes(date.getDay())
  return true
}

export function logsByHabit(logs: HabitLog[]) {
  const m = new Map<string, Map<string, HabitLog>>()
  for (const l of logs) {
    if (!m.has(l.habitId)) m.set(l.habitId, new Map())
    m.get(l.habitId)!.set(l.date, l)
  }
  return m
}

export function weekDoneCount(_h: Habit, logs: Map<string, HabitLog> | undefined, date: Date, weekStartsOn: 0 | 1) {
  if (!logs) return 0
  const s = startOfWeek(date, { weekStartsOn })
  let n = 0
  for (let i = 0; i < 7; i++) if (logs.get(toDateStr(addDays(s, i)))?.status === 'done') n++
  return n
}

/**
 * Racha amable: cuenta días/ocurrencias completadas seguidas. Los días de descanso ("rest")
 * y los días en que el hábito no tocaba NO rompen la racha.
 */
export function currentStreak(h: Habit, logs: Map<string, HabitLog> | undefined, today = new Date()): number {
  if (!logs) return 0
  let streak = 0
  const created = parseDate(h.createdAt.slice(0, 10))
  for (let i = 0; i < 400; i++) {
    const d = addDays(today, -i)
    if (d < addDays(created, -60) && i > 0 && !logs.size) break
    const ds = toDateStr(d)
    const log = logs.get(ds)
    if (log?.status === 'done') {
      streak++
      continue
    }
    if (log?.status === 'rest') continue
    if (h.frequency.type === 'times_per_week') {
      // en frecuencia semanal, los días sin registro no rompen salvo que la semana completa no llegue al objetivo
      if (i < 7) continue
      const weekDone = weekDoneCount(h, logs, d, 1)
      if (weekDone >= h.frequency.count) continue
      break
    }
    if (!isScheduledOn(h, d)) continue
    if (i === 0) continue // hoy aún no se ha hecho: no rompe
    break
  }
  return streak
}

export function completionRate(h: Habit, logs: Map<string, HabitLog> | undefined, days: Date[]): number {
  if (h.frequency.type === 'times_per_week') {
    const weeks = Math.max(1, days.length / 7)
    let done = 0
    for (const d of days) if (logs?.get(toDateStr(d))?.status === 'done') done++
    return Math.min(100, Math.round((done / (h.frequency.count * weeks)) * 100))
  }
  let due = 0
  let done = 0
  for (const d of days) {
    if (!isScheduledOn(h, d)) continue
    const l = logs?.get(toDateStr(d))
    if (l?.status === 'rest') continue
    due++
    if (l?.status === 'done') done++
  }
  return due ? Math.round((done / due) * 100) : 0
}
