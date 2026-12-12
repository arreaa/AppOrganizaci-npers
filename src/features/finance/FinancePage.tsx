import { useMemo, useState } from 'react'
import { addMonths, format, startOfMonth, subMonths } from 'date-fns'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Copy, Pencil, Plus, Scale, Search, Trash2, Wallet } from 'lucide-react'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { Button, Card, CardHeader, EmptyState, Input, PageHeader, Segmented, Select, Stat } from '@/components/ui/primitives'
import { openMenu } from '@/components/ui/overlay'
import { capitalize, fmt } from '@/lib/dates'
import { cn, formatMoney, norm, sum } from '@/lib/utils'
import { deleteWithUndo } from '@/features/editors/kit'
import { toast } from 'sonner'

/** Colores fijos por categoría (siempre el mismo color para la misma categoría). */
const CAT_COLORS: Record<string, string> = {
  Comida: '#E8A45B', Transporte: '#69A8FF', Ocio: '#D98BD0', Estudios: '#8B7CFF', Gimnasio: '#65C995', Vivienda: '#F0707A',
  Suscripciones: '#3FC2BC', Ropa: '#C7B26A', Salud: '#7FB4C9', Otros: '#9298A4',
  Nómina: '#65C995', Beca: '#69A8FF', Familia: '#D98BD0', Freelance: '#8B7CFF', Ventas: '#E8A45B',
}
const colorFor = (c: string) => CAT_COLORS[c] ?? '#9298A4'

