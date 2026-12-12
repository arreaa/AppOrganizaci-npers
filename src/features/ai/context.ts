import { addDays, endOfMonth, startOfDay, startOfMonth, subDays } from 'date-fns'
import type { DB, Settings } from '@/data/types'
import { buildCalendarItems } from '@/data/calendar'
import { completedWorkouts, goalProgress, habitLogsInRange, studyBySubject, studyMinutes, tasksCompleted } from '@/data/selectors'
import { currentStreak, logsByHabit } from '@/features/habits/logic'
import { fmt, toDateStr, weekRange } from '@/lib/dates'

export const CONTEXT_MODULES = [
  { id: 'agenda', label: 'Agenda (próximos 7 días)' },
  { id: 'study', label: 'Estudios (tareas, exámenes, horas)' },
  { id: 'gym', label: 'Gimnasio (últimos entrenos)' },
  { id: 'habits', label: 'Hábitos (rachas, semana)' },
  { id: 'goals', label: 'Objetivos' },
  { id: 'finance', label: 'Finanzas (resumen del mes)' },
] as const
export type ContextModule = (typeof CONTEXT_MODULES)[number]['id']

/**
 * Resumen compacto y legible de los datos reales que se enviaría al modelo.
 * Sólo agregados y títulos: sin notas largas, sin foto de perfil, sin IDs.
 * La persona ve exactamente este objeto antes de enviarlo.
 */
export function buildContext(db: DB, settings: Settings, modules: ContextModule[], now = new Date()) {
  const has = (m: ContextModule) => modules.includes(m)
  const today = startOfDay(now)
  const wk = weekRange(now, settings.weekStartsOn)
  const ctx: Record<string, unknown> = {
    hoy: fmt(now, "EEEE d 'de' MMMM yyyy, HH:mm"),
    nombre: db.user.name,
  }

  if (has('agenda')) {
    const items = buildCalendarItems(db, today, addDays(today, 7), { includeTasks: false })
    ctx.agenda = items.slice(0, 60).map((i) => ({
      cuando: i.allDay ? fmt(i.start, 'EEE d MMM') + ' (todo el día)' : fmt(i.start, 'EEE d MMM HH:mm') + '–' + fmt(i.end, 'HH:mm'),
      titulo: i.title,
      tipo: i.source,
      estado: i.status,
    }))
  }

  if (has('study')) {
    const subj = new Map(db.subjects.map((s) => [s.id, s.name]))
    ctx.estudios = {
      objetivoSemanalHoras: settings.studyWeeklyGoalHours,
      minutosEstaSemana: studyMinutes(db, wk.start, wk.end),
      minutosUltimos7Dias: studyMinutes(db, subDays(today, 7), now),
      porAsignaturaEstaSemana: studyBySubject(db, wk.start, wk.end).map((x) => ({ asignatura: x.name, minutos: x.minutes })),
      tareasPendientes: db.tasks
        .filter((t) => t.status !== 'done')
        .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
        .slice(0, 25)
        .map((t) => ({ titulo: t.title, asignatura: t.subjectId ? subj.get(t.subjectId) : undefined, vence: t.dueDate ?? undefined, prioridad: t.priority, estado: t.status })),
      tareasCompletadasUltimos7Dias: tasksCompleted(db, subDays(today, 7), now).length,
      proximosExamenes: db.exams
        .filter((e) => new Date(e.date) >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 10)
        .map((e) => ({ titulo: e.title, asignatura: subj.get(e.subjectId), fecha: e.date.replace('T', ' '), preparacion: `${e.preparation}%` })),
    }
  }

  if (has('gym')) {
    const recent = completedWorkouts(db, subDays(today, 28), now)
    ctx.gimnasio = {
      rutinaActiva: db.routines.find((r) => r.isActive)?.name ?? null,
      entrenosUltimas4Semanas: recent.length,
      ultimos: recent
        .sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
        .slice(0, 8)
        .map((w) => ({ fecha: w.startedAt?.slice(0, 10), titulo: w.title, minutos: Math.round(w.durationSeconds / 60) })),
      programados: db.workoutSessions
        .filter((w) => w.status === 'scheduled' && w.scheduledStart && w.scheduledStart >= toDateStr(today))
        .slice(0, 7)
        .map((w) => ({ cuando: w.scheduledStart?.replace('T', ' '), titulo: w.title })),
    }
  }

  if (has('habits')) {
    const logs = logsByHabit(db.habitLogs)
    ctx.habitos = db.habits
      .filter((h) => !h.archived)
      .map((h) => ({
        nombre: h.name,
        frecuencia: h.frequency.type === 'daily' ? 'diario' : h.frequency.type === 'weekdays' ? 'días concretos' : `${h.frequency.count} veces/semana`,
        rachaActual: currentStreak(h, logs.get(h.id), now),
        hechosEstaSemana: habitLogsInRange(db, wk.start, wk.end).filter((l) => l.habitId === h.id).length,
      }))
  }

  if (has('goals')) {
    ctx.objetivos = db.goals.map((g) => ({ titulo: g.title, estado: g.status, progreso: `${Math.round(goalProgress(db, g.id))}%`, fechaObjetivo: g.targetDate ?? undefined }))
  }

  if (has('finance')) {
    const from = toDateStr(startOfMonth(now))
    const to = toDateStr(endOfMonth(now))
    const tx = db.transactions.filter((t) => t.date >= from && t.date <= to)
    const byCat = new Map<string, number>()
    for (const t of tx) if (t.type === 'expense') byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount)
    ctx.finanzasMes = {
      moneda: settings.currency,
      ingresos: Math.round(tx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0) * 100) / 100,
      gastos: Math.round(tx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0) * 100) / 100,
      gastoPorCategoria: Object.fromEntries([...byCat].map(([k, v]) => [k, Math.round(v * 100) / 100])),
    }
  }
  return ctx
}
