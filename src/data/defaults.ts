import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  accent: '#8B7CFF',
  weekStartsOn: 1,
  timeFormat: '24h',
  calendarView: 'week',
  dayStartHour: 7,
  dayEndHour: 23,
  defaultEventMinutes: 60,
  currency: 'EUR',
  studyWeeklyGoalHours: 10,
  pomodoro: { focus: 25, short: 5, long: 15, cyclesBeforeLong: 4, autoStartBreaks: false },
  notifications: {
    enabled: true,
    system: false,
    exams: true,
    examDaysBefore: 3,
    tasks: true,
    workouts: true,
    events: true,
    habits: true,
    goals: true,
  },
  dashboard: { order: ['schedule', 'tasks', 'study', 'gym', 'overview', 'habits'], hidden: [], sizes: { schedule: 'md', tasks: 'sm', study: 'sm', gym: 'sm', overview: 'sm', habits: 'lg' } },
  sidebarCollapsed: false,
  ai: { endpoint: '' },
}
