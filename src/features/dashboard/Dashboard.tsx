import { useMemo, useState, type ReactNode } from 'react'
import { addDays, startOfDay } from 'date-fns'
import { motion } from 'framer-motion'
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, Eye, EyeOff, GripVertical, LayoutGrid, Plus, RefreshCw, RotateCcw, Maximize2, Minimize2, Sparkles } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Button } from '@/components/ui/primitives'
import { buildCalendarItems } from '@/data/calendar'
import { DEFAULT_SETTINGS } from '@/data/defaults'
import type { WidgetId, WidgetSize } from '@/data/types'
import { capitalize, daysUntil, fmt, greeting, todayStr } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { GymWidget, HabitsWidget, OverviewWidget, ScheduleWidget, StudyWidget, TasksWidget } from './widgets'
import { QUOTES } from './quotes'

const WIDGETS: Record<WidgetId, { label: string; render: () => ReactNode }> = {
  schedule: { label: 'Agenda de hoy', render: () => <ScheduleWidget /> },
  tasks: { label: 'Tareas', render: () => <TasksWidget /> },
  study: { label: 'Progreso de estudio', render: () => <StudyWidget /> },
  gym: { label: 'Gimnasio', render: () => <GymWidget /> },
  habits: { label: 'Hábitos', render: () => <HabitsWidget /> },
  overview: { label: 'Resumen semanal', render: () => <OverviewWidget /> },
}

const SPAN: Record<WidgetSize, string> = {
  sm: 'md:col-span-1 xl:col-span-4',
  md: 'md:col-span-2 xl:col-span-8',
  lg: 'md:col-span-2 xl:col-span-12',
}