export function FinancePage() {
  const txs = useStore((s) => s.db.transactions)
  const currency = useStore((s) => s.settings.currency)
  const { openEditor } = useUI()
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const [type, setType] = useState<'all' | 'income' | 'expense'>('all')
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const ym = format(month, 'yyyy-MM')
  const money = (n: number) => formatMoney(n, currency)

  const monthTx = useMemo(() => txs.filter((t) => t.date.startsWith(ym)), [txs, ym])
  const income = sum(monthTx.filter((t) => t.type === 'income').map((t) => t.amount))
  const expense = sum(monthTx.filter((t) => t.type === 'expense').map((t) => t.amount))
  const prevYm = format(subMonths(month, 1), 'yyyy-MM')
  const prevExpense = sum(txs.filter((t) => t.date.startsWith(prevYm) && t.type === 'expense').map((t) => t.amount))
  const byCat = useMemo(() => {
    const m = new Map<string, number>()
    monthTx.filter((t) => t.type === 'expense').forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount))
    return [...m.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100, color: colorFor(name) })).sort((a, b) => b.value - a.value)
  }, [monthTx])
  const trend = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = subMonths(month, 5 - i)
    const k = format(m, 'yyyy-MM')
    const list = txs.filter((t) => t.date.startsWith(k))
    return { label: capitalize(fmt(m, 'MMM')), Ingresos: Math.round(sum(list.filter((t) => t.type === 'income').map((t) => t.amount))), Gastos: Math.round(sum(list.filter((t) => t.type === 'expense').map((t) => t.amount))) }
  }), [txs, month])
  const list = useMemo(() => {
    const nq = norm(q)
    return monthTx.filter((t) => (type === 'all' || t.type === type) && (cat === 'all' || t.category === cat) && (!nq || norm(`${t.description} ${t.category}`).includes(nq))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [monthTx, type, cat, q])
  const cats = [...new Set(monthTx.map((t) => t.category))].sort()
  const isFuture = addMonths(month, 1) > new Date()

  return (
    <>
      <PageHeader title="Finanzas" description="Ingresos y gastos personales, sin conexión a bancos." icon={Wallet}
        actions={<>
          <Button icon={ArrowUpRight} onClick={() => openEditor({ kind: 'transaction', defaults: { type: 'income' } })}>Ingreso</Button>
          <Button variant="primary" icon={Plus} onClick={() => openEditor({ kind: 'transaction', defaults: { type: 'expense' } })}>Gasto</Button>
        </>}>
        <div className="flex items-center gap-2">
          <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Mes anterior" onClick={() => setMonth(subMonths(month, 1))} />
          <span className="min-w-[150px] text-center font-display text-[17px] font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</span>
          <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Mes siguiente" disabled={isFuture} onClick={() => setMonth(addMonths(month, 1))} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Ingresos" value={money(income)} icon={ArrowUpRight} color="#65C995" />
          <Stat label="Gastos" value={money(expense)} icon={ArrowDownRight} color="#F0707A" hint={prevExpense ? `${expense > prevExpense ? '+' : ''}${Math.round(((expense - prevExpense) / prevExpense) * 100)}% respecto al mes anterior` : undefined} />
          <Stat label="Balance" value={<span className={income - expense >= 0 ? 'text-success' : 'text-danger'}>{money(income - expense)}</span>} icon={Scale} color="#8B7CFF" hint={income ? `Ahorro del ${Math.max(0, Math.round(((income - expense) / income) * 100))}%` : undefined} />
        </div>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Gastos por categoría" icon={Wallet} iconColor="#E8A45B" />
          {byCat.length === 0 ? <EmptyState compact icon={Wallet} title="Sin gastos este mes" /> : (
            <div className="flex flex-col items-center gap-4 p-5 sm:flex-row">
              <div className="relative h-[170px] w-[170px] shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={2} stroke="rgb(var(--card))" strokeWidth={2} cornerRadius={4}>
                      {byCat.map((c) => <Cell key={c.name} fill={c.color} />)}
                    </Pie>
                    <Tooltip content={({ active, payload }) => active && payload?.length ? <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop">{payload[0].name}: <b>{money(Number(payload[0].value))}</b></div> : null} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><div className="text-[15px] font-semibold tabular">{money(expense)}</div><div className="text-[10.5px] text-faint">gastado</div></div></div>
              </div>
              <ul className="flex w-full flex-col gap-2">
                {byCat.map((c) => (
                  <li key={c.name}>
                    <button onClick={() => { setCat(cat === c.name ? 'all' : c.name); setType('expense') }} className={cn('w-full rounded-lg px-1 py-0.5 text-left', cat === c.name && 'bg-elevated')}>
                      <div className="flex items-center gap-2 text-[13px]"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c.color }} /><span className="flex-1">{c.name}</span><span className="font-medium tabular">{money(c.value)}</span><span className="w-9 text-right text-[11px] text-faint tabular">{Math.round((c.value / expense) * 100)}%</span></div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Evolución" subtitle="Últimos 6 meses" icon={Scale} iconColor="#8B7CFF" />
          <div className="h-[240px] p-3 pr-5">
            <ResponsiveContainer>
              <BarChart data={trend} margin={{ top: 10, right: 0, left: -10, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgb(var(--elevated))' }} content={({ active, payload, label }) => active && payload?.length ? (
                  <div className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[12px] shadow-pop"><div className="text-muted">{label}</div>{payload.map((p) => <div key={p.name as string} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />{p.name}: <b>{money(Number(p.value))}</b></div>)}</div>) : null} />
                <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: 'rgb(var(--muted))' }}>{v}</span>} />
                <Bar dataKey="Ingresos" fill="#65C995" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="Gastos" fill="#F0707A" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/70 p-3">
          <div className="relative min-w-[180px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar movimientos…" className="h-9 pl-9" />
          </div>
          <Segmented size="sm" value={type} onChange={setType} options={[{ value: 'all', label: 'Todos' }, { value: 'income', label: 'Ingresos' }, { value: 'expense', label: 'Gastos' }]} />
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 w-auto"><option value="all">Todas las categorías</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
        </div>
        {list.length === 0 ? (
          <EmptyState icon={Wallet} title={monthTx.length ? 'Ningún movimiento coincide' : 'Sin movimientos este mes'} action={<Button variant="subtle" icon={Plus} onClick={() => openEditor({ kind: 'transaction' })}>Registrar movimiento</Button>} />
        ) : (
          <ul className="divide-y divide-line/50">
            {list.map((t) => (
              <li key={t.id} onClick={() => openEditor({ kind: 'transaction', id: t.id })}
                onContextMenu={(e) => openMenu(e, [
                  { label: 'Editar', icon: Pencil, onSelect: () => openEditor({ kind: 'transaction', id: t.id }) },
                  { label: 'Duplicar (hoy)', icon: Copy, onSelect: () => { useStore.getState().insert('transactions', { type: t.type, amount: t.amount, category: t.category, description: t.description, date: format(new Date(), 'yyyy-MM-dd') }); toast.success('Movimiento duplicado') } },
                  'separator',
                  { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('transactions', t.id, 'movimiento', { skipConfirm: true }) },
                ])}
                className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-elevated/50">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${colorFor(t.category)} 16%, transparent)`, color: colorFor(t.category) }}>
                  {t.type === 'income' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium">{t.description || t.category}</div>
                  <div className="text-[12px] text-muted">{t.category} · {capitalize(fmt(t.date, "EEE d 'de' MMM"))}</div>
                </div>
                <span className={cn('font-semibold tabular', t.type === 'income' ? 'text-success' : 'text-fg')}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
