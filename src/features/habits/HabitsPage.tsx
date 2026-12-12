import { useMemo, useState } from 'react'
import { addDays, eachDayOfInterval, endOfMonth, isSameMonth, startOfMonth, startOfWeek, subDays, addMonths, subMonths } from 'date-fns'
import { motion } from 'framer-motion'
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Flame, ListChecks, Moon, MoreHorizontal, Pencil, Plus, Trash2, Leaf } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Ring, Stat } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import type { Habit } from '@/data/types'
import { capitalize, fmt, toDateStr, weekDays } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { HabitIcon } from '@/features/editors/Editors'
import { deleteWithUndo } from '@/features/editors/kit'
import { toggleHabitLog } from '@/features/dashboard/widgets'
import { completionRate, currentStreak, isScheduledOn, logsByHabit, weekDoneCount } from './logic'

const FREQ_LABEL = (h: Habit) =>
  h.frequency.type === 'daily' ? 'Cada día'
    : h.frequency.type === 'weekdays' ? ['D', 'L', 'M', 'X', 'J', 'V', 'S'].filter((_, i) => (h.frequency as { days: number[] }).days.includes(i)).join(' · ')
      : `${h.frequency.count} veces por semana`

export function HabitsPage() {
  const habits = useStore((s) => s.db.habits)
  const logs = useStore((s) => s.db.habitLogs)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const { openEditor } = useUI()
  const [showArchived, setShowArchived] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const byHabit = useMemo(() => logsByHabit(logs), [logs])
  const active = habits.filter((h) => !h.archived).sort((a, b) => a.order - b.order)
  const archived = habits.filter((h) => h.archived)
  const today = new Date()
  const ds = toDateStr(today)
  const days = weekDays(today, ws)
  const last30 = eachDayOfInterval({ start: subDays(today, 29), end: today })

  const dueToday = active.filter((h) => isScheduledOn(h, today))
  const doneToday = dueToday.filter((h) => byHabit.get(h.id)?.get(ds)?.status === 'done').length
  const avg30 = active.length ? Math.round(active.reduce((a, h) => a + completionRate(h, byHabit.get(h.id), last30), 0) / active.length) : 0
  const bestStreak = Math.max(0, ...active.map((h) => currentStreak(h, byHabit.get(h.id), today)))
  const sel = active.find((h) => h.id === selected) ?? active[0]

  const cycle = (h: Habit, date: string) => {
    const cur = byHabit.get(h.id)?.get(date)?.status
    toggleHabitLog(h.id, date, cur === undefined ? 'done' : cur === 'done' ? 'rest' : null)
  }
  const move = (h: Habit, dir: -1 | 1) => {
    const i = active.findIndex((x) => x.id === h.id)
    const j = i + dir
    if (j < 0 || j >= active.length) return
    const { update } = useStore.getState()
    update('habits', active[i].id, { order: active[j].order })
    update('habits', active[j].id, { order: active[i].order })
  }

  return (
    <>
      <PageHeader title="Hábitos" description="Constancia sin presión: los días de descanso también cuentan." icon={ListChecks}
        actions={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'habit' })}>Hábito</Button>}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="flex items-center gap-4 p-4">
            <Ring value={dueToday.length ? (doneToday / dueToday.length) * 100 : 0} size={58} stroke={6} color="#D98BD0"><span className="text-[13px] font-semibold tabular">{doneToday}/{dueToday.length}</span></Ring>
            <div><div className="text-[12.5px] text-muted">Hoy</div><div className="text-[15px] font-semibold">{doneToday === dueToday.length && dueToday.length ? '¡Todo hecho!' : 'En marcha'}</div></div>
          </Card>
          <Stat label="Cumplimiento 30 días" value={`${avg30}%`} icon={Check} color="#65C995" hint="Media de tus hábitos activos" />
          <Stat label="Mejor racha actual" value={`${bestStreak} ${bestStreak === 1 ? 'día' : 'días'}`} icon={Flame} color="#E8A45B" hint="Los descansos no la rompen" />
          <Stat label="Hábitos activos" value={active.length} icon={ListChecks} color="#8B7CFF" hint={archived.length ? `${archived.length} archivados` : undefined} />
        </div>
      </PageHeader>

      {!active.length ? (
        <Card><EmptyState icon={Leaf} title="Empieza con un hábito pequeño" description="Leer 10 minutos, ordenar la mesa, salir a caminar… Lo importante es que sea fácil de mantener." action={<Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'habit' })}>Crear hábito</Button>} /></Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
              <span className="flex-1 text-[13px] font-semibold">Esta semana</span>
              <div className="hidden gap-1 sm:flex">
                {days.map((d) => <span key={d.toISOString()} className={cn('w-9 text-center text-[11px] font-medium', toDateStr(d) === ds ? 'text-accent' : 'text-muted')}>{capitalize(fmt(d, 'EEEEEE'))}<br /><span className="tabular">{fmt(d, 'd')}</span></span>)}
              </div>
              <span className="w-[76px]" />
            </div>
            <ul className="divide-y divide-line/50">
              {active.map((h, i) => {
                const hl = byHabit.get(h.id)
                const streak = currentStreak(h, hl, today)
                const weekly = h.frequency.type === 'times_per_week' ? weekDoneCount(h, hl, today, ws) : null
                return (
                  <motion.li key={h.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}
                    onClick={() => setSelected(h.id)}
                    onContextMenu={(e) => openMenu(e, habitMenu(h, move))}
                    className={cn('flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 transition-colors sm:flex-nowrap', sel?.id === h.id ? 'bg-elevated/50' : 'hover:bg-elevated/30')}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${h.color} 16%, transparent)`, color: h.color }}><HabitIcon name={h.icon} size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-semibold">{h.name}</div>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                        <span>{FREQ_LABEL(h)}</span>
                        {weekly != null && <Badge color={weekly >= (h.frequency as { count: number }).count ? '#65C995' : '#9298A4'}>{weekly}/{(h.frequency as { count: number }).count} esta semana</Badge>}
                        {streak > 0 && <span className="flex items-center gap-1 text-warning"><Flame size={12} />{streak}</span>}
                      </div>
                    </div>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      {days.map((d) => {
                        const k = toDateStr(d)
                        const st = hl?.get(k)?.status
                        const future = d > today
                        const sched = isScheduledOn(h, d)
                        return (
                          <button key={k} disabled={future} onClick={() => cycle(h, k)}
                            title={`${capitalize(fmt(d, 'EEEE d'))}: ${st === 'done' ? 'hecho' : st === 'rest' ? 'descanso' : sched ? 'pendiente' : 'no toca'} · pulsa para cambiar`}
                            className={cn('grid h-9 w-9 place-items-center rounded-xl border transition-all active:scale-90 disabled:opacity-30', st ? 'border-transparent' : sched ? 'border-line' : 'border-dashed border-line/50', k === ds && !st && 'border-accent/50')}
                            style={st === 'done' ? { background: h.color, color: '#101114' } : st === 'rest' ? { background: 'rgb(var(--info) / 0.15)', color: 'rgb(var(--info))' } : undefined}>
                            {st === 'done' ? <Check size={16} strokeWidth={3} /> : st === 'rest' ? <Moon size={14} /> : <span className="text-[10px] text-faint sm:hidden">{fmt(d, 'EEEEE').toUpperCase()}</span>}
                          </button>
                        )
                      })}
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); openMenu(e, habitMenu(h, move)) }} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-elevated" aria-label="Opciones"><MoreHorizontal size={16} /></button>
                  </motion.li>
                )
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-4 border-t border-line/70 px-4 py-2.5 text-[11.5px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-success" />Hecho</span>
              <span className="flex items-center gap-1.5"><Moon size={12} className="text-info" />Descanso consciente (no rompe la racha)</span>
              <span>Pulsa un día para alternar: hecho → descanso → vacío</span>
            </div>
          </Card>
          {sel && <HabitDetail habit={sel} />}
        </div>
      )}

      {archived.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowArchived((v) => !v)} className="mb-2 text-[13px] font-medium text-muted hover:text-fg">{showArchived ? 'Ocultar' : 'Ver'} archivados ({archived.length})</button>
          {showArchived && (
            <Card><ul className="divide-y divide-line/50">{archived.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg opacity-60" style={{ color: h.color }}><HabitIcon name={h.icon} size={16} /></span>
                <span className="flex-1 text-[13.5px] text-muted">{h.name}</span>
                <Button size="sm" variant="ghost" icon={ArchiveRestore} onClick={() => useStore.getState().update('habits', h.id, { archived: false })}>Recuperar</Button>
              </li>
            ))}</ul></Card>
          )}
        </div>
      )}
    </>
  )
}

function habitMenu(h: Habit, move: (h: Habit, d: -1 | 1) => void) {
  const { openEditor } = useUI.getState()
  const today = toDateStr(new Date())
  return [
    { label: 'Marcar hoy como hecho', icon: Check, onSelect: () => toggleHabitLog(h.id, today, 'done') },
    { label: 'Hoy es día de descanso', icon: Moon, onSelect: () => toggleHabitLog(h.id, today, 'rest') },
    'separator' as const,
    { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'habit', id: h.id }) },
    { label: 'Subir', icon: ArrowUp, onSelect: () => move(h, -1) },
    { label: 'Bajar', icon: ArrowDown, onSelect: () => move(h, 1) },
    { label: 'Archivar (pausar)', icon: Archive, onSelect: () => useStore.getState().update('habits', h.id, { archived: true }) },
    'separator' as const,
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('habits', h.id, 'hábito', { description: 'Se borrará su historial. Si sólo quieres pausarlo, archívalo.' }) },
  ]
}

function HabitDetail({ habit: h }: { habit: Habit }) {
  const logs = useStore((s) => s.db.habitLogs)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const hl = useMemo(() => logsByHabit(logs).get(h.id), [logs, h.id])
  const today = new Date()
  const start = startOfWeek(month, { weekStartsOn: ws })
  const cells = eachDayOfInterval({ start, end: addDays(start, 41) })
  const monthDays = eachDayOfInterval({ start: month, end: endOfMonth(month) < today ? endOfMonth(month) : today })
  const rate = monthDays.length && month <= today ? completionRate(h, hl, monthDays) : 0
  const doneMonth = monthDays.filter((d) => hl?.get(toDateStr(d))?.status === 'done').length
  const restMonth = monthDays.filter((d) => hl?.get(toDateStr(d))?.status === 'rest').length
  // heatmap 18 semanas
  const hmStart = startOfWeek(subDays(today, 7 * 17), { weekStartsOn: ws })
  const hm = eachDayOfInterval({ start: hmStart, end: addDays(hmStart, 18 * 7 - 1) })
  return (
    <Card className="xl:sticky xl:top-4 xl:self-start">
      <CardHeader title={h.name} subtitle="Calendario de cumplimiento" icon={ListChecks} iconColor={h.color} />
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</span>
          <div className="flex">
            <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Mes anterior" onClick={() => setMonth(subMonths(month, 1))} />
            <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Mes siguiente" disabled={addMonths(month, 1) > today} onClick={() => setMonth(addMonths(month, 1))} />
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {weekDays(month, ws).map((d) => <span key={d.toISOString()} className="text-[10.5px] text-faint">{fmt(d, 'EEEEE').toUpperCase()}</span>)}
          {cells.map((d) => {
            const k = toDateStr(d)
            const st = hl?.get(k)?.status
            const inM = isSameMonth(d, month)
            const future = d > today
            return (
              <button key={k} disabled={future || !inM}
                onClick={() => { const cur = st; toggleHabitLog(h.id, k, cur === undefined ? 'done' : cur === 'done' ? 'rest' : null) }}
                className={cn('grid aspect-square place-items-center rounded-lg text-[11.5px] tabular transition-transform active:scale-90', !inM && 'opacity-0', future && 'opacity-30', !st && inM && (isScheduledOn(h, d) ? 'bg-line/40 text-muted' : 'text-faint'))}
                style={st === 'done' ? { background: h.color, color: '#101114', fontWeight: 600 } : st === 'rest' ? { background: 'rgb(var(--info) / 0.18)', color: 'rgb(var(--info))' } : undefined}>
                {fmt(d, 'd')}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[[`${rate}%`, 'cumplimiento'], [doneMonth, 'días hechos'], [restMonth, 'descansos']].map(([v, l]) => (
            <div key={l as string} className="rounded-xl border border-line/60 bg-bg2/60 py-2"><div className="font-display text-[17px] font-semibold tabular">{v}</div><div className="text-[10.5px] text-muted">{l}</div></div>
          ))}
        </div>
        <div>
          <div className="mb-2 text-[12px] text-muted">Últimas 18 semanas</div>
          <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
            {hm.map((d) => {
              const st = hl?.get(toDateStr(d))?.status
              return <span key={d.toISOString()} title={`${fmt(d, 'd MMM')}: ${st === 'done' ? 'hecho' : st === 'rest' ? 'descanso' : '—'}`} className="aspect-square rounded-[3px]"
                style={{ background: d > today ? 'transparent' : st === 'done' ? h.color : st === 'rest' ? 'rgb(var(--info) / 0.35)' : 'rgb(var(--line) / 0.55)' }} />
            })}
          </div>
        </div>
        {h.reminderTime && <p className="text-[12px] text-muted">Recordatorio diario a las {h.reminderTime} (dentro de LIFE OS).</p>}
      </div>
    </Card>
  )
}
