import { useMemo, useState } from 'react'
import { addDays, differenceInCalendarDays, endOfMonth, startOfDay, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, CheckSquare, ChartNoAxesColumn, Clock, Dumbbell, Heart, ListChecks, Minus } from 'lucide-react'
import { useStore } from '@/data/store'
import { Card, CardHeader, EmptyState, Input, PageHeader, Segmented } from '@/components/ui/primitives'
import type { DB } from '@/data/types'
import { buildCalendarItems } from '@/data/calendar'
import { completedWorkouts, habitLogsInRange, studyMinutes, tasksCompleted, timeDistribution } from '@/data/selectors'
import { capitalize, fmt, parseDate, toDateStr } from '@/lib/dates'
import { cn, formatHours, sum } from '@/lib/utils'

type Preset = 'week' | 'lastweek' | 'month' | 'lastmonth' | '90d' | 'custom'

function personalMinutes(db: DB, from: Date, to: Date) {
  const now = new Date()
  return sum(buildCalendarItems(db, from, to, { includeTasks: false })
    .filter((i) => ['personal', 'rest', 'other'].includes(i.category) && i.status !== 'cancelled' && !i.allDay && i.start < now)
    .map((i) => (Math.min(i.end.getTime(), to.getTime()) - Math.max(i.start.getTime(), from.getTime())) / 60000))
}

function metrics(db: DB, from: Date, to: Date) {
  return {
    study: studyMinutes(db, from, to),
    workouts: completedWorkouts(db, from, to).length,
    tasks: tasksCompleted(db, from, to).length,
    habits: habitLogsInRange(db, from, to).length,
    personal: personalMinutes(db, from, to),
  }
}

