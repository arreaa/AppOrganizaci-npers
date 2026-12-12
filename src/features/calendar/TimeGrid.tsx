import { useStore } from '@/data/store'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, isSameDay, startOfDay } from 'date-fns'
import { Check, Copy, Pencil, Trash2, CircleX, Repeat } from 'lucide-react'
import type { CalendarItem } from '@/data/calendar'
import { SOURCE_LABEL } from '@/data/calendar'
import { capitalize, fmt, fmtTime, toDTStr } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { openMenu, type MenuEntry } from '@/components/ui/overlay'
import { canToggleItem, duplicateItem, moveItem, moveItemToDay, openItem, setItemStatus } from './itemActions'
import { deleteItem } from './deleteItem'

const HOUR = 52 // px por hora
const SNAP = 15 // minutos

interface Positioned { it: CalendarItem; top: number; height: number; col: number; cols: number }

/** Reparte en columnas los items que se solapan (estilo Google Calendar). */
function layoutDay(items: CalendarItem[], day: Date): Positioned[] {
  const d0 = startOfDay(day).getTime()
  const evs = items
    .map((it) => {
      const s = Math.max(it.start.getTime(), d0)
      const e = Math.min(it.end.getTime(), d0 + 86400000)
      return { it, s, e: Math.max(e, s + 15 * 60000) }
    })
    .sort((a, b) => a.s - b.s || b.e - a.e)
  const out: Positioned[] = []
  let cluster: typeof evs = []
  let clusterEnd = 0
  const flush = () => {
    const colsEnd: number[] = []
    const assigned = cluster.map((ev) => {
      let c = colsEnd.findIndex((end) => end <= ev.s)
      if (c === -1) {
        c = colsEnd.length
        colsEnd.push(ev.e)
      } else colsEnd[c] = ev.e
      return { ev, c }
    })
    for (const { ev, c } of assigned)
      out.push({ it: ev.it, top: ((ev.s - d0) / 3600000) * HOUR, height: Math.max(18, ((ev.e - ev.s) / 3600000) * HOUR - 2), col: c, cols: colsEnd.length })
    cluster = []
  }
  for (const ev of evs) {
    if (cluster.length && ev.s >= clusterEnd) flush()
    cluster.push(ev)
    clusterEnd = Math.max(clusterEnd, ev.e)
  }
  if (cluster.length) flush()
  return out
}

export function itemMenu(it: CalendarItem): MenuEntry[] {
  const entries: MenuEntry[] = [{ label: 'Abrir / editar', icon: Pencil, onSelect: () => openItem(it) }]
  if (canToggleItem(it)) {
    entries.push(it.status === 'done'
      ? { label: 'Marcar como pendiente', icon: Repeat, onSelect: () => setItemStatus(it, 'pending') }
      : { label: 'Marcar como completado', icon: Check, onSelect: () => setItemStatus(it, 'done') })
    if (it.source !== 'task' && it.status !== 'cancelled') entries.push({ label: 'Cancelar', icon: CircleX, onSelect: () => setItemStatus(it, 'cancelled') })
  }
  entries.push({ label: 'Duplicar', icon: Copy, onSelect: () => duplicateItem(it) }, 'separator', { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteItem(it) })
  return entries
}

