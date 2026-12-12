import { toast } from 'sonner'
import type { CalendarItem, ItemStatus } from '@/data/calendar'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { toDateStr, toDTStr, parseDate, addMinutesStr } from '@/lib/dates'

/** Abre el formulario de la entidad de origen del item. */
export function openItem(it: CalendarItem) {
  const ui = useUI.getState()
  switch (it.source) {
    case 'event':
      return ui.openEditor({ kind: 'event', id: it.sourceId, defaults: it.recurring ? { occurrence: it.occurrence } : undefined })
    case 'study':
      return ui.openEditor({ kind: 'studySession', id: it.sourceId })
    case 'exam':
      return ui.openEditor({ kind: 'exam', id: it.sourceId })
    case 'workout':
      if (it.status === 'in_progress') return ui.navigate('entrenamiento')
      if (it.status === 'done') return ui.navigate('gym', `sesion-${it.sourceId}`)
      return ui.openEditor({ kind: 'workout', id: it.sourceId })
    case 'task':
      return ui.openEditor({ kind: 'task', id: it.sourceId })
  }
}

export function canToggleItem(it: CalendarItem) {
  return (it.source === 'event' && !it.recurring) || it.source === 'study' || it.source === 'task'
}

export function setItemStatus(it: CalendarItem, status: ItemStatus) {
  const s = useStore.getState()
  if (it.source === 'event') {
    if (it.recurring) {
      toast.info('Los eventos recurrentes no tienen estado por ocurrencia.')
      return
    }
    s.update('events', it.sourceId, { status: status === 'done' ? 'done' : status === 'cancelled' ? 'cancelled' : 'scheduled' })
  } else if (it.source === 'study') {
    const ss = s.db.studySessions.find((x) => x.id === it.sourceId)
    if (!ss) return
    s.update('studySessions', ss.id, {
      status: status === 'done' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'planned',
      actualMinutes: status === 'done' ? ss.actualMinutes || ss.durationMinutes : ss.actualMinutes,
    })
  } else if (it.source === 'task') {
    s.update('tasks', it.sourceId, { status: status === 'done' ? 'done' : 'todo', completedAt: status === 'done' ? new Date().toISOString() : null })
  }
  if (status === 'done') toast.success('Marcado como completado')
}

/**
 * Mueve un item a un nuevo inicio (y opcionalmente cambia su duración).
 * Actualiza la entidad de origen: la agenda nunca guarda copias.
 */
export function moveItem(it: CalendarItem, newStart: Date, newDurationMin?: number) {
  const s = useStore.getState()
  const dur = newDurationMin ?? Math.max(15, Math.round((it.end.getTime() - it.start.getTime()) / 60000))
  const startStr = toDTStr(newStart)
  switch (it.source) {
    case 'event': {
      const ev = s.db.events.find((e) => e.id === it.sourceId)
      if (!ev) return
      if (ev.recurrence) {
        // mover sólo esta ocurrencia: excepción + evento independiente
        s.update('events', ev.id, { exdates: [...ev.exdates, it.occurrence!] })
        s.insert('events', { ...stripMeta(ev), start: startStr, end: addMinutesStr(startStr, dur), recurrence: null, exdates: [] })
        toast.success('Ocurrencia movida', { description: 'El resto de la serie no cambia.' })
        return
      }
      s.update('events', ev.id, { start: startStr, end: addMinutesStr(startStr, dur), allDay: false })
      break
    }
    case 'study':
      s.update('studySessions', it.sourceId, { start: startStr, durationMinutes: dur })
      break
    case 'exam':
      s.update('exams', it.sourceId, { date: startStr, durationMinutes: dur })
      break
    case 'workout': {
      const w = s.db.workoutSessions.find((x) => x.id === it.sourceId)
      if (!w || w.status !== 'scheduled') {
        toast.error('Sólo se pueden mover entrenamientos programados')
        return
      }
      s.update('workoutSessions', w.id, { scheduledStart: startStr, plannedMinutes: dur })
      break
    }
    case 'task':
      s.update('tasks', it.sourceId, it.allDay && newDurationMin === undefined && newStart.getHours() === 0 && newStart.getMinutes() === 0
        ? { dueDate: toDateStr(newStart) }
        : { dueDate: toDateStr(newStart), dueTime: startStr.slice(11, 16), estimatedMinutes: dur })
      break
  }
}

/** Mueve un item a otro día manteniendo la hora (vista mensual). */
export function moveItemToDay(it: CalendarItem, day: Date) {
  const d = new Date(day)
  if (it.allDay) {
    d.setHours(0, 0, 0, 0)
    if (it.source === 'task') return useStore.getState().update('tasks', it.sourceId, { dueDate: toDateStr(d) })
    if (it.source === 'event') {
      const ev = useStore.getState().db.events.find((e) => e.id === it.sourceId)
      if (ev && !ev.recurrence) {
        const len = parseDate(ev.end).getTime() - parseDate(ev.start).getTime()
        return useStore.getState().update('events', ev.id, { start: toDTStr(d), end: toDTStr(new Date(d.getTime() + len)) })
      }
    }
  }
  d.setHours(it.start.getHours(), it.start.getMinutes(), 0, 0)
  moveItem(it, d)
}

export function duplicateItem(it: CalendarItem) {
  const s = useStore.getState()
  if (it.source === 'event') {
    const ev = s.db.events.find((e) => e.id === it.sourceId)
    if (!ev) return
    const start = it.recurring ? toDTStr(it.start) : ev.start
    const len = (parseDate(ev.end).getTime() - parseDate(ev.start).getTime()) / 60000
    s.insert('events', { ...stripMeta(ev), title: `${ev.title} (copia)`, start, end: addMinutesStr(start, len), recurrence: null, exdates: [] })
  } else if (it.source === 'study') {
    const ss = s.db.studySessions.find((e) => e.id === it.sourceId)
    if (ss) s.insert('studySessions', { ...stripMeta(ss), status: 'planned', actualMinutes: 0, pomodoros: 0 })
  } else if (it.source === 'workout') {
    const w = s.db.workoutSessions.find((e) => e.id === it.sourceId)
    if (w) s.insert('workoutSessions', { ...stripMeta(w), status: 'scheduled', startedAt: null, endedAt: null, durationSeconds: 0, scheduledStart: w.scheduledStart ?? toDTStr(it.start) })
  } else if (it.source === 'task') {
    const t = s.db.tasks.find((e) => e.id === it.sourceId)
    if (t) s.insert('tasks', { ...stripMeta(t), title: `${t.title} (copia)`, status: 'todo', completedAt: null })
  } else if (it.source === 'exam') {
    const e = s.db.exams.find((x) => x.id === it.sourceId)
    if (e) s.insert('exams', { ...stripMeta(e), title: `${e.title} (copia)` })
  }
  toast.success('Duplicado')
}

function stripMeta<T extends { id: string; createdAt: string; updatedAt: string; demo?: boolean }>(r: T): Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'demo'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, createdAt, updatedAt, demo, ...rest } = r
  void id; void createdAt; void updatedAt; void demo
  return rest
}