export function Dashboard() {
  const dash = useStore((s) => s.settings.dashboard)
  const setSettings = useStore((s) => s.setSettings)
  const [editing, setEditing] = useState(false)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  const visible = dash.order.filter((w) => editing || !dash.hidden.includes(w))
  const setDash = (patch: Partial<typeof dash>) => setSettings((s) => ({ dashboard: { ...s.dashboard, ...patch } }))
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const from = dash.order.indexOf(e.active.id as WidgetId)
    const to = dash.order.indexOf(e.over.id as WidgetId)
    setDash({ order: arrayMove(dash.order, from, to) })
  }

  return (
    <div className="flex flex-col gap-6">
      <Hero editing={editing} onToggleEdit={() => setEditing((v) => !v)} onReset={() => setDash(DEFAULT_SETTINGS.dashboard)} />
      {editing && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent/30 bg-accent/[0.07] px-4 py-3 text-[13px]">
          <LayoutGrid size={16} className="text-accent" />
          <span className="text-fg/90">Arrastra los widgets para reordenarlos. Usa el ojo para mostrar u ocultar y las flechas para cambiar su tamaño.</span>
        </motion.div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={visible} strategy={rectSortingStrategy}>
          <div className="grid grid-flow-row-dense grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
            {visible.map((id, i) => (
              <SortableWidget
                key={id}
                id={id}
                index={i}
                editing={editing}
                hidden={dash.hidden.includes(id)}
                size={dash.sizes[id] ?? 'sm'}
                onToggleHidden={() => setDash({ hidden: dash.hidden.includes(id) ? dash.hidden.filter((x) => x !== id) : [...dash.hidden, id] })}
                onCycleSize={() => {
                  const order: WidgetSize[] = ['sm', 'md', 'lg']
                  const cur = dash.sizes[id] ?? 'sm'
                  setDash({ sizes: { ...dash.sizes, [id]: order[(order.indexOf(cur) + 1) % 3] } })
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {!editing && visible.length === 0 && (
        <div className="card grid place-items-center gap-3 py-16 text-center">
          <p className="text-muted">Has ocultado todos los widgets.</p>
          <Button variant="subtle" onClick={() => setEditing(true)}>Personalizar</Button>
        </div>
      )}
    </div>
  )
}

function SortableWidget({ id, index, editing, hidden, size, onToggleHidden, onCycleSize }: {
  id: WidgetId; index: number; editing: boolean; hidden: boolean; size: WidgetSize; onToggleHidden: () => void; onCycleSize: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editing })
  const W = WIDGETS[id]
  return (
    <motion.section
      ref={setNodeRef}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: hidden ? 0.45 : 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('card relative flex flex-col', SPAN[size], isDragging && 'z-20 shadow-glow', editing && 'ring-1 ring-dashed ring-accent/30')}
      aria-label={W.label}
    >
      {editing && (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-xl border border-line bg-elevated p-1 shadow-pop">
          <button {...attributes} {...listeners} className="grid h-7 w-7 cursor-grab place-items-center rounded-lg text-muted hover:bg-line/60 hover:text-fg active:cursor-grabbing" aria-label={`Mover ${W.label}`}>
            <GripVertical size={15} />
          </button>
          <button onClick={onCycleSize} className="hidden h-7 w-7 place-items-center rounded-lg text-muted hover:bg-line/60 hover:text-fg md:grid" aria-label="Cambiar tamaño" title={`Tamaño: ${size === 'sm' ? 'pequeño' : size === 'md' ? 'mediano' : 'completo'}`}>
            {size === 'lg' ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button onClick={onToggleHidden} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-line/60 hover:text-fg" aria-label={hidden ? 'Mostrar' : 'Ocultar'}>
            {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      )}
      <div className={cn('flex flex-1 flex-col', editing && 'pointer-events-none select-none')}>{W.render()}</div>
    </motion.section>
  )
}

function Hero({ editing, onToggleEdit, onReset }: { editing: boolean; onToggleEdit: () => void; onReset: () => void }) {
  const user = useStore((s) => s.db.user)
  const db = useStore((s) => s.db)
  const { setQuick } = useUI()
  const [qi, setQi] = useState(() => new Date().getDate() % QUOTES.length)
  const now = new Date()
  const summary = useMemo(() => {
    const from = startOfDay(now)
    const items = buildCalendarItems(db, from, addDays(from, 1), { includeTasks: false }).filter((i) => i.status !== 'cancelled')
    const remaining = items.filter((i) => i.end > now && i.status !== 'done').length
    const t = todayStr()
    const due = db.tasks.filter((x) => x.status !== 'done' && x.dueDate && x.dueDate <= t).length
    const exam = db.exams.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0]
    const workout = items.find((i) => i.source === 'workout')
    return { total: items.length, remaining, due, exam, workout }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db])
  const firstName = (user.name || '').split(' ')[0]

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-card p-6 shadow-soft sm:p-8">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
      <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-accent/25 blur-[90px]" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-muted">{capitalize(fmt(now, "EEEE, d 'de' MMMM"))}</div>
          <h1 className="mt-1.5 text-[30px] font-semibold leading-[1.08] sm:text-[40px]">
            {greeting(now)}{firstName ? ',' : ''} <span className="text-accent">{firstName}</span>
          </h1>
          <button onClick={() => setQi((i) => (i + 1) % QUOTES.length)} className="group mt-3 flex max-w-xl items-start gap-2 text-left text-[14.5px] text-fg/75 hover:text-fg" title="Otra frase">
            <Sparkles size={15} className="mt-[3px] shrink-0 text-accent" />
            <motion.span key={qi} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>{QUOTES[qi]}</motion.span>
            <RefreshCw size={13} className="mt-[4px] shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
          <div className="mt-5 flex flex-wrap gap-2">
            <SummaryChip>{summary.total === 0 ? 'Nada agendado hoy' : `${summary.remaining} de ${summary.total} actividades por delante`}</SummaryChip>
            <SummaryChip tone={summary.due ? 'warn' : undefined}>{summary.due ? `${summary.due} ${summary.due === 1 ? 'tarea' : 'tareas'} para hoy o vencidas` : 'Sin tareas urgentes'}</SummaryChip>
            {summary.workout && <SummaryChip tone="gym">Entreno a las {fmt(summary.workout.start, 'HH:mm')}</SummaryChip>}
            {summary.exam && <SummaryChip tone="info">{summary.exam.title}: {daysUntil(summary.exam.date) === 0 ? 'hoy' : `en ${daysUntil(summary.exam.date)} días`}</SummaryChip>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {editing && <Button variant="ghost" icon={RotateCcw} onClick={onReset}>Restablecer</Button>}
          <Button variant={editing ? 'primary' : 'secondary'} icon={editing ? Check : LayoutGrid} onClick={onToggleEdit}>{editing ? 'Hecho' : 'Personalizar'}</Button>
          {!editing && <Button variant="primary" icon={Plus} onClick={() => setQuick(true)}>Añadir actividad</Button>}
        </div>
      </div>
    </div>
  )
}

function SummaryChip({ children, tone }: { children: ReactNode; tone?: 'warn' | 'gym' | 'info' }) {
  const c = tone === 'warn' ? '#E8A45B' : tone === 'gym' ? '#65C995' : tone === 'info' ? '#69A8FF' : undefined
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line/80 bg-bg2/70 px-3 py-1 text-[12.5px] text-fg/85 backdrop-blur">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c ?? 'rgb(var(--muted))' }} />
      {children}
    </span>
  )
}
