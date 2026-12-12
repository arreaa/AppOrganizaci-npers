import type { ComponentType } from 'react'
import { useUI, type EditorKind } from '@/app/ui'
import { EventEditor } from './EventEditor'
import { ExamEditor, GoalEditor, HabitEditor, StudySessionEditor, SubjectEditor, TaskEditor, TransactionEditor, WorkoutEditor } from './Editors'
import { EXTRA_EDITORS } from './extraEditors'

type EditorProps = { id?: string; defaults?: Record<string, unknown>; onClose: () => void }

const MAP: Partial<Record<EditorKind, ComponentType<EditorProps>>> = {
  event: EventEditor,
  task: TaskEditor,
  exam: ExamEditor,
  studySession: StudySessionEditor,
  subject: SubjectEditor,
  workout: WorkoutEditor,
  habit: HabitEditor,
  goal: GoalEditor,
  transaction: TransactionEditor,
}

/** Renderiza el formulario activo. Cualquier parte de la app abre un editor con `useUI().openEditor`. */
export function EditorHost() {
  const editor = useUI((s) => s.editor)
  const close = useUI((s) => s.closeEditor)
  if (!editor) return null
  const C = MAP[editor.kind] ?? EXTRA_EDITORS[editor.kind]
  if (!C) return null
  return <C key={`${editor.kind}:${editor.id ?? 'new'}`} id={editor.id} defaults={editor.defaults} onClose={close} />
}
