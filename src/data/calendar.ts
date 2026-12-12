/**
 * Smart Calendar — capa de agregación
 * ---------------------------------------------------------------
 * La agenda NO copia datos: genera "items" a partir de cada fuente
 * (eventos, sesiones de estudio, exámenes, entrenamientos y tareas con fecha).
 * Editar un item en la agenda actualiza su entidad de origen.
 */
import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, differenceInMinutes, startOfDay, startOfWeek } from 'date-fns'
import type { CalendarEvent, DB, EventCategory, ID } from './types'
import { CATEGORY_META } from './meta'
import { parseDate, toDateStr, toDTStr } from '@/lib/dates'

export type ItemSource = 'event' | 'study' | 'exam' | 'workout' | 'task'
export type ItemStatus = 'pending' | 'in_progress' | 'done' | 'cancelled'

export interface CalendarItem {
  key: string
  source: ItemSource
  sourceId: ID
  title: string
  subtitle?: string
  start: Date
  end: Date
  allDay: boolean
  category: EventCategory
  color: string
  status: ItemStatus
  location?: string
  /** Para ocurrencias de eventos recurrentes: fecha de la ocurrencia. */
  occurrence?: string
  recurring?: boolean
  reminderMinutes?: number | null
}

export const SOURCE_LABEL: Record<ItemSource, string> = {
  event: 'Evento',
  study: 'Sesión de estudio',
  exam: 'Examen',
  workout: 'Entrenamiento',
  task: 'Tarea',
}

/** Genera las fechas de inicio de un evento (recurrente o no) dentro de [from, to). */
export function expandEvent(ev: CalendarEvent, from: Date, to: Date): Date[] {
  const start = parseDate(ev.start)
  const rec = ev.recurrence
  if (!rec) return start < to && parseDate(ev.end) > from ? [start] : []

  const out: Date[] = []
  const until = rec.until ? addDays(parseDate(rec.until), 1) : null
  const limit = until && until < to ? until : to
  const max = rec.count ?? Infinity
  let produced = 0
  const interval = Math.max(1, rec.interval || 1)
  const durMin = differenceInMinutes(parseDate(ev.end), start)
  const ex = new Set(ev.exdates)
  const push = (d: Date) => {
    produced++
    if (produced > max) return false
    const endD = new Date(d.getTime() + durMin * 60000)
    if (endD > from && d < limit && !ex.has(toDateStr(d))) out.push(d)
    return true
  }
  const withTime = (day: Date) => {
    const d = new Date(day)
    d.setHours(start.getHours(), start.getMinutes(), 0, 0)
    return d
  }

  let guard = 0
  if (rec.freq === 'weekly' && rec.byWeekday && rec.byWeekday.length) {
    const days = [...rec.byWeekday].sort((a, b) => a - b)
    let weekStart = startOfWeek(start, { weekStartsOn: 0 })
    while (weekStart < limit && guard++ < 2000) {
      for (const wd of days) {
        const d = withTime(addDays(weekStart, wd))
        if (d < start) continue
        if (d >= limit) break
        if (!push(d)) return out
      }
      weekStart = addWeeks(weekStart, interval)
    }
    return out
  }

  let cur = start
  const step = (d: Date) =>
    rec.freq === 'daily' ? addDays(d, interval)
      : rec.freq === 'weekly' ? addWeeks(d, interval)
        : rec.freq === 'monthly' ? addMonths(d, interval)
          : addYears(d, interval)
  // salto rápido para series largas diarias
  if (rec.freq === 'daily' && !rec.count && from > start) {
    const skip = Math.floor(differenceInCalendarDays(from, start) / interval) - 1
    if (skip > 0) cur = addDays(start, skip * interval)
  }
  while (cur < limit && guard++ < 5000) {
    if (!push(cur)) break
    cur = step(cur)
  }
  return out
}

export interface ItemFilters {
  categories?: EventCategory[]
  sources?: ItemSource[]
  includeTasks?: boolean
}