export function AnalyticsPage() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const [preset, setPreset] = useState<Preset>('week')
  const [custom, setCustom] = useState({ from: toDateStr(subDays(new Date(), 13)), to: toDateStr(new Date()) })

  const range = useMemo(() => {
    const now = new Date()
    const today = startOfDay(now)
    switch (preset) {
      case 'week': { const f = startOfWeek(now, { weekStartsOn: ws }); return { from: f, to: addDays(f, 7), label: 'Esta semana' } }
      case 'lastweek': { const f = startOfWeek(subWeeks(now, 1), { weekStartsOn: ws }); return { from: f, to: addDays(f, 7), label: 'Semana pasada' } }
      case 'month': return { from: startOfMonth(now), to: addDays(endOfMonth(now), 1), label: capitalize(fmt(now, 'MMMM')) }
      case 'lastmonth': { const m = subMonths(now, 1); return { from: startOfMonth(m), to: addDays(endOfMonth(m), 1), label: capitalize(fmt(m, 'MMMM')) } }
      case '90d': return { from: subDays(today, 89), to: addDays(today, 1), label: 'Últimos 90 días' }
      case 'custom': { const f = parseDate(custom.from); const t = addDays(parseDate(custom.to), 1); return { from: f, to: t > f ? t : addDays(f, 1), label: 'Personalizado' } }
    }
  }, [preset, custom, ws])

  const data = useMemo(() => {
    const len = Math.max(1, differenceInCalendarDays(range.to, range.from))
    const prevFrom = subDays(range.from, len)
    const cur = metrics(db, range.from, range.to)
    const prev = metrics(db, prevFrom, range.from)
    // series: diarias si ≤ 31 días, semanales si no
    const daily = len <= 31
    const buckets: { label: string; from: Date; to: Date }[] = []
    if (daily) for (let i = 0; i < len; i++) { const d = addDays(range.from, i); buckets.push({ label: len <= 7 ? capitalize(fmt(d, 'EEE')) : fmt(d, 'd'), from: d, to: addDays(d, 1) }) }
    else { let s = startOfWeek(range.from, { weekStartsOn: ws }); while (s < range.to) { buckets.push({ label: fmt(s, 'd MMM'), from: s, to: addDays(s, 7) }); s = addDays(s, 7) } }
    const series = buckets.map((b) => {
      const m = metrics(db, b.from, b.to)
      return { label: b.label, study: +(m.study / 60).toFixed(1), workouts: m.workouts, tasks: m.tasks, habits: m.habits }
    })
    const dist = timeDistribution(db, range.from, range.to).filter((d) => d.minutes > 0)
    return { cur, prev, series, daily, dist, len }
  }, [db, range, ws])

  const hasAny = data.cur.study + data.cur.workouts + data.cur.tasks + data.cur.habits + data.cur.personal > 0
  const KPIS = [
    { key: 'study', label: 'Horas de estudio', icon: Clock, color: '#69A8FF', fmt: (v: number) => formatHours(v) },
    { key: 'workouts', label: 'Entrenamientos', icon: Dumbbell, color: '#65C995', fmt: (v: number) => String(v) },
    { key: 'tasks', label: 'Tareas completadas', icon: CheckSquare, color: '#E8A45B', fmt: (v: number) => String(v) },
    { key: 'habits', label: 'Hábitos registrados', icon: ListChecks, color: '#D98BD0', fmt: (v: number) => String(v) },
    { key: 'personal', label: 'Tiempo personal', icon: Heart, color: '#3FC2BC', fmt: (v: number) => formatHours(v) },
  ] as const

  return (
    <>
      <PageHeader title="Estadísticas" description="Todo sale de la actividad que has registrado. Sin cifras inventadas." icon={ChartNoAxesColumn}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <Segmented size="sm" value={preset} onChange={setPreset} options={[
              { value: 'week', label: 'Esta semana' }, { value: 'lastweek', label: 'Semana pasada' }, { value: 'month', label: 'Este mes' },
              { value: 'lastmonth', label: 'Mes pasado' }, { value: '90d', label: '90 días' }, { value: 'custom', label: 'Personalizado' },
            ]} />
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-2">
              <Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="h-8 w-auto" />
              <span className="text-muted">→</span>
              <Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="h-8 w-auto" />
            </div>
          )}
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {KPIS.map((k) => {
          const v = data.cur[k.key]
          const p = data.prev[k.key]
          const delta = p ? Math.round(((v - p) / p) * 100) : null
          return (
            <Card key={k.key} className="p-4">
              <div className="flex items-center justify-between"><span className="text-[12.5px] font-medium text-muted">{k.label}</span><k.icon size={16} style={{ color: k.color }} /></div>
              <div className="mt-2 font-display text-[26px] font-semibold leading-none tabular">{k.fmt(v)}</div>
              <div className="mt-2 flex items-center gap-1 text-[11.5px] text-muted">
                {delta == null ? <span>Sin datos del periodo anterior</span> : (
                  <>
                    <span className={cn('flex items-center font-semibold', delta > 0 ? 'text-success' : delta < 0 ? 'text-warning' : 'text-muted')}>
                      {delta > 0 ? <ArrowUpRight size={13} /> : delta < 0 ? <ArrowDownRight size={13} /> : <Minus size={13} />}{Math.abs(delta)}%
                    </span>
                    <span>vs. periodo anterior ({k.fmt(p)})</span>
                  </>
                )}
              </div>
            </Card>
          )
        })}
      </div>

      {!hasAny ? (
        <Card className="mt-4"><EmptyState icon={ChartNoAxesColumn} title="No hay actividad registrada en este periodo" description="Completa sesiones de estudio, entrenamientos, tareas o hábitos y aquí verás tu evolución." /></Card>
      ) : (
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader title={`Evolución ${data.daily ? 'diaria' : 'semanal'}`} subtitle={`${range.label} · ${fmt(range.from, 'd MMM')} – ${fmt(addDays(range.to, -1), 'd MMM')}`} icon={ChartNoAxesColumn} />
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 p-4 sm:grid-cols-2">
              {([['study', 'Horas de estudio', '#69A8FF', ' h'], ['workouts', 'Entrenamientos', '#65C995', ''], ['tasks', 'Tareas completadas', '#E8A45B', ''], ['habits', 'Hábitos registrados', '#D98BD0', '']] as const).map(([key, label, color, unit]) => (
                <div key={key}>
                  <div className="flex items-baseline justify-between px-1"><span className="text-[12.5px] font-medium">{label}</span><span className="text-[11.5px] text-muted tabular">total {key === 'study' ? formatHours(data.cur.study) : data.cur[key]}</span></div>
                  <div className="h-[120px]">
                    <ResponsiveContainer>
                      <BarChart data={data.series} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <XAxis dataKey="label" tick={{ fill: 'rgb(var(--faint))', fontSize: 10 }} axisLine={false} tickLine={false} interval={data.series.length > 14 ? Math.ceil(data.series.length / 8) : 0} />
                        <Tooltip cursor={{ fill: 'rgb(var(--elevated))' }} content={({ active, payload, label: l }) => active && payload?.length ? <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop"><span className="text-muted">{l}: </span><b>{String(payload[0].value).replace('.', ',')}{unit}</b></div> : null} />
                        <Bar dataKey={key} fill={color} radius={[3, 3, 0, 0]} maxBarSize={24} minPointSize={2} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title="¿En qué se fue el tiempo?" subtitle="Tiempo agendado (eventos, sesiones y entrenamientos)" icon={Clock} iconColor="#E8A45B" />
            {data.dist.length === 0 ? <EmptyState compact icon={Clock} title="Sin tiempo agendado" /> : (
              <div className="flex flex-col items-center gap-4 p-5">
                <div className="h-[180px] w-[180px]">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={data.dist} dataKey="minutes" nameKey="label" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="rgb(var(--card))" strokeWidth={2} cornerRadius={4}>
                        {data.dist.map((d) => <Cell key={d.key} fill={d.color} />)}
                      </Pie>
                      <Tooltip content={({ active, payload }) => active && payload?.length ? <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop">{payload[0].name}: <b>{formatHours(Number(payload[0].value))}</b></div> : null} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex w-full flex-col gap-2">
                  {data.dist.map((d) => {
                    const tot = sum(data.dist.map((x) => x.minutes))
                    return (
                      <li key={d.key} className="text-[13px]">
                        <div className="mb-1 flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: d.color }} /><span className="flex-1">{d.label}</span><span className="font-medium tabular">{formatHours(d.minutes)}</span><span className="w-9 text-right text-[11px] text-faint tabular">{Math.round((d.minutes / tot) * 100)}%</span></div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}
      <WeekComparison />
    </>
  )
}

function WeekComparison() {
  const db = useStore((s) => s.db)
  const ws = useStore((s) => s.settings.weekStartsOn)
  const weeks = useMemo(() => Array.from({ length: 4 }, (_, i) => {
    const f = startOfWeek(subWeeks(new Date(), i), { weekStartsOn: ws })
    return { label: i === 0 ? 'Esta semana' : i === 1 ? 'Semana pasada' : `Semana del ${fmt(f, 'd MMM')}`, ...metrics(db, f, addDays(f, 7)) }
  }), [db, ws])
  const max = { study: Math.max(1, ...weeks.map((w) => w.study)), workouts: Math.max(1, ...weeks.map((w) => w.workouts)), tasks: Math.max(1, ...weeks.map((w) => w.tasks)), habits: Math.max(1, ...weeks.map((w) => w.habits)) }
  return (
    <Card className="mt-4">
      <CardHeader title="Comparativa entre semanas" subtitle="Las 4 últimas semanas" icon={ChartNoAxesColumn} />
      <div className="overflow-x-auto p-3">
        <table className="w-full min-w-[560px] text-[13px]">
          <thead><tr className="text-left text-[11.5px] text-muted"><th className="px-2 pb-2 font-medium">Semana</th><th className="px-2 pb-2 font-medium">Estudio</th><th className="px-2 pb-2 font-medium">Entrenos</th><th className="px-2 pb-2 font-medium">Tareas</th><th className="px-2 pb-2 font-medium">Hábitos</th></tr></thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.label} className="border-t border-line/50">
                <td className="px-2 py-2.5 font-medium">{w.label}</td>
                {([['study', '#69A8FF'], ['workouts', '#65C995'], ['tasks', '#E8A45B'], ['habits', '#D98BD0']] as const).map(([k, c]) => (
                  <td key={k} className="px-2 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-12 tabular">{k === 'study' ? formatHours(w.study) : w[k]}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/50"><span className="block h-full rounded-full" style={{ width: `${(w[k] / max[k]) * 100}%`, background: c }} /></span>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
