/**
 * LIFE OS — Modelo de datos
 * ---------------------------------------------------------------
 * Todas las entidades son independientes y se relacionan por id
 * (claves foráneas), igual que en el esquema SQL de /supabase/schema.sql.
 * Nada se almacena dos veces: la agenda es una *vista* que combina
 * Events + StudySessions + Exams + WorkoutSessions + Tasks con fecha.
 *
 * Fechas: se guardan como cadenas locales sin zona horaria
 *  - fecha:      'yyyy-MM-dd'
 *  - fecha-hora: "yyyy-MM-dd'T'HH:mm"
 */

export type ID = string
export type DateStr = string // yyyy-MM-dd
export type DateTimeStr = string // yyyy-MM-ddTHH:mm

export interface BaseEntity {
  id: ID
  createdAt: string // ISO
  updatedAt: string // ISO
  /** Marcado en los datos de demostración para poder borrarlos de golpe. */
  demo?: boolean
}

/* ─────────── Users ─────────── */
export interface User extends BaseEntity {
  name: string
  avatar?: string | null // data URL
}

/* ─────────── Events (agenda) ─────────── */
export const EVENT_CATEGORIES = ['study', 'gym', 'personal', 'work', 'rest', 'other'] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly'
export interface Recurrence {
  freq: RecurrenceFreq
  interval: number // cada N días/semanas/…
  byWeekday?: number[] // 0 = domingo … 6 = sábado (solo semanal)
  until?: DateStr | null
  count?: number | null
}

export interface CalendarEvent extends BaseEntity {
  title: string
  description: string
  start: DateTimeStr
  end: DateTimeStr
  allDay: boolean
  category: EventCategory
  color?: string | null // sobrescribe el color de la categoría
  location?: string
  reminderMinutes: number | null
  recurrence: Recurrence | null
  /** Ocurrencias eliminadas de una serie (fecha de inicio de la ocurrencia). */
  exdates: DateStr[]
  notes: string
  status: 'scheduled' | 'done' | 'cancelled'
}

/* ─────────── Study ─────────── */
export interface Subject extends BaseEntity {
  name: string
  color: string
  teacher?: string
  description: string
  goal: string
}

export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface Task extends BaseEntity {
  title: string
  description: string
  subjectId: ID | null
  goalId: ID | null
  dueDate: DateStr | null
  dueTime: string | null // HH:mm
  priority: Priority
  status: TaskStatus
  estimatedMinutes: number
  spentMinutes: number
  completedAt: string | null
}

export interface Exam extends BaseEntity {
  subjectId: ID
  title: string
  date: DateTimeStr
  durationMinutes: number
  syllabus: string
  preparation: number // 0-100
  notes: string
  location?: string
  grade?: number | null
}

export type SessionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled'
export interface StudySession extends BaseEntity {
  subjectId: ID | null
  start: DateTimeStr
  durationMinutes: number // planificado
  actualMinutes: number // estudiado de verdad
  objective: string
  status: SessionStatus
  notes: string
  pomodoros: number
}

/* ─────────── Gym ─────────── */
export const MUSCLE_GROUPS = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]
export type ExerciseType = 'compound' | 'isolation' | 'bodyweight' | 'cardio' | 'mobility'
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band' | 'other'

export interface Exercise extends BaseEntity {
  name: string
  muscleGroup: MuscleGroup
  secondaryMuscles: MuscleGroup[]
  type: ExerciseType
  equipment: Equipment
  description: string
  notes: string
  custom: boolean
  archived?: boolean
}

export interface WorkoutRoutine extends BaseEntity {
  name: string
  description: string
  goal: string
  frequencyPerWeek: number
  isActive: boolean
}

export interface WorkoutDay extends BaseEntity {
  routineId: ID
  name: string
  focus: string
  order: number
}

export interface RoutineExercise extends BaseEntity {
  dayId: ID
  exerciseId: ID
  order: number
  restSeconds: number
  notes: string
}

export interface ExerciseSet extends BaseEntity {
  routineExerciseId: ID
  order: number
  targetReps: number
  targetWeight: number // kg
  kind: 'warmup' | 'normal' | 'drop' | 'failure'
}

export type WorkoutStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
export interface WorkoutSession extends BaseEntity {
  routineId: ID | null
  dayId: ID | null
  title: string
  scheduledStart: DateTimeStr | null
  plannedMinutes: number
  startedAt: string | null // ISO
  endedAt: string | null // ISO
  durationSeconds: number
  status: WorkoutStatus
  notes: string
}

