import { toast } from 'sonner'
import type { CalendarItem } from '@/data/calendar'
import { useStore } from '@/data/store'
import { confirm } from '@/components/ui/overlay'
import { deleteWithUndo } from '@/features/editors/kit'
import type { TableName } from '@/data/types'

const TABLE: Record<CalendarItem['source'], TableName> = {
  event: 'events', study: 'studySessions', exam: 'exams', workout: 'workoutSessions', task: 'tasks',
}
const WHAT: Record<CalendarItem['source'], string> = {
  event: 'evento', study: 'sesión de estudio', exam: 'examen', workout: 'entrenamiento', task: 'tarea',
}

export async function deleteItem(it: CalendarItem) {
  if (it.source === 'event' && it.recurring) {
    const onlyThis = await confirm({ title: 'Eliminar ocurrencia', description: `Se eliminará sólo el ${it.occurrence}. Para borrar toda la serie, abre el evento y pulsa "Eliminar serie".`, confirmLabel: 'Eliminar este día' })
    if (!onlyThis) return
    const s = useStore.getState()
    const snap = s.db
    const ev = s.db.events.find((e) => e.id === it.sourceId)
    if (ev) s.update('events', ev.id, { exdates: [...ev.exdates, it.occurrence!] })
    toast.success('Ocurrencia eliminada', { action: { label: 'Deshacer', onClick: () => useStore.getState().replaceDB(snap) } })
    return
  }
  await deleteWithUndo(TABLE[it.source], it.sourceId, WHAT[it.source])
}
