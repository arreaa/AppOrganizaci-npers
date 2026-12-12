import { useMemo } from 'react'
import { toast } from 'sonner'
import { CalendarPlus, Copy } from 'lucide-react'
import { Button, ColorPicker, Field, Input, Select, Switch, Textarea } from '@/components/ui/primitives'
import { confirm } from '@/components/ui/overlay'
import { useStore } from '@/data/store'
import { CATEGORY_META, PALETTE } from '@/data/meta'
import { EVENT_CATEGORIES, type CalendarEvent, type EventCategory, type Recurrence, type RecurrenceFreq } from '@/data/types'
import { addMinutesStr, combine, datePart, parseDate, timePart, toDTStr } from '@/lib/dates'
import { ChipSelect, EditorModal, Row2, Row3, deleteWithUndo, useFormState } from './kit'

const WEEKDAYS = [
  { v: 1, l: 'L' }, { v: 2, l: 'M' }, { v: 3, l: 'X' }, { v: 4, l: 'J' }, { v: 5, l: 'V' }, { v: 6, l: 'S' }, { v: 0, l: 'D' },
]

export const REMINDER_OPTIONS: { v: string; l: string }[] = [
  { v: '', l: 'Sin recordatorio' },
  { v: '0', l: 'A la hora del evento' },
  { v: '5', l: '5 minutos antes' },
  { v: '10', l: '10 minutos antes' },
  { v: '15', l: '15 minutos antes' },
  { v: '30', l: '30 minutos antes' },
  { v: '60', l: '1 hora antes' },
  { v: '1440', l: '1 día antes' },
]

