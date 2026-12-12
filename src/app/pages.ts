import type { ComponentType } from 'react'
import type { Route } from './ui'

/** Registro de páginas por módulo (se va ampliando en cada fase). */
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { StudyPage } from '@/features/study/StudyPage'
import { GymPage } from '@/features/gym/GymPage'
import { WorkoutMode } from '@/features/gym/WorkoutMode'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { GoalsPage } from '@/features/goals/GoalsPage'
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage'
import { FinancePage } from '@/features/finance/FinancePage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { LifeAIPage } from '@/features/ai/LifeAIPage'
import { NotificationsPanel } from '@/features/notifications/NotificationsPanel'

export const PAGES: Partial<Record<Route | '__notifications', ComponentType>> = {
  agenda: CalendarPage,
  estudios: StudyPage,
  gym: GymPage,
  entrenamiento: WorkoutMode,
  habitos: HabitsPage,
  objetivos: GoalsPage,
  estadisticas: AnalyticsPage,
  finanzas: FinancePage,
  ajustes: SettingsPage,
  'life-ai': LifeAIPage,
  __notifications: NotificationsPanel,
}
