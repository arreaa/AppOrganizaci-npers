import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Dumbbell, Layers, Search, Plus, Check } from 'lucide-react'
import { Field, Input, Select, Textarea, Badge } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/overlay'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import { EQUIPMENT_META, EXERCISE_TYPE_META, MUSCLE_META } from '@/data/meta'
import { MUSCLE_GROUPS, type Equipment, type ExerciseType, type MuscleGroup } from '@/data/types'
import { cn, norm } from '@/lib/utils'
import { EditorModal, Row2, deleteWithUndo, useFormState } from '@/features/editors/kit'
import { EXTRA_EDITORS } from '@/features/editors/extraEditors'
import { confirm } from '@/components/ui/overlay'

type P = { id?: string; defaults?: Record<string, unknown>; onClose: () => void }

export function ExerciseEditor({ id, defaults, onClose }: P) {
  const ex = useStore((s) => (id ? s.db.exercises.find((x) => x.id === id) : undefined))
  const usedInHistory = useStore((s) => (id ? s.db.workoutSetLogs.some((l) => l.exerciseId === id) : false))
  const { insert, update } = useStore.getState()
  const [f, set] = useFormState({
    name: ex?.name ?? (defaults?.name as string) ?? '',
    muscleGroup: (ex?.muscleGroup ?? (defaults?.muscleGroup as MuscleGroup) ?? 'chest') as MuscleGroup,
    secondaryMuscles: ex?.secondaryMuscles ?? ([] as MuscleGroup[]),
    type: (ex?.type ?? 'compound') as ExerciseType,
    equipment: (ex?.equipment ?? 'barbell') as Equipment,
    description: ex?.description ?? '',
    notes: ex?.notes ?? '',
  })
  const canSave = f.name.trim().length > 0
  const save = () => {
    if (!canSave) return
    const data = { ...f, name: f.name.trim(), secondaryMuscles: f.secondaryMuscles.filter((m) => m !== f.muscleGroup) }
    if (ex) update('exercises', ex.id, data)
    else {
      const row = insert('exercises', { ...data, custom: true })
      ;(defaults?.onCreated as ((id: string) => void) | undefined)?.(row.id)
    }
    toast.success(ex ? 'Ejercicio actualizado' : 'Ejercicio creado')
    onClose()
  }
  const remove = async () => {
    if (!ex) return
    if (usedInHistory) {
      const ok = await confirm({ title: 'Archivar ejercicio', description: 'Este ejercicio aparece en tu historial. Se archivará para conservar tus registros y dejará de mostrarse en la biblioteca.', confirmLabel: 'Archivar', tone: 'primary' })
      if (ok) {
        update('exercises', ex.id, { archived: true })
        toast.success('Ejercicio archivado')
        onClose()
      }
      return
    }
    if (await deleteWithUndo('exercises', ex.id, 'ejercicio', { description: 'También se quitará de las rutinas que lo usan.' })) onClose()
  }
  return (
    <EditorModal open onClose={onClose} title={ex ? 'Editar ejercicio' : 'Nuevo ejercicio'} icon={Dumbbell} onSave={save} canSave={canSave} onDelete={ex ? remove : undefined}>
      <Input autoFocus placeholder="Nombre del ejercicio" value={f.name} onChange={(e) => set('name', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Row2>
        <Field label="Grupo muscular principal">
          <Select value={f.muscleGroup} onChange={(e) => set('muscleGroup', e.target.value as MuscleGroup)}>
            {MUSCLE_GROUPS.map((m) => <option key={m} value={m}>{MUSCLE_META[m].label}</option>)}
          </Select>
        </Field>
        <Field label="Tipo">
          <Select value={f.type} onChange={(e) => set('type', e.target.value as ExerciseType)}>
            {(Object.keys(EXERCISE_TYPE_META) as ExerciseType[]).map((t) => <option key={t} value={t}>{EXERCISE_TYPE_META[t]}</option>)}
          </Select>
        </Field>
      </Row2>
      <Field label="Músculos secundarios">
        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_GROUPS.filter((m) => m !== f.muscleGroup).map((m) => {
            const on = f.secondaryMuscles.includes(m)
            return <button key={m} type="button" onClick={() => set('secondaryMuscles', on ? f.secondaryMuscles.filter((x) => x !== m) : [...f.secondaryMuscles, m])} className={cn('h-8 rounded-lg border px-2.5 text-[12.5px] font-medium', on ? 'border-accent/50 bg-accent/15 text-fg' : 'border-line text-muted hover:text-fg')}>{MUSCLE_META[m].label}</button>
          })}
        </div>
      </Field>
      <Field label="Equipamiento">
        <Select value={f.equipment} onChange={(e) => set('equipment', e.target.value as Equipment)}>
          {(Object.keys(EQUIPMENT_META) as Equipment[]).map((t) => <option key={t} value={t}>{EQUIPMENT_META[t]}</option>)}
        </Select>
      </Field>
      <Field label="Descripción / técnica"><Textarea rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="Notas personales"><Textarea rows={2} placeholder="Ajustes de máquina, sensaciones, agarre…" value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
    </EditorModal>
  )
}

export function RoutineEditor({ id, onClose }: P) {
  const r = useStore((s) => (id ? s.db.routines.find((x) => x.id === id) : undefined))
  const { insert, update, insertMany } = useStore.getState()
  const [f, set] = useFormState({ name: r?.name ?? '', description: r?.description ?? '', goal: r?.goal ?? '', frequencyPerWeek: r?.frequencyPerWeek ?? 3, days: 3, template: 'empty' as 'empty' | 'ppl' | 'ul' | 'fb' })
  const canSave = f.name.trim().length > 0
  const save = () => {
    if (!canSave) return
    if (r) {
      update('routines', r.id, { name: f.name.trim(), description: f.description, goal: f.goal, frequencyPerWeek: Number(f.frequencyPerWeek) || 1 })
      toast.success('Rutina actualizada')
      onClose()
      return
    }
    const noActive = !useStore.getState().db.routines.some((x) => x.isActive)
    const row = insert('routines', { name: f.name.trim(), description: f.description, goal: f.goal, frequencyPerWeek: Number(f.frequencyPerWeek) || 1, isActive: noActive })
    const names = f.template === 'ppl' ? ['Día 1 — Push', 'Día 2 — Pull', 'Día 3 — Legs'] : f.template === 'ul' ? ['Torso', 'Pierna'] : f.template === 'fb' ? ['Full Body'] : Array.from({ length: Math.max(1, Math.min(7, f.days)) }, (_, i) => `Día ${i + 1}`)
    insertMany('workoutDays', names.map((name, i) => ({ routineId: row.id, name, focus: '', order: i })))
    toast.success('Rutina creada', { description: 'Añade ejercicios a cada día.' })
    onClose()
    useUI.getState().navigate('gym', `rutina-${row.id}`)
  }
  return (
    <EditorModal open onClose={onClose} title={r ? 'Editar rutina' : 'Nueva rutina'} icon={Layers} onSave={save} canSave={canSave} saveLabel={r ? 'Guardar' : 'Crear y abrir constructor'}
      onDelete={r ? async () => (await deleteWithUndo('routines', r.id, 'rutina', { description: 'Se eliminarán sus días y ejercicios. El historial de entrenamientos se conserva.' })) && onClose() : undefined}>
      <Input autoFocus placeholder="Nombre de la rutina" value={f.name} onChange={(e) => set('name', e.target.value)} className="h-12 text-[16px] font-medium" />
      <Field label="Objetivo general"><Input placeholder="Hipertrofia, fuerza, mantenimiento…" value={f.goal} onChange={(e) => set('goal', e.target.value)} /></Field>
      <Field label="Descripción"><Textarea rows={2} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Row2>
        <Field label="Frecuencia semanal (días)"><Input type="number" min={1} max={7} value={f.frequencyPerWeek} onChange={(e) => set('frequencyPerWeek', Number(e.target.value))} /></Field>
        {!r && (
          <Field label="Estructura inicial">
            <Select value={f.template} onChange={(e) => set('template', e.target.value as typeof f.template)}>
              <option value="empty">Días en blanco</option>
              <option value="ppl">Push / Pull / Legs</option>
              <option value="ul">Torso / Pierna</option>
              <option value="fb">Full Body</option>
            </Select>
          </Field>
        )}
      </Row2>
      {!r && f.template === 'empty' && <Field label="Número de días"><Input type="number" min={1} max={7} value={f.days} onChange={(e) => set('days', Number(e.target.value))} /></Field>}
    </EditorModal>
  )
}

/** Selector de ejercicios con buscador y filtro por grupo. */
export function ExercisePicker({ open, onClose, onPick, multi = true }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; multi?: boolean }) {
  const exercises = useStore((s) => s.db.exercises)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all')
  const [sel, setSel] = useState<string[]>([])
  const { openEditor } = useUI()
  const list = useMemo(() => {
    const nq = norm(q)
    return exercises.filter((e) => !e.archived && (group === 'all' || e.muscleGroup === group) && (!nq || norm(`${e.name} ${MUSCLE_META[e.muscleGroup].label} ${EQUIPMENT_META[e.equipment]}`).includes(nq))).sort((a, b) => a.name.localeCompare(b.name))
  }, [exercises, q, group])
  const done = () => {
    if (sel.length) onPick(sel)
    setSel([])
    setQ('')
    onClose()
  }
  return (
    <Modal open={open} onClose={() => { setSel([]); onClose() }} title="Añadir ejercicios" icon={Dumbbell} size="lg"
      footer={<>
        <button className="mr-auto text-[13px] font-medium text-accent hover:underline" onClick={() => openEditor({ kind: 'exercise', defaults: { name: q } })}>+ Crear ejercicio personalizado</button>
        <span className="text-[12.5px] text-muted">{sel.length} seleccionados</span>
        <button onClick={done} disabled={!sel.length} className="h-9 rounded-xl bg-accent px-4 text-sm font-medium text-white disabled:opacity-40">Añadir</button>
      </>}>
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ejercicio…" className="pl-9" />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {(['all', ...MUSCLE_GROUPS] as const).map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={cn('h-7 shrink-0 rounded-full border px-2.5 text-[12px] font-medium', group === g ? 'border-accent/50 bg-accent/15 text-fg' : 'border-line text-muted')}>{g === 'all' ? 'Todos' : MUSCLE_META[g].label}</button>
          ))}
        </div>
        <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
          {list.map((e) => {
            const on = sel.includes(e.id)
            return (
              <li key={e.id}>
                <button onClick={() => (multi ? setSel(on ? sel.filter((x) => x !== e.id) : [...sel, e.id]) : (onPick([e.id]), onClose()))}
                  className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left', on ? 'border-accent/50 bg-accent/10' : 'border-transparent hover:bg-elevated')}>
                  <span className={cn('grid h-5 w-5 place-items-center rounded-md border', on ? 'border-accent bg-accent text-white' : 'border-line')}>{on && <Check size={13} strokeWidth={3} />}</span>
                  <span className="flex-1 text-[13.5px] font-medium">{e.name}</span>
                  <Badge>{MUSCLE_META[e.muscleGroup].label}</Badge>
                  <span className="hidden w-24 text-right text-[12px] text-muted sm:block">{EQUIPMENT_META[e.equipment]}</span>
                </button>
              </li>
            )
          })}
          {!list.length && <li className="py-8 text-center text-[13px] text-muted">No hay ejercicios con ese nombre. <button className="text-accent" onClick={() => openEditor({ kind: 'exercise', defaults: { name: q } })}><Plus size={12} className="inline" /> Créalo</button></li>}
        </ul>
      </div>
    </Modal>
  )
}

EXTRA_EDITORS.exercise = ExerciseEditor
EXTRA_EDITORS.routine = RoutineEditor
