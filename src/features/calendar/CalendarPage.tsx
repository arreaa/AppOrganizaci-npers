import { useEffect, useMemo, useState } from 'react'
import {
  addDays, addMonths, addWeeks, endOfMonth, endOfWeek, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek, subDays, subMonths, subWeeks,
} from 'date-fns'
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Filter, MapPin, Plus, Repeat } from 'lucide-react'
import { motion } from 'framer-motion'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { buildCalendarItems, SOURCE_LABEL, type CalendarItem, type ItemSource } from '@/data/calendar'
import { CATEGORY_META } from '@/data/meta'
import { EVENT_CATEGORIES, type EventCategory } from '@/data/types'
import { Badge, Button, EmptyState, Segmented } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import { capitalize, fmt, fmtTime, relativeDay, toDTStr, toDateStr, weekDays } from '@/lib/dates'
import { cn, formatMinutes } from '@/lib/utils'
import { TimeGrid, itemMenu } from './TimeGrid'
import { moveItemToDay, openItem } from './itemActions'

type View = 'day' | 'week' | 'month' | 'agenda'
const SOURCES: ItemSource[] = ['event', 'study', 'exam', 'workout', 'task']

export function CalendarPage() {
  const settings = useStore((s) => s.settings)
  const db = useStore((s) => s.db)
  const { openEditor } = useUI()
  const [view, setView] = useState<View>(() => (window.innerWidth < 768 && settings.calendarView === 'week' ? 'day' : settings.calendarView))
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [cats, setCats] = useState<EventCategory[]>([...EVENT_CATEGORIES])
  const [sources, setSources] = useState<ItemSource[]>([...SOURCES])
  const ws = settings.weekStartsOn

  const range = useMemo(() => {
    if (view === 'day') return { from: cursor, to: addDays(cursor, 1) }
    if (view === 'week') return { from: startOfWeek(cursor, { weekStartsOn: ws }), to: addDays(endOfWeek(cursor, { weekStartsOn: ws }), 1) }
    if (view === 'month') return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn: ws }), to: addDays(endOfWeek(endOfMonth(cursor), { weekStartsOn: ws }), 1) }
    return { from: startOfDay(cursor), to: addDays(cursor, 60) }
  }, [view, cursor, ws])

  const items = useMemo(
    () => buildCalendarItems(db, range.from, range.to, { categories: cats, sources }),
    [db, range, cats, sources],
  )

  const step = (dir: 1 | -1) => {
    setCursor((c) =>
      view === 'day' ? (dir > 0 ? addDays(c, 1) : subDays(c, 1))
        : view === 'week' ? (dir > 0 ? addWeeks(c, 1) : subWeeks(c, 1))
          : view === 'month' ? (dir > 0 ? addMonths(c, 1) : subMonths(c, 1))
            : dir > 0 ? addDays(c, 30) : subDays(c, 30))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || e.metaKey || e.ctrlKey || useUI.getState().editor) return
      if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key.toLowerCase() === 't') setCursor(startOfDay(new Date()))
      else if (['1', '2', '3', '4'].includes(e.key)) setView((['day', 'week', 'month', 'agenda'] as View[])[Number(e.key) - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const title =
    view === 'day' ? capitalize(fmt(cursor, "EEEE, d 'de' MMMM"))
      : view === 'week' ? weekTitle(range.from, addDays(range.to, -1))
        : view === 'month' ? capitalize(fmt(cursor, 'MMMM yyyy'))
          : 'Próximos eventos'

  const create = (start: Date, end: Date) => openEditor({ kind: 'event', defaults: { start: toDTStr(start), end: toDTStr(end) } })
  const filtersActive = cats.length !== EVENT_CATEGORIES.length || sources.length !== SOURCES.length

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-3.5rem-1.5rem)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-2 flex items-center gap-3">
          <div className="hidden h-10 w-10 place-items-center rounded-xl border border-line bg-card text-accent sm:grid"><CalendarDays size={19} /></div>
          <h1 className="min-w-0 text-[20px] font-semibold sm:text-[24px]">{title}</h1>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" onClick={() => setCursor(startOfDay(new Date()))}>Hoy</Button>
          <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Anterior" onClick={() => step(-1)} />
          <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Siguiente" onClick={() => step(1)} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented size="sm" value={view} onChange={setView} options={[{ value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'agenda', label: 'Próximos' }]} />
          <Button size="sm" variant={filtersActive ? 'subtle' : 'secondary'} icon={Filter}
            onClick={(e) => openMenu(e, [
              ...EVENT_CATEGORIES.map((c) => ({ label: `${cats.includes(c) ? '✓ ' : ' '}${CATEGORY_META[c].label}`, onSelect: () => setCats((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c]) })),
              'separator' as const,
              ...SOURCES.map((s) => ({ label: `${sources.includes(s) ? '✓ ' : ' '}${SOURCE_LABEL[s]}s`, onSelect: () => setSources((x) => x.includes(s) ? x.filter((y) => y !== s) : [...x, s]) })),
              'separator' as const,
              { label: 'Mostrar todo', onSelect: () => { setCats([...EVENT_CATEGORIES]); setSources([...SOURCES]) } },
            ])}>
            Filtros{filtersActive ? ' ·' : ''}
          </Button>
          <Button size="sm" variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'event', defaults: view === 'day' ? { start: toDTStr(new Date(cursor.getTime() + 10 * 3600000)) } : undefined })}>Evento</Button>
        </div>
      </div>

      {/* Chips de categoría (filtro rápido) */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {EVENT_CATEGORIES.map((c) => {
          const on = cats.includes(c)
          return (
            <button key={c} onClick={() => setCats((x) => (on ? x.filter((y) => y !== c) : [...x, c]))}
              className={cn('flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors', on ? 'border-line bg-card text-fg' : 'border-dashed border-line/70 text-faint')}>
              <span className={cn('h-2 w-2 rounded-full', !on && 'opacity-30')} style={{ background: CATEGORY_META[c].color }} />
              {CATEGORY_META[c].label}
            </button>
          )
        })}
      </div>

      <div className="flex min-h-0 flex-1 gap-4">
        <div className="card flex min-h-[560px] min-w-0 flex-1 flex-col overflow-hidden lg:min-h-0">
          {view === 'day' && <TimeGrid days={[cursor]} items={items} tf={settings.timeFormat} onCreate={create} />}
          {view === 'week' && <TimeGrid days={weekDays(cursor, ws)} items={items} tf={settings.timeFormat} onCreate={create} />}
          {view === 'month' && <MonthView cursor={cursor} items={items} ws={ws} tf={settings.timeFormat} onDay={(d) => { setCursor(d); setView('day') }} />}
          {view === 'agenda' && <AgendaList items={items} tf={settings.timeFormat} />}
        </div>
        <aside className="hidden w-[272px] shrink-0 flex-col gap-4 xl:flex">
          <MiniMonth cursor={cursor} ws={ws} onPick={(d) => setCursor(d)} />
          <Reminders />
        </aside>
      </div>
    </div>
  )
}

