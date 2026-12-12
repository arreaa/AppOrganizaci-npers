import type { AppNotification, DB, NotificationKind, Settings } from '@/data/types'
import { addDays, addMinutes, subDays, subMinutes } from 'date-fns'
import { combine, fmt, parseDate, toDateStr } from '@/lib/dates'
import { expandEvent } from '@/data/calendar'
import { isScheduledOn } from '@/features/habits/logic'

/**
 * Motor de avisos
 * ---------------------------------------------------------------
 * Calcula, a partir de los datos reales de la app, qué avisos tocan.
 * No inventa nada: cada aviso apunta a un registro existente (sourceId)
 * y lleva una dedupeKey para no generarse dos veces.
 *
 * Limitación honesta: sin servidor ni service worker con push, los avisos
 * sólo se calculan mientras LIFE OS está abierto en una pestaña.
 */
export interface NotificationCandidate {
  kind: NotificationKind
  title: string
  body: string
  sourceId: string
  dedupeKey: string
  triggerAt: Date
  demo?: boolean
}

/** Ventana hacia atrás: un aviso que tocó hace más de esto ya no se genera. */
const LOOKBACK_HOURS = 12

export function computeCandidates(db: DB, settings: Settings, now: Date, horizonHours = 0): NotificationCandidate[] {
  const cfg = settings.notifications
  if (!cfg.enabled) return []
  const out: NotificationCandidate[] = []
  const from = subMinutes(now, LOOKBACK_HOURS * 60)
  const to = addMinutes(now, horizonHours * 60)
  const inWindow = (d: Date) => d >= from && d <= to
  const tf = settings.timeFormat === '12h' ? 'h:mm a' : 'HH:mm'

  // Exámenes: N días antes (9:00) y el mismo día (8:00)
  if (cfg.exams) {
    for (const ex of db.exams) {
      const d = parseDate(ex.date)
      if (d < now && toDateStr(d) !== toDateStr(now)) continue
      const subject = db.subjects.find((s) => s.id === ex.subjectId)
      const name = subject ? `${ex.title} · ${subject.name}` : ex.title
      const early = parseDate(combine(toDateStr(subDays(d, cfg.examDaysBefore)), '09:00'))
      if (cfg.examDaysBefore > 0 && inWindow(early))
        out.push({ kind: 'exam', title: `Examen en ${cfg.examDaysBefore} ${cfg.examDaysBefore === 1 ? 'día' : 'días'}`, body: `${name} — ${fmt(d, "EEEE d 'de' MMMM")}. Preparación: ${ex.preparation}%`, sourceId: ex.id, dedupeKey: `exam:${ex.id}:${cfg.examDaysBefore}d:${toDateStr(d)}`, triggerAt: early, demo: ex.demo })
      const sameDay = parseDate(combine(toDateStr(d), '08:00'))
      if (inWindow(sameDay) && sameDay < d)
        out.push({ kind: 'exam', title: 'Hoy tienes examen', body: `${name} a las ${fmt(d, tf)}`, sourceId: ex.id, dedupeKey: `exam:${ex.id}:day:${toDateStr(d)}`, triggerAt: sameDay, demo: ex.demo })
    }
  }

  // Tareas: el día de vencimiento a las 8:00 (o 1 h antes si tiene hora)
  if (cfg.tasks) {
    for (const t of db.tasks) {
      if (t.status === 'done' || !t.dueDate) continue
      const at = t.dueTime ? subMinutes(parseDate(combine(t.dueDate, t.dueTime)), 60) : parseDate(combine(t.dueDate, '08:00'))
      if (inWindow(at))
        out.push({ kind: 'task', title: t.dueTime ? 'Tarea en 1 hora' : 'Tarea para hoy', body: t.dueTime ? `${t.title} — vence a las ${t.dueTime}` : t.title, sourceId: t.id, dedupeKey: `task:${t.id}:${t.dueDate}${t.dueTime ?? ''}`, triggerAt: at, demo: t.demo })
    }
  }

  // Entrenamientos programados: 30 min antes
  if (cfg.workouts) {
    for (const w of db.workoutSessions) {
      if (w.status !== 'scheduled' || !w.scheduledStart) continue
      const at = subMinutes(parseDate(w.scheduledStart), 30)
      if (inWindow(at))
        out.push({ kind: 'workout', title: 'Entrenamiento en 30 min', body: `${w.title} a las ${fmt(parseDate(w.scheduledStart), tf)}`, sourceId: w.id, dedupeKey: `workout:${w.id}:${w.scheduledStart}`, triggerAt: at, demo: w.demo })
    }
  }

  // Eventos con recordatorio (incluye ocurrencias de series)
  if (cfg.events) {
    for (const ev of db.events) {
      if (ev.reminderMinutes == null || ev.status === 'cancelled') continue
      const occ = expandEvent(ev, subDays(from, 1), addDays(to, 2))
      for (const start of occ) {
        const at = subMinutes(start, ev.reminderMinutes)
        if (!inWindow(at) || start < now) continue
        const when = ev.reminderMinutes === 0 ? 'Ahora' : ev.reminderMinutes < 60 ? `En ${ev.reminderMinutes} min` : ev.reminderMinutes < 1440 ? `En ${Math.round(ev.reminderMinutes / 60)} h` : `En ${Math.round(ev.reminderMinutes / 1440)} días`
        out.push({ kind: 'event', title: `${when}: ${ev.title}`, body: [ev.allDay ? fmt(start, "EEEE d 'de' MMMM") : `${fmt(start, "EEEE d · ")}${fmt(start, tf)}`, ev.location].filter(Boolean).join(' · '), sourceId: ev.id, dedupeKey: `event:${ev.id}:${start.toISOString()}:${ev.reminderMinutes}`, triggerAt: at, demo: ev.demo })
      }
    }
  }

  // Hábitos con hora de recordatorio, si hoy toca y aún no está registrado
  if (cfg.habits) {
    for (const day of [now, addDays(now, 1)]) {
      const ds = toDateStr(day)
      for (const h of db.habits) {
        if (h.archived || !h.reminderTime || !isScheduledOn(h, day)) continue
        const at = parseDate(combine(ds, h.reminderTime))
        if (!inWindow(at)) continue
        if (db.habitLogs.some((l) => l.habitId === h.id && l.date === ds)) continue
        out.push({ kind: 'habit', title: `Recordatorio: ${h.name}`, body: 'Márcalo como hecho o como descanso, ambas cuentan.', sourceId: h.id, dedupeKey: `habit:${h.id}:${ds}`, triggerAt: at, demo: h.demo })
      }
    }
  }

  // Objetivos: 7 días y 1 día antes de la fecha objetivo (9:00)
  if (cfg.goals) {
    for (const g of db.goals) {
      if (!g.targetDate || g.status === 'completed') continue
      for (const n of [7, 1]) {
        const at = parseDate(combine(toDateStr(subDays(parseDate(g.targetDate), n)), '09:00'))
        if (inWindow(at))
          out.push({ kind: 'goal', title: n === 1 ? 'Objetivo para mañana' : 'Objetivo en una semana', body: g.title, sourceId: g.id, dedupeKey: `goal:${g.id}:${n}d:${g.targetDate}`, triggerAt: at, demo: g.demo })
      }
    }
  }
  return out.sort((a, b) => +a.triggerAt - +b.triggerAt)
}

/** Avisos que tocan ahora y aún no existen. */
export function dueNow(db: DB, settings: Settings, now = new Date()): NotificationCandidate[] {
  const existing = new Set(db.notifications.map((n) => n.dedupeKey))
  return computeCandidates(db, settings, now).filter((c) => c.triggerAt <= now && !existing.has(c.dedupeKey))
}

/** Avisos programados para las próximas horas (se muestran mientras la app esté abierta). */
export function upcoming(db: DB, settings: Settings, hours = 24, now = new Date()): NotificationCandidate[] {
  return computeCandidates(db, settings, now, hours).filter((c) => c.triggerAt > now)
}

export const systemNotificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export function systemPermission(): NotificationPermission | 'unsupported' {
  return systemNotificationsSupported() ? Notification.permission : 'unsupported'
}

/** Intenta mostrar una notificación real del sistema. Devuelve true sólo si se mostró. */
export function showSystemNotification(n: Pick<AppNotification, 'title' | 'body' | 'dedupeKey'>): boolean {
  try {
    if (!systemNotificationsSupported() || Notification.permission !== 'granted') return false
    new Notification(n.title, { body: n.body, tag: n.dedupeKey})
    return true
  } catch {
    return false
  }
}
