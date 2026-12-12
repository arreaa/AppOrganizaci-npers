import type { ComponentType } from 'react'
import type { EditorKind } from '@/app/ui'

/** Editores registrados por módulos (Gym Manager registra ejercicios y rutinas aquí). */
export const EXTRA_EDITORS: Partial<Record<EditorKind, ComponentType<{ id?: string; defaults?: Record<string, unknown>; onClose: () => void }>>> = {}