function weekTitle(a: Date, b: Date) {
  if (a.getMonth() === b.getMonth()) return `${fmt(a, 'd')} – ${fmt(b, "d 'de' MMMM")}`
  return `${fmt(a, 'd MMM')} – ${fmt(b, 'd MMM')}`
}

/* ─────────── Mes ─────────── */
function MonthView({ cursor, items, ws, tf, onDay }: { cursor: Date; items: CalendarItem[]; ws: 0 | 1; tf: '24h' | '12h'; onDay: (d: Date) => void }) {
  const { openEditor } = useUI()
  const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: ws })
  const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: ws })
  const days: Date[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)
  const today = new Date()
  return (
    <div className="flex flex-1 flex-col">
      <div className="grid grid-cols-7 border-b border-line/70">
        {weekDays(cursor, ws).map((d) => (
          <div key={d.toISOString()} className="py-2 text-center text-[11px] font-medium text-muted">{capitalize(fmt(d, 'EEE'))}</div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7" style={{ gridAutoRows: 'minmax(96px, 1fr)' }}>
        {days.map((d) => {
          const ds = toDateStr(d)
          const di = items.filter((i) => i.start < addDays(d, 1) && i.end > d)
          const out = !isSameMonth(d, cursor)
          return (
            <div
              key={ds}
              onDragOver={(e) => { e.preventDefault(); setOverDay(ds) }}
              onDragLeave={() => setOverDay((o) => (o === ds ? null : o))}
              onDrop={(e) => {
                e.preventDefault()
                const it = items.find((i) => i.key === dragKey)
                if (it) moveItemToDay(it, d)
                setDragKey(null)
                setOverDay(null)
              }}
              onDoubleClick={() => openEditor({ kind: 'event', defaults: { start: `${ds}T10:00`, end: `${ds}T11:00` } })}
              className={cn('flex min-w-0 flex-col gap-0.5 border-b border-l border-line/50 p-1 transition-colors', out && 'bg-bg2/40', overDay === ds && 'bg-accent/10')}
            >
              <button onClick={() => onDay(d)} className={cn('mb-0.5 grid h-6 min-w-6 place-items-center self-start rounded-full px-1 text-[12px] font-semibold tabular hover:bg-elevated', isSameDay(d, today) ? 'bg-accent text-white hover:bg-accent' : out ? 'text-faint' : 'text-fg')}>
                {fmt(d, 'd')}
              </button>
              {di.slice(0, 3).map((it) => (
                <button
                  key={it.key}
                  draggable={!(it.source === 'workout' && it.status !== 'pending') && !(it.source === 'event' && it.recurring)}
                  onDragStart={() => setDragKey(it.key)}
                  onClick={() => openItem(it)}
                  onContextMenu={(e) => openMenu(e, itemMenu(it))}
                  className={cn('flex min-w-0 items-center gap-1 rounded px-1 py-[1px] text-left text-[11px] hover:bg-elevated', it.status === 'done' && 'opacity-55', it.status === 'cancelled' && 'line-through opacity-40')}
                >
                  {it.allDay ? (
                    <span className="truncate rounded px-1 font-medium" style={{ background: `color-mix(in srgb, ${it.color} 20%, transparent)`, color: it.color }}>{it.title}</span>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: it.color }} />
                      <span className="hidden shrink-0 text-faint tabular sm:inline">{fmtTime(it.start, tf)}</span>
                      <span className="truncate">{it.title}</span>
                    </>
                  )}
                </button>
              ))}
              {di.length > 3 && <button onClick={() => onDay(d)} className="px-1 text-left text-[10.5px] font-medium text-muted hover:text-fg">+{di.length - 3} más</button>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ─────────── Próximos (lista) ─────────── */
function AgendaList({ items, tf }: { items: CalendarItem[]; tf: '24h' | '12h' }) {
  const { openEditor } = useUI()
  const now = new Date()
  const upcoming = items.filter((i) => i.end >= now)
  const groups = useMemo(() => {
    const m = new Map<string, CalendarItem[]>()
    for (const it of upcoming) {
      const k = toDateStr(it.start < now ? now : it.start)
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(it)
    }
    return [...m.entries()]
  }, [upcoming, now])
  if (!upcoming.length)
    return <EmptyState icon={CalendarDays} title="Sin eventos próximos" description="Los eventos, sesiones, exámenes y entrenamientos programados aparecerán aquí." action={<Button variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'event' })}>Crear evento</Button>} />
  return (
    <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2 sm:px-5">
      {groups.map(([day, list]) => (
        <section key={day} className="border-b border-line/50 py-3 last:border-0">
          <h3 className="sticky top-0 z-10 mb-2 flex items-baseline gap-2 bg-card/95 py-1 backdrop-blur">
            <span className="font-display text-[15px] font-semibold">{relativeDay(day)}</span>
            <span className="text-[12px] text-muted">{capitalize(fmt(day, "EEEE d 'de' MMMM"))}</span>
          </h3>
          <ul className="flex flex-col gap-1">
            {list.map((it) => (
              <motion.li key={it.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                onClick={() => openItem(it)} onContextMenu={(e) => openMenu(e, itemMenu(it))}
                className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-elevated/70', it.status === 'cancelled' && 'opacity-50')}>
                <div className="w-[88px] shrink-0 text-[12.5px] tabular text-muted">{it.allDay ? 'Todo el día' : `${fmtTime(it.start, tf)} – ${fmtTime(it.end, tf)}`}</div>
                <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: it.color }} />
                <div className="min-w-0 flex-1">
                  <div className={cn('truncate text-[13.5px] font-medium', it.status === 'done' && 'line-through text-muted')}>{it.title}</div>
                  <div className="flex items-center gap-2 text-[11.5px] text-muted">
                    <span>{SOURCE_LABEL[it.source]}</span>
                    {it.location && <span className="flex items-center gap-0.5"><MapPin size={10} />{it.location}</span>}
                    {it.recurring && <span className="flex items-center gap-0.5"><Repeat size={10} />Recurrente</span>}
                    {it.reminderMinutes != null && <span className="flex items-center gap-0.5"><Bell size={10} />{it.reminderMinutes === 0 ? 'Al empezar' : `${formatMinutes(it.reminderMinutes)} antes`}</span>}
                  </div>
                </div>
                <Badge color={CATEGORY_META[it.category].color} className="hidden sm:inline-flex">{CATEGORY_META[it.category].label}</Badge>
              </motion.li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/* ─────────── Mini calendario ─────────── */
function MiniMonth({ cursor, ws, onPick }: { cursor: Date; ws: 0 | 1; onPick: (d: Date) => void }) {
  const [month, setMonth] = useState(startOfMonth(cursor))
  useEffect(() => setMonth(startOfMonth(cursor)), [cursor])
  const db = useStore((s) => s.db)
  const start = startOfWeek(month, { weekStartsOn: ws })
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const busy = useMemo(() => {
    const set = new Set<string>()
    buildCalendarItems(db, start, addDays(start, 42), { includeTasks: false }).forEach((i) => set.add(toDateStr(i.start)))
    return set
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, month])
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[13.5px] font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</span>
        <div className="flex">
          <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Mes anterior" onClick={() => setMonth(subMonths(month, 1))} />
          <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))} />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weekDays(month, ws).map((d) => <span key={d.toISOString()} className="text-[10.5px] font-medium text-faint">{fmt(d, 'EEEEE').toUpperCase()}</span>)}
        {days.map((d) => {
          const sel = isSameDay(d, cursor)
          const today = isSameDay(d, new Date())
          return (
            <button key={d.toISOString()} onClick={() => onPick(startOfDay(d))}
              className={cn('relative mx-auto grid h-8 w-8 place-items-center rounded-full text-[12px] tabular transition-colors',
                sel ? 'bg-accent font-semibold text-white' : today ? 'font-semibold text-accent' : isSameMonth(d, month) ? 'text-fg hover:bg-elevated' : 'text-faint hover:bg-elevated')}>
              {fmt(d, 'd')}
              {busy.has(toDateStr(d)) && !sel && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-muted" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─────────── Recordatorios próximos ─────────── */
function Reminders() {
  const db = useStore((s) => s.db)
  const tf = useStore((s) => s.settings.timeFormat)
  const list = useMemo(() => {
    const now = new Date()
    return buildCalendarItems(db, now, addDays(now, 2), { includeTasks: false })
      .filter((i) => i.reminderMinutes != null && i.status === 'pending' && i.start > now)
      .slice(0, 6)
  }, [db])
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center gap-2 text-[13.5px] font-semibold"><Bell size={15} className="text-accent" />Recordatorios próximos</div>
      {list.length === 0 ? (
        <p className="text-[12.5px] text-muted">No hay recordatorios en las próximas 48 h.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((it) => {
            const at = new Date(it.start.getTime() - (it.reminderMinutes ?? 0) * 60000)
            return (
              <li key={it.key} className="flex cursor-pointer gap-2.5" onClick={() => openItem(it)}>
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: it.color }} />
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-medium">{it.title}</div>
                  <div className="text-[11.5px] text-muted">Aviso {relativeDay(toDateStr(at)).toLowerCase()} a las {fmtTime(at, tf)}</div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-3 border-t border-line/60 pt-2.5 text-[11px] leading-relaxed text-faint">Los avisos se muestran dentro de LIFE OS mientras la app está abierta.</p>
    </div>
  )
}
