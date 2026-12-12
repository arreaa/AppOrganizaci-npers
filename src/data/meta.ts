import type {
  EventCategory, Priority, MuscleGroup, ExerciseType, Equipment, GoalCategory, GoalStatus, TaskStatus,
  SessionStatus, WorkoutStatus,
} from './types'

export const CATEGORY_META: Record<EventCategory, { label: string; color: string }> = {
  study: { label: 'Estudios', color: '#69A8FF' },
  gym: { label: 'Gimnasio', color: '#65C995' },
  personal: { label: 'Personal', color: '#D98BD0' },
  work: { label: 'Trabajo', color: '#E8A45B' },
  rest: { label: 'Descanso', color: '#3FC2BC' },
  other: { label: 'Otros', color: '#9298A4' },
}

export const PRIORITY_META: Record<Priority, { label: string; color: string; weight: number }> = {
  urgent: { label: 'Urgente', color: '#F0707A', weight: 4 },
  high: { label: 'Alta', color: '#E8A45B', weight: 3 },
  medium: { label: 'Media', color: '#69A8FF', weight: 2 },
  low: { label: 'Baja', color: '#9298A4', weight: 1 },
}

export const TASK_STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: 'Pendiente', color: '#9298A4' },
  in_progress: { label: 'En curso', color: '#69A8FF' },
  done: { label: 'Completada', color: '#65C995' },
}

export const SESSION_STATUS_META: Record<SessionStatus, { label: string; color: string }> = {
  planned: { label: 'Planificada', color: '#9298A4' },
  in_progress: { label: 'En curso', color: '#69A8FF' },
  completed: { label: 'Completada', color: '#65C995' },
  cancelled: { label: 'Cancelada', color: '#F0707A' },
}

export const WORKOUT_STATUS_META: Record<WorkoutStatus, { label: string; color: string }> = {
  scheduled: { label: 'Programado', color: '#9298A4' },
  in_progress: { label: 'En curso', color: '#69A8FF' },
  completed: { label: 'Completado', color: '#65C995' },
  cancelled: { label: 'Cancelado', color: '#F0707A' },
}

export const MUSCLE_META: Record<MuscleGroup, { label: string }> = {
  chest: { label: 'Pecho' },
  back: { label: 'Espalda' },
  shoulders: { label: 'Hombros' },
  biceps: { label: 'Bíceps' },
  triceps: { label: 'Tríceps' },
  quads: { label: 'Cuádriceps' },
  hamstrings: { label: 'Isquiotibiales' },
  glutes: { label: 'Glúteos' },
  calves: { label: 'Gemelos' },
  abs: { label: 'Abdominales' },
}

export const EXERCISE_TYPE_META: Record<ExerciseType, string> = {
  compound: 'Multiarticular',
  isolation: 'Aislamiento',
  bodyweight: 'Peso corporal',
  cardio: 'Cardio',
  mobility: 'Movilidad',
}

export const EQUIPMENT_META: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Mancuernas',
  machine: 'Máquina',
  cable: 'Polea',
  bodyweight: 'Sin material',
  kettlebell: 'Kettlebell',
  band: 'Banda elástica',
  other: 'Otro',
}

export const GOAL_CATEGORY_META: Record<GoalCategory, { label: string; color: string }> = {
  academic: { label: 'Académico', color: '#69A8FF' },
  sport: { label: 'Deportivo', color: '#65C995' },
  personal: { label: 'Personal', color: '#D98BD0' },
  professional: { label: 'Profesional', color: '#E8A45B' },
  other: { label: 'Otros', color: '#9298A4' },
}

export const GOAL_STATUS_META: Record<GoalStatus, { label: string; color: string }> = {
  not_started: { label: 'Sin empezar', color: '#9298A4' },
  in_progress: { label: 'En progreso', color: '#69A8FF' },
  paused: { label: 'En pausa', color: '#E8A45B' },
  completed: { label: 'Completado', color: '#65C995' },
}

export const EXPENSE_CATEGORIES = [
  'Comida', 'Transporte', 'Ocio', 'Estudios', 'Gimnasio', 'Vivienda', 'Suscripciones', 'Ropa', 'Salud', 'Otros',
]
export const INCOME_CATEGORIES = ['Nómina', 'Beca', 'Familia', 'Freelance', 'Ventas', 'Otros']

export const PALETTE = [
  '#8B7CFF', '#69A8FF', '#65C995', '#E8A45B', '#F0707A', '#D98BD0', '#3FC2BC', '#C7B26A', '#9298A4',
]

export const ACCENTS = ['#8B7CFF', '#69A8FF', '#65C995', '#E8A45B', '#F0707A', '#D98BD0', '#3FC2BC']