export interface WorkoutSetLog extends BaseEntity {
  sessionId: ID
  exerciseId: ID
  routineExerciseId: ID | null
  exerciseOrder: number
  setOrder: number
  targetReps: number | null
  targetWeight: number | null
  reps: number
  weight: number
  completed: boolean
  completedAt: string | null
  notes: string
}

/* ─────────── Habits ─────────── */
export type HabitFrequency =
  | { type: 'daily' }
  | { type: 'weekdays'; days: number[] } // 0-6
  | { type: 'times_per_week'; count: number }

export interface Habit extends BaseEntity {
  name: string
  icon: string
  color: string
  frequency: HabitFrequency
  reminderTime: string | null // HH:mm
  archived: boolean
  order: number
}

export interface HabitLog extends BaseEntity {
  habitId: ID
  date: DateStr
  /** done = completado · rest = día de descanso consciente (no rompe nada) */
  status: 'done' | 'rest'
}

/* ─────────── Goals ─────────── */
export const GOAL_CATEGORIES = ['academic', 'sport', 'personal', 'professional', 'other'] as const
export type GoalCategory = (typeof GOAL_CATEGORIES)[number]
export type GoalStatus = 'not_started' | 'in_progress' | 'paused' | 'completed'

export interface Goal extends BaseEntity {
  title: string
  description: string
  category: GoalCategory
  startDate: DateStr
  targetDate: DateStr | null
  status: GoalStatus
  /** tasks = progreso calculado con sus tareas · manual = el usuario lo fija */
  progressMode: 'tasks' | 'manual'
  manualProgress: number
}

/* ─────────── Finance ─────────── */
export interface Transaction extends BaseEntity {
  type: 'income' | 'expense'
  amount: number
  category: string
  date: DateStr
  description: string
}

/* ─────────── Notifications ─────────── */
export type NotificationKind = 'exam' | 'task' | 'workout' | 'event' | 'habit' | 'goal'
export interface AppNotification extends BaseEntity {
  kind: NotificationKind
  title: string
  body: string
  sourceId: ID
  /** Clave única para no generar dos veces el mismo aviso. */
  dedupeKey: string
  triggerAt: string // ISO
  readAt: string | null
  /** true sólo si se mostró realmente una notificación del sistema. */
  deliveredToSystem: boolean
}

/* ─────────── Settings ─────────── */
export const WIDGET_IDS = ['schedule', 'tasks', 'study', 'gym', 'habits', 'overview'] as const
export type WidgetId = (typeof WIDGET_IDS)[number]
export type WidgetSize = 'sm' | 'md' | 'lg'

export interface Settings {
  theme: 'dark' | 'light' | 'system'
  accent: string // hex
  weekStartsOn: 0 | 1
  timeFormat: '24h' | '12h'
  calendarView: 'day' | 'week' | 'month' | 'agenda'
  dayStartHour: number
  dayEndHour: number
  defaultEventMinutes: number
  currency: string
  studyWeeklyGoalHours: number
  pomodoro: { focus: number; short: number; long: number; cyclesBeforeLong: number; autoStartBreaks: boolean }
  notifications: {
    enabled: boolean
    system: boolean // usar Notification API del navegador
    exams: boolean
    examDaysBefore: number
    tasks: boolean
    workouts: boolean
    events: boolean
    habits: boolean
    goals: boolean
  }
  dashboard: { order: WidgetId[]; hidden: WidgetId[]; sizes: Partial<Record<WidgetId, WidgetSize>> }
  sidebarCollapsed: boolean
  /** URL del proxy de IA (p. ej. Supabase Edge Function) y clave PÚBLICA opcional (anon). Nunca la clave de Anthropic. */
  ai: { endpoint: string; publicKey?: string }
}

/* ─────────── Base de datos completa ─────────── */
export interface DB {
  user: User
  events: CalendarEvent[]
  subjects: Subject[]
  tasks: Task[]
  exams: Exam[]
  studySessions: StudySession[]
  exercises: Exercise[]
  routines: WorkoutRoutine[]
  workoutDays: WorkoutDay[]
  routineExercises: RoutineExercise[]
  exerciseSets: ExerciseSet[]
  workoutSessions: WorkoutSession[]
  workoutSetLogs: WorkoutSetLog[]
  habits: Habit[]
  habitLogs: HabitLog[]
  goals: Goal[]
  transactions: Transaction[]
  notifications: AppNotification[]
}

export type TableName = Exclude<keyof DB, 'user'>
export type Row<T extends TableName> = DB[T][number]
