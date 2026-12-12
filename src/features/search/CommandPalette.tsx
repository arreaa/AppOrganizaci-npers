import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight, BookMarked, CalendarDays, CheckSquare, ClipboardList, CornerDownLeft, Dumbbell, GraduationCap, Layers, ListChecks, Moon, Search, Target, Wallet, type LucideIcon,
} from 'lucide-react'
import { useUI, type EditorKind } from '@/app/ui'
import { useStore } from '@/data/store'
import { ALL_NAV } from '@/components/layout/nav'
import { MUSCLE_META } from '@/data/meta'
import { fmt } from '@/lib/dates'
import { cn, norm } from '@/lib/utils'

interface Result {
  id: string
  group: string
  label: string
  hint?: string
  icon: LucideIcon
  color?: string
  run: () => void
}

export function CommandPalette() {
  const { paletteOpen, setPalette } = useUI()
  return createPortal(
    <AnimatePresence>
      {paletteOpen && (
        <div className="fixed inset-0 z-[85] flex items-start justify-center px-3 pt-[10vh]">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPalette(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            className="relative w-full max-w-[620px] overflow-hidden rounded-2xl border border-line bg-card shadow-pop"
          >
            <PaletteBody onClose={() => setPalette(false)} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const db = useStore((s) => s.db)
  const theme = useStore((s) => s.settings.theme)
  const { navigate, openEditor } = useUI.getState()
  const listRef = useRef<HTMLDivElement>(null)

  const results = useMemo<Result[]>(() => {
    const nq = norm(q.trim())
    const match = (...s: (string | undefined | null)[]) => !nq || s.some((x) => x && norm(x).includes(nq))
    const go = (fn: () => void) => () => {
      onClose()
      fn()
    }
    const edit = (kind: EditorKind, id: string) => go(() => openEditor({ kind, id }))
    const subj = new Map(db.subjects.map((s) => [s.id, s]))
    const out: Result[] = []

    ALL_NAV.filter((n) => match(n.label, 'ir a')).forEach((n) =>
      out.push({ id: `nav:${n.route}`, group: 'Navegación', label: n.label, hint: n.shortcut, icon: n.icon, run: go(() => navigate(n.route)) }),
    )
    const actions: [string, EditorKind, LucideIcon][] = [
      ['Nuevo evento', 'event', CalendarDays], ['Nueva tarea', 'task', CheckSquare], ['Nueva sesión de estudio', 'studySession', ClipboardList],
      ['Nuevo examen', 'exam', GraduationCap], ['Programar entrenamiento', 'workout', Dumbbell], ['Nuevo hábito', 'habit', ListChecks],
      ['Nuevo objetivo', 'goal', Target], ['Nuevo gasto o ingreso', 'transaction', Wallet], ['Nueva asignatura', 'subject', BookMarked],
    ]
    actions.filter(([l]) => match(l, 'crear añadir')).forEach(([l, k, ic]) => out.push({ id: `act:${k}`, group: 'Acciones', label: l, icon: ic, run: go(() => openEditor({ kind: k })) }))
    if (match('tema oscuro claro apariencia'))
      out.push({ id: 'act:theme', group: 'Acciones', label: theme === 'light' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro', icon: Moon, run: go(() => useStore.getState().setSettings({ theme: theme === 'light' ? 'dark' : 'light' })) })

    if (nq) {
      const limit = 6
      db.tasks.filter((t) => match(t.title, t.description)).slice(0, limit).forEach((t) =>
        out.push({ id: t.id, group: 'Tareas', label: t.title, hint: t.dueDate ? fmt(t.dueDate, 'd MMM') : undefined, icon: CheckSquare, color: t.subjectId ? subj.get(t.subjectId)?.color : undefined, run: edit('task', t.id) }))
      db.events.filter((e) => match(e.title, e.description, e.location, e.notes)).slice(0, limit).forEach((e) =>
        out.push({ id: e.id, group: 'Eventos', label: e.title, hint: e.recurrence ? 'Recurrente' : fmt(e.start, 'd MMM · HH:mm'), icon: CalendarDays, run: edit('event', e.id) }))
      db.exams.filter((e) => match(e.title, e.syllabus, subj.get(e.subjectId)?.name)).slice(0, limit).forEach((e) =>
        out.push({ id: e.id, group: 'Exámenes', label: e.title, hint: fmt(e.date, 'd MMM'), icon: GraduationCap, color: subj.get(e.subjectId)?.color, run: edit('exam', e.id) }))
      db.subjects.filter((s) => match(s.name, s.teacher, s.description)).slice(0, limit).forEach((s) =>
        out.push({ id: s.id, group: 'Asignaturas', label: s.name, hint: s.teacher, icon: BookMarked, color: s.color, run: go(() => navigate('estudios', 'asignaturas')) }))
      db.routines.filter((r) => match(r.name, r.description, r.goal)).slice(0, limit).forEach((r) =>
        out.push({ id: r.id, group: 'Rutinas', label: r.name, hint: r.isActive ? 'Activa' : undefined, icon: Layers, run: go(() => navigate('gym', `rutina-${r.id}`)) }))
      db.exercises.filter((e) => !e.archived && match(e.name, MUSCLE_META[e.muscleGroup].label)).slice(0, limit).forEach((e) =>
        out.push({ id: e.id, group: 'Ejercicios', label: e.name, hint: MUSCLE_META[e.muscleGroup].label, icon: Dumbbell, run: edit('exercise', e.id) }))
      db.habits.filter((h) => match(h.name)).slice(0, limit).forEach((h) =>
        out.push({ id: h.id, group: 'Hábitos', label: h.name, icon: ListChecks, color: h.color, run: edit('habit', h.id) }))
      db.goals.filter((g) => match(g.title, g.description)).slice(0, limit).forEach((g) =>
        out.push({ id: g.id, group: 'Objetivos', label: g.title, icon: Target, run: edit('goal', g.id) }))
      db.transactions.filter((t) => match(t.description, t.category)).slice(0, limit).forEach((t) =>
        out.push({ id: t.id, group: 'Finanzas', label: t.description || t.category, hint: `${t.type === 'expense' ? '−' : '+'}${t.amount.toFixed(2)} · ${fmt(t.date, 'd MMM')}`, icon: Wallet, run: edit('transaction', t.id) }))
    }
    return out
  }, [q, db, theme, onClose, navigate, openEditor])

  useEffect(() => setIdx(0), [q])
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [idx])

  const groups = useMemo(() => {
    const g: { name: string; items: (Result & { i: number })[] }[] = []
    results.forEach((r, i) => {
      let grp = g.find((x) => x.name === r.group)
      if (!grp) g.push((grp = { name: r.group, items: [] }))
      grp.items.push({ ...r, i })
    })
    return g
  }, [results])

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setIdx((i) => Math.min(results.length - 1, i + 1))
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setIdx((i) => Math.max(0, i - 1))
        } else if (e.key === 'Enter') {
          e.preventDefault()
          results[idx]?.run()
        } else if (e.key === 'Escape') onClose()
      }}
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search size={18} className="text-muted" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca tareas, eventos, ejercicios, rutinas… o escribe una acción"
          className="h-14 flex-1 bg-transparent text-[15px] placeholder:text-faint focus:outline-none"
        />
        <span className="kbd">Esc</span>
      </div>
      <div ref={listRef} className="scrollbar-thin max-h-[56vh] overflow-y-auto p-2">
        {results.length === 0 && <div className="px-3 py-10 text-center text-[13px] text-muted">Sin resultados para “{q}”.</div>}
        {groups.map((g) => (
          <div key={g.name} className="mb-1">
            <div className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-faint">{g.name}</div>
            {g.items.map((r) => (
              <button
                key={r.id}
                data-idx={r.i}
                onMouseMove={() => setIdx(r.i)}
                onClick={r.run}
                className={cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13.5px]', idx === r.i ? 'bg-elevated text-fg' : 'text-fg/90')}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line/70 bg-bg2" style={{ color: r.color ?? 'rgb(var(--muted))' }}>
                  <r.icon size={14} />
                </span>
                <span className="flex-1 truncate">{r.label}</span>
                {r.hint && <span className="shrink-0 text-[11.5px] text-faint">{r.hint}</span>}
                {idx === r.i && <CornerDownLeft size={14} className="text-faint" />}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4 border-t border-line bg-bg2/60 px-4 py-2 text-[11px] text-faint">
        <span className="flex items-center gap-1"><span className="kbd">↑</span><span className="kbd">↓</span> navegar</span>
        <span className="flex items-center gap-1"><span className="kbd">↵</span> abrir</span>
        <span className="ml-auto flex items-center gap-1">Atajos <span className="kbd">?</span> <ArrowRight size={11} /></span>
      </div>
    </div>
  )
}