export function buildCalendarItems(db: DB, from: Date, to: Date, filters: ItemFilters = {}): CalendarItem[] {
  const items: CalendarItem[] = []
  const subjects = new Map(db.subjects.map((s) => [s.id, s]))
  const inRange = (s: Date, e: Date) => s < to && e > from

  for (const ev of db.events) {
    const dur = differenceInMinutes(parseDate(ev.end), parseDate(ev.start))
    for (const s of expandEvent(ev, from, to)) {
      const e = new Date(s.getTime() + dur * 60000)
      items.push({
        key: `event:${ev.id}:${toDateStr(s)}`,
        source: 'event',
        sourceId: ev.id,
        title: ev.title,
        subtitle: ev.location || undefined,
        start: s,
        end: e,
        allDay: ev.allDay,
        category: ev.category,
        color: ev.color || CATEGORY_META[ev.category].color,
        status: ev.status === 'done' ? 'done' : ev.status === 'cancelled' ? 'cancelled' : 'pending',
        location: ev.location,
        occurrence: toDateStr(s),
        recurring: !!ev.recurrence,
        reminderMinutes: ev.reminderMinutes,
      })
    }
  }

  for (const ss of db.studySessions) {
    const s = parseDate(ss.start)
    const e = new Date(s.getTime() + ss.durationMinutes * 60000)
    if (!inRange(s, e)) continue
    const sub = ss.subjectId ? subjects.get(ss.subjectId) : undefined
    items.push({
      key: `study:${ss.id}`,
      source: 'study',
      sourceId: ss.id,
      title: sub ? `Estudio · ${sub.name}` : 'Sesión de estudio',
      subtitle: ss.objective || undefined,
      start: s,
      end: e,
      allDay: false,
      category: 'study',
      color: sub?.color || CATEGORY_META.study.color,
      status: ss.status === 'completed' ? 'done' : ss.status === 'cancelled' ? 'cancelled' : ss.status === 'in_progress' ? 'in_progress' : 'pending',
      reminderMinutes: 10,
    })
  }

  for (const ex of db.exams) {
    const s = parseDate(ex.date)
    const e = new Date(s.getTime() + (ex.durationMinutes || 60) * 60000)
    if (!inRange(s, e)) continue
    const sub = subjects.get(ex.subjectId)
    items.push({
      key: `exam:${ex.id}`,
      source: 'exam',
      sourceId: ex.id,
      title: `Examen · ${ex.title}`,
      subtitle: sub?.name,
      start: s,
      end: e,
      allDay: false,
      category: 'study',
      color: sub?.color || CATEGORY_META.study.color,
      status: s < new Date() ? 'done' : 'pending',
      location: ex.location,
      reminderMinutes: 60,
    })
  }

  for (const ws of db.workoutSessions) {
    const sStr = ws.scheduledStart ?? (ws.startedAt ? toDTStr(new Date(ws.startedAt)) : null)
    if (!sStr) continue
    const s = ws.startedAt && ws.status !== 'scheduled' ? new Date(ws.startedAt) : parseDate(sStr)
    const durMin = ws.status === 'completed' && ws.durationSeconds ? Math.round(ws.durationSeconds / 60) : ws.plannedMinutes || 60
    const e = new Date(s.getTime() + durMin * 60000)
    if (!inRange(s, e)) continue
    const routine = ws.routineId ? db.routines.find((r) => r.id === ws.routineId) : undefined
    items.push({
      key: `workout:${ws.id}`,
      source: 'workout',
      sourceId: ws.id,
      title: ws.title || 'Entrenamiento',
      subtitle: routine?.name,
      start: s,
      end: e,
      allDay: false,
      category: 'gym',
      color: CATEGORY_META.gym.color,
      status: ws.status === 'completed' ? 'done' : ws.status === 'cancelled' ? 'cancelled' : ws.status === 'in_progress' ? 'in_progress' : 'pending',
      reminderMinutes: 30,
    })
  }

  if (filters.includeTasks !== false) {
    for (const t of db.tasks) {
      if (!t.dueDate) continue
      const s = t.dueTime ? parseDate(`${t.dueDate}T${t.dueTime}`) : startOfDay(parseDate(t.dueDate))
      const e = t.dueTime ? new Date(s.getTime() + Math.max(15, t.estimatedMinutes || 30) * 60000) : addDays(s, 1)
      if (!inRange(s, e)) continue
      const sub = t.subjectId ? subjects.get(t.subjectId) : undefined
      items.push({
        key: `task:${t.id}`,
        source: 'task',
        sourceId: t.id,
        title: t.title,
        subtitle: sub?.name,
        start: s,
        end: e,
        allDay: !t.dueTime,
        category: t.subjectId ? 'study' : 'personal',
        color: sub?.color || CATEGORY_META[t.subjectId ? 'study' : 'personal'].color,
        status: t.status === 'done' ? 'done' : t.status === 'in_progress' ? 'in_progress' : 'pending',
      })
    }
  }

  return items
    .filter((i) => !filters.categories || filters.categories.includes(i.category))
    .filter((i) => !filters.sources || filters.sources.includes(i.source))
    .sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.allDay) - Number(a.allDay))
}

export function itemMinutes(i: CalendarItem) {
  return i.allDay ? 0 : Math.max(0, differenceInMinutes(i.end, i.start))
}