export function TimeGrid({ days, items, tf, onCreate }: {
  days: Date[]
  items: CalendarItem[]
  tf: '24h' | '12h'
  onCreate: (start: Date, end: Date) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const colsRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(new Date())
  const [drag, setDrag] = useState<null | { mode: 'move' | 'resize' | 'create'; it?: CalendarItem; dayIdx: number; startMin: number; endMin: number; grabOffset: number; moved: boolean }>(null)
  const dayStart = useStore((s) => s.settings.dayStartHour)
  const dayEnd = useStore((s) => s.settings.dayEndHour)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const h = now.getHours()
    scrollRef.current?.scrollTo({ top: Math.max(0, (h >= dayStart && h < dayEnd ? Math.max(dayStart, h - 2) : dayStart) * HOUR) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const allDay = items.filter((i) => i.allDay)
  const timed = items.filter((i) => !i.allDay)
  const perDay = useMemo(() => days.map((d) => layoutDay(timed.filter((i) => i.start < addDays(startOfDay(d), 1) && i.end > startOfDay(d)), d)), [days, timed])

  const pointToSlot = (clientX: number, clientY: number) => {
    const el = colsRef.current!
    const r = el.getBoundingClientRect()
    const colW = r.width / days.length
    const dayIdx = Math.max(0, Math.min(days.length - 1, Math.floor((clientX - r.left) / colW)))
    const min = ((clientY - r.top) / HOUR) * 60
    return { dayIdx, min }
  }
  const snap = (m: number) => Math.max(0, Math.min(24 * 60, Math.round(m / SNAP) * SNAP))

  const onPointerDownBg = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-item]')) return
    const { dayIdx, min } = pointToSlot(e.clientX, e.clientY)
    const s = Math.floor(min / 30) * 30
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ mode: 'create', dayIdx, startMin: s, endMin: s + 60, grabOffset: 0, moved: false })
  }
  const onPointerDownItem = (e: React.PointerEvent, it: CalendarItem, mode: 'move' | 'resize') => {
    if (e.button !== 0) return
    e.stopPropagation()
    const { dayIdx, min } = pointToSlot(e.clientX, e.clientY)
    const sMin = it.start.getHours() * 60 + it.start.getMinutes()
    const dur = Math.round((it.end.getTime() - it.start.getTime()) / 60000)
    ;(colsRef.current as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ mode, it, dayIdx, startMin: sMin, endMin: sMin + dur, grabOffset: min - sMin, moved: false })
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return
    const { dayIdx, min } = pointToSlot(e.clientX, e.clientY)
    if (drag.mode === 'create') {
      const cur = snap(min)
      const anchor = drag.startMin
      setDrag({ ...drag, endMin: Math.max(anchor + SNAP, cur), moved: true })
    } else if (drag.mode === 'move') {
      const dur = drag.endMin - drag.startMin
      const ns = Math.min(24 * 60 - dur, snap(min - drag.grabOffset))
      if (ns !== drag.startMin || dayIdx !== drag.dayIdx) setDrag({ ...drag, dayIdx, startMin: ns, endMin: ns + dur, moved: true })
    } else {
      const ne = Math.max(drag.startMin + SNAP, snap(min))
      if (ne !== drag.endMin) setDrag({ ...drag, endMin: ne, moved: true })
    }
  }
  const onPointerUp = () => {
    if (!drag) return
    const d = drag
    setDrag(null)
    const base = startOfDay(days[d.dayIdx])
    const start = new Date(base.getTime() + d.startMin * 60000)
    if (d.mode === 'create') {
      onCreate(start, new Date(base.getTime() + d.endMin * 60000))
      return
    }
    if (!d.it) return
    if (!d.moved) {
      openItem(d.it)
      return
    }
    if (d.it.source === 'exam' && d.mode === 'resize') return moveItem(d.it, d.it.start, d.endMin - d.startMin)
    moveItem(d.it, start, d.endMin - d.startMin)
  }

  const isToday = (d: Date) => isSameDay(d, now)
  const nowTop = ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Cabecera de días */}
      <div className="flex border-b border-line/70 pr-[10px]">
        <div className="w-14 shrink-0" />
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
          {days.map((d) => (
            <div key={d.toISOString()} className="flex flex-col items-center gap-0.5 border-l border-line/50 py-2.5">
              <span className={cn('text-[11px] font-medium', isToday(d) ? 'text-accent' : 'text-muted')}>{capitalize(fmt(d, days.length > 1 ? 'EEE' : 'EEEE'))}</span>
              <span className={cn('grid h-8 min-w-8 place-items-center rounded-full px-1 font-display text-[17px] font-semibold tabular', isToday(d) ? 'bg-accent text-white' : 'text-fg')}>{fmt(d, 'd')}</span>
            </div>
          ))}
        </div>
      </div>
      {/* Fila de todo el día */}
      {allDay.length > 0 && (
        <div className="flex border-b border-line/70 pr-[10px]">
          <div className="flex w-14 shrink-0 items-start justify-end pr-2 pt-1.5 text-[10.5px] text-faint">Todo el día</div>
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
            {days.map((d) => (
              <div key={d.toISOString()} className="flex min-h-[34px] flex-col gap-1 border-l border-line/50 p-1">
                {allDay.filter((i) => i.start < addDays(startOfDay(d), 1) && i.end > startOfDay(d)).map((it) => (
                  <button
                    key={it.key}
                    onClick={() => openItem(it)}
                    onContextMenu={(e) => openMenu(e, itemMenu(it))}
                    className={cn('truncate rounded-md px-1.5 py-0.5 text-left text-[11.5px] font-medium', it.status === 'done' && 'line-through opacity-60')}
                    style={{ background: `color-mix(in srgb, ${it.color} 20%, transparent)`, color: it.color }}
                  >
                    {it.source === 'task' ? '◻ ' : ''}{it.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Rejilla horaria */}
      <div ref={scrollRef} className="scrollbar-thin relative min-h-0 flex-1 overflow-y-auto" style={{ scrollbarGutter: 'stable' }}>
        <div className="relative flex" style={{ height: 24 * HOUR }}>
          <div className="relative w-14 shrink-0">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] text-faint tabular" style={{ top: h * HOUR }}>
                {h === 0 ? '' : tf === '24h' ? `${String(h).padStart(2, '0')}:00` : `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`}
              </div>
            ))}
          </div>
          <div
            ref={colsRef}
            className="relative grid flex-1 touch-pan-y select-none"
            style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}
            onPointerDown={onPointerDownBg}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => setDrag(null)}
          >
            {/* líneas */}
            <div className="pointer-events-none absolute inset-0">
              {/* horas fuera de tu jornada (Configuración → Calendario) */}
              <div className="absolute inset-x-0 top-0 bg-fg/[0.025]" style={{ height: dayStart * HOUR }} />
              <div className="absolute inset-x-0 bottom-0 bg-fg/[0.025]" style={{ top: Math.min(24, dayEnd) * HOUR }} />
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} className="absolute inset-x-0 border-t border-line/45" style={{ top: h * HOUR }}>
                  <div className="absolute inset-x-0 border-t border-dashed border-line/20" style={{ top: HOUR / 2 }} />
                </div>
              ))}
            </div>
            {days.map((d, di) => (
              <div key={d.toISOString()} className={cn('relative border-l border-line/50', isToday(d) && 'bg-accent/[0.025]')}>
                {perDay[di].map((p) => {
                  const dragging = drag?.it?.key === p.it.key && drag.moved
                  return (
                    <ItemBlock key={p.it.key} p={p} tf={tf} ghost={dragging} onDown={onPointerDownItem} />
                  )
                })}
                {drag && drag.dayIdx === di && (drag.mode === 'create' || drag.moved) && (
                  <div
                    className="pointer-events-none absolute inset-x-1 z-20 rounded-lg border-2 border-dashed px-2 py-1 text-[11px] font-semibold"
                    style={{
                      top: (drag.startMin / 60) * HOUR,
                      height: Math.max(18, ((drag.endMin - drag.startMin) / 60) * HOUR - 2),
                      borderColor: drag.it?.color ?? 'rgb(var(--accent))',
                      background: `color-mix(in srgb, ${drag.it?.color ?? 'rgb(var(--accent))'} 18%, transparent)`,
                      color: drag.it?.color ?? 'rgb(var(--accent))',
                    }}
                  >
                    {minToStr(drag.startMin, tf)} – {minToStr(drag.endMin, tf)}
                    {drag.mode === 'create' && <div className="font-medium opacity-80">Nuevo evento</div>}
                  </div>
                )}
                {isToday(d) && (
                  <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: nowTop }}>
                    <div className="relative h-[2px] bg-danger">
                      <span className="absolute -left-[5px] -top-[4px] h-[10px] w-[10px] rounded-full bg-danger" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function minToStr(m: number, tf: '24h' | '12h') {
  const d = new Date(2000, 0, 1, 0, m)
  return fmtTime(toDTStr(d), tf)
}

function ItemBlock({ p, tf, ghost, onDown }: { p: Positioned; tf: '24h' | '12h'; ghost: boolean; onDown: (e: React.PointerEvent, it: CalendarItem, mode: 'move' | 'resize') => void }) {
  const { it } = p
  const w = 100 / p.cols
  const short = p.height < 40
  const done = it.status === 'done'
  const cancelled = it.status === 'cancelled'
  const movable = !(it.source === 'workout' && it.status !== 'pending')
  return (
    <div
      data-item
      onPointerDown={(e) => movable ? onDown(e, it, 'move') : undefined}
      onClick={() => !movable && openItem(it)}
      onContextMenu={(e) => openMenu(e, itemMenu(it))}
      title={`${it.title} · ${fmtTime(it.start, tf)}–${fmtTime(it.end, tf)} · ${SOURCE_LABEL[it.source]}`}
      className={cn(
        'group absolute z-[5] cursor-pointer overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-[11.5px] leading-tight transition-[opacity,box-shadow] hover:z-30 hover:shadow-pop',
        ghost && 'opacity-30',
        cancelled && 'opacity-45',
        movable && 'active:cursor-grabbing',
      )}
      style={{
        top: p.top + 1,
        height: p.height,
        left: `calc(${p.col * w}% + 2px)`,
        width: `calc(${w}% - 4px)`,
        borderColor: it.color,
        background: done ? `color-mix(in srgb, ${it.color} 9%, rgb(var(--card)))` : `color-mix(in srgb, ${it.color} 20%, rgb(var(--card)))`,
        backgroundImage: it.source === 'exam' ? `repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, ${it.color} 14%, transparent) 6px 8px)` : undefined,
      }}
    >
      <div className={cn('truncate font-semibold', done && 'line-through decoration-1 opacity-70', cancelled && 'line-through')} style={{ color: `color-mix(in srgb, ${it.color} 35%, rgb(var(--fg)))` }}>
        {done && '✓ '}{it.title}
      </div>
      {!short && (
        <div className="truncate text-[10.5px] text-muted tabular">
          {fmtTime(it.start, tf)} – {fmtTime(it.end, tf)}{it.subtitle ? ` · ${it.subtitle}` : ''}
        </div>
      )}
      {movable && it.source !== 'task' && (
        <div onPointerDown={(e) => onDown(e, it, 'resize')} className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100">
          <div className="mx-auto mt-0.5 h-[3px] w-6 rounded-full bg-fg/40" />
        </div>
      )}
    </div>
  )
}

export { moveItemToDay }