export function EventEditor({ id, defaults, onClose }: { id?: string; defaults?: Record<string, unknown>; onClose: () => void }) {
  const existing = useStore((s) => (id ? s.db.events.find((e) => e.id === id) : undefined))
  const defMin = useStore((s) => s.settings.defaultEventMinutes)
  const { insert, update } = useStore.getState()
  const occurrence = defaults?.occurrence as string | undefined

  const init = useMemo(() => {
    if (existing) {
      // si se abre una ocurrencia concreta, mostramos su fecha
      const date = occurrence ?? datePart(existing.start)
      return {
        title: existing.title,
        description: existing.description,
        date,
        startTime: timePart(existing.start),
        endTime: timePart(existing.end),
        endDate: occurrence ? date : datePart(existing.end),
        allDay: existing.allDay,
        category: existing.category,
        color: existing.color ?? '',
        location: existing.location ?? '',
        reminder: existing.reminderMinutes == null ? '' : String(existing.reminderMinutes),
        freq: (existing.recurrence?.freq ?? 'none') as RecurrenceFreq | 'none',
        interval: existing.recurrence?.interval ?? 1,
        byWeekday: existing.recurrence?.byWeekday ?? [parseDate(existing.start).getDay()],
        until: existing.recurrence?.until ?? '',
        notes: existing.notes,
        status: existing.status,
      }
    }
    const start = (defaults?.start as string) ?? toDTStr(roundToNextHalf(new Date()))
    const end = (defaults?.end as string) ?? addMinutesStr(start, defMin)
    return {
      title: (defaults?.title as string) ?? '',
      description: '',
      date: datePart(start),
      startTime: timePart(start),
      endTime: timePart(end),
      endDate: datePart(end),
      allDay: !!defaults?.allDay,
      category: ((defaults?.category as EventCategory) ?? 'personal') as EventCategory,
      color: '',
      location: '',
      reminder: '15',
      freq: 'none' as RecurrenceFreq | 'none',
      interval: 1,
      byWeekday: [parseDate(start).getDay()],
      until: '',
      notes: '',
      status: 'scheduled' as CalendarEvent['status'],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [f, set] = useFormState(init)
  const startStr = combine(f.date, f.allDay ? '00:00' : f.startTime)
  const endStr = combine(f.endDate || f.date, f.allDay ? '23:59' : f.endTime)
  const invalidRange = parseDate(endStr) <= parseDate(startStr)
  const canSave = f.title.trim().length > 0 && !invalidRange

  const buildRecurrence = (): Recurrence | null =>
    f.freq === 'none'
      ? null
      : { freq: f.freq, interval: Math.max(1, Number(f.interval) || 1), byWeekday: f.freq === 'weekly' ? f.byWeekday : undefined, until: f.until || null }

  const payload = (): Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'> => ({
    title: f.title.trim(),
    description: f.description,
    start: startStr,
    end: endStr,
    allDay: f.allDay,
    category: f.category,
    color: f.color || null,
    location: f.location,
    reminderMinutes: f.reminder === '' ? null : Number(f.reminder),
    recurrence: buildRecurrence(),
    exdates: existing?.exdates ?? [],
    notes: f.notes,
    status: f.status,
  })

  const save = async () => {
    if (!canSave) return
    if (existing) {
      if (existing.recurrence && occurrence) {
        const choice = await confirm({
          title: 'Evento recurrente',
          description: 'Los cambios se aplicarán a toda la serie. Si sólo quieres cambiar este día, usa "Solo esta ocurrencia".',
          confirmLabel: 'Toda la serie',
          tone: 'primary',
        })
        if (!choice) return
        // conserva la fecha de inicio original de la serie, aplicando el cambio de horario
        const p = payload()
        const origDate = datePart(existing.start)
        const days = (parseDate(endStr).getTime() - parseDate(startStr).getTime()) / 60000
        p.start = combine(origDate, f.allDay ? '00:00' : f.startTime)
        p.end = addMinutesStr(p.start, days)
        update('events', existing.id, p)
      } else update('events', existing.id, payload())
      toast.success('Evento actualizado')
    } else {
      insert('events', payload())
      toast.success('Evento creado', { description: f.title })
    }
    onClose()
  }

  const saveOnlyOccurrence = () => {
    if (!existing || !occurrence || !canSave) return
    update('events', existing.id, { exdates: [...existing.exdates, occurrence] })
    insert('events', { ...payload(), recurrence: null, exdates: [] })
    toast.success('Ocurrencia actualizada')
    onClose()
  }

  const duplicate = () => {
    if (!existing) return
    insert('events', { ...payload(), title: `${f.title} (copia)` })
    toast.success('Evento duplicado')
    onClose()
  }

  const remove = async () => {
    if (!existing) return
    if (existing.recurrence && occurrence) {
      const onlyThis = await confirm({
        title: '¿Qué quieres eliminar?',
        description: 'Puedes eliminar sólo esta ocurrencia o cancelar y eliminar toda la serie con el botón "Eliminar serie".',
        confirmLabel: 'Solo esta ocurrencia',
      })
      if (onlyThis) {
        update('events', existing.id, { exdates: [...existing.exdates, occurrence] })
        toast.success('Ocurrencia eliminada')
        onClose()
      }
      return
    }
    if (await deleteWithUndo('events', existing.id, 'evento')) onClose()
  }

  return (
    <EditorModal
      open
      onClose={onClose}
      title={existing ? 'Editar evento' : 'Nuevo evento'}
      icon={CalendarPlus}
      onSave={save}
      canSave={canSave}
      onDelete={existing ? remove : undefined}
      extra={
        existing && (
          <>
            {existing.recurrence && occurrence && (
              <>
                <Button variant="ghost" onClick={async () => (await deleteWithUndo('events', existing.id, 'serie de eventos')) && onClose()}>
                  Eliminar serie
                </Button>
                <Button variant="outline" onClick={saveOnlyOccurrence} disabled={!canSave}>
                  Solo esta ocurrencia
                </Button>
              </>
            )}
            <Button variant="ghost" icon={Copy} onClick={duplicate}>
              Duplicar
            </Button>
          </>
        )
      }
      size="lg"
    >
      <Input autoFocus placeholder="Nombre del evento" value={f.title} onChange={(e) => set('title', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Categoría">
        <ChipSelect value={f.category} onChange={(v) => set('category', v)} options={EVENT_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_META[c].label, color: CATEGORY_META[c].color }))} />
      </Field>
      <div className="flex items-center justify-between rounded-xl border border-line/70 bg-bg2/60 px-3 py-2.5">
        <span className="text-[13px] font-medium">Todo el día</span>
        <Switch checked={f.allDay} onChange={(v) => set('allDay', v)} label="Todo el día" />
      </div>
      <Row3>
        <Field label="Fecha">
          <Input type="date" value={f.date} onChange={(e) => {
            const old = f.date
            set('date', e.target.value)
            if (f.endDate === old) set('endDate', e.target.value)
          }} />
        </Field>
        {!f.allDay && (
          <>
            <Field label="Inicio">
              <Input type="time" value={f.startTime} onChange={(e) => {
                const dur = (parseDate(endStr).getTime() - parseDate(startStr).getTime()) / 60000
                set('startTime', e.target.value)
                const ne = addMinutesStr(combine(f.date, e.target.value), dur > 0 ? dur : defMin)
                set('endTime', timePart(ne))
                set('endDate', datePart(ne))
              }} />
            </Field>
            <Field label="Fin" error={invalidRange ? 'Debe ser posterior al inicio' : undefined}>
              <Input type="time" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} />
            </Field>
          </>
        )}
      </Row3>
      <Row2>
        <Field label="Ubicación (opcional)">
          <Input placeholder="Aula, gimnasio, dirección…" value={f.location} onChange={(e) => set('location', e.target.value)} />
        </Field>
        <Field label="Recordatorio">
          <Select value={f.reminder} onChange={(e) => set('reminder', e.target.value)}>
            {REMINDER_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </Select>
        </Field>
      </Row2>
      <div className="rounded-xl border border-line/70 bg-bg2/40 p-3">
        <Row2>
          <Field label="Repetición">
            <Select value={f.freq} onChange={(e) => set('freq', e.target.value as RecurrenceFreq | 'none')}>
              <option value="none">No se repite</option>
              <option value="daily">Cada día</option>
              <option value="weekly">Cada semana</option>
              <option value="monthly">Cada mes</option>
              <option value="yearly">Cada año</option>
            </Select>
          </Field>
          {f.freq !== 'none' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cada">
                <Input type="number" min={1} value={f.interval} onChange={(e) => set('interval', Number(e.target.value))} />
              </Field>
              <Field label="Hasta (opcional)">
                <Input type="date" value={f.until ?? ''} onChange={(e) => set('until', e.target.value)} />
              </Field>
            </div>
          )}
        </Row2>
        {f.freq === 'weekly' && (
          <div className="mt-3 flex gap-1.5">
            {WEEKDAYS.map((d) => {
              const on = f.byWeekday.includes(d.v)
              return (
                <button
                  key={d.v}
                  type="button"
                  onClick={() => set('byWeekday', on ? f.byWeekday.filter((x) => x !== d.v) : [...f.byWeekday, d.v])}
                  className={`grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold transition-colors ${on ? 'bg-accent text-white' : 'border border-line text-muted hover:text-fg'}`}
                >
                  {d.l}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <Field label="Descripción">
        <Textarea rows={2} placeholder="¿De qué trata?" value={f.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <Row2>
        <Field label="Color (opcional, sustituye al de la categoría)">
          <ColorPicker value={f.color || CATEGORY_META[f.category].color} onChange={(c) => set('color', c)} colors={PALETTE} />
        </Field>
        {existing && (
          <Field label="Estado">
            <Select value={f.status} onChange={(e) => set('status', e.target.value as CalendarEvent['status'])}>
              <option value="scheduled">Pendiente</option>
              <option value="done">Completado</option>
              <option value="cancelled">Cancelado</option>
            </Select>
          </Field>
        )}
      </Row2>
      <Field label="Notas">
        <Textarea rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
    </EditorModal>
  )
}

export function roundToNextHalf(d: Date) {
  const x = new Date(d)
  x.setSeconds(0, 0)
  const m = x.getMinutes()
  x.setMinutes(m < 30 ? 30 : 60)
  return x
}
