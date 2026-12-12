import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DB, Row, Settings, TableName, User } from './types'
import { DEFAULT_SETTINGS } from './defaults'
import { buildDemoData, emptyDB } from './seed'
import { localAdapter } from './persistence'
import { nowISO, uid } from '@/lib/utils'

export type NewRow<T extends TableName> = Omit<Row<T>, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

interface State {
  db: DB
  settings: Settings
  /** true cuando ya se cargaron los datos de demo la primera vez */
  initialized: boolean
  hydrated: boolean

  insert: <T extends TableName>(table: T, data: NewRow<T>) => Row<T>
  insertMany: <T extends TableName>(table: T, data: NewRow<T>[]) => Row<T>[]
  update: <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => void
  updateWhere: <T extends TableName>(table: T, pred: (r: Row<T>) => boolean, patch: Partial<Row<T>>) => void
  remove: (table: TableName, id: string) => void
  /** Sustituye la base de datos completa (deshacer, importar). */
  replaceDB: (db: DB) => void

  setUser: (patch: Partial<User>) => void
  setSettings: (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void

  loadDemo: () => void
  clearDemo: () => void
  resetAll: () => void
}

type AnyRow = { id: string; [k: string]: unknown }
type Tables = Record<TableName, AnyRow[]>

/** Borrado en cascada según las relaciones del modelo. */
function cascadeRemove(db: DB, table: TableName, id: string): DB {
  const t = db as unknown as Tables & { user: User }
  const next = { ...t } as Tables & { user: User }
  const drop = (tb: TableName, pred: (r: AnyRow) => boolean) => {
    next[tb] = next[tb].filter((r) => !pred(r))
  }
  const nullify = (tb: TableName, key: string, value: string) => {
    next[tb] = next[tb].map((r) => (r[key] === value ? { ...r, [key]: null } : r))
  }

  drop(table, (r) => r.id === id)
  drop('notifications', (r) => r.sourceId === id)

  switch (table) {
    case 'subjects':
      nullify('tasks', 'subjectId', id)
      nullify('studySessions', 'subjectId', id)
      drop('exams', (r) => r.subjectId === id)
      break
    case 'goals':
      nullify('tasks', 'goalId', id)
      break
    case 'routines': {
      const days = t.workoutDays.filter((d) => d.routineId === id).map((d) => d.id)
      let n = next as unknown as DB
      for (const d of days) n = cascadeRemove(n, 'workoutDays', d)
      Object.assign(next, n)
      nullify('workoutSessions', 'routineId', id)
      break
    }
    case 'workoutDays': {
      const res = next.routineExercises.filter((re) => re.dayId === id).map((re) => re.id)
      drop('routineExercises', (r) => r.dayId === id)
      drop('exerciseSets', (r) => res.includes(r.routineExerciseId as string))
      next.workoutSetLogs = next.workoutSetLogs.map((l) => (res.includes(l.routineExerciseId as string) ? { ...l, routineExerciseId: null } : l))
      nullify('workoutSessions', 'dayId', id)
      break
    }
    case 'routineExercises':
      drop('exerciseSets', (r) => r.routineExerciseId === id)
      nullify('workoutSetLogs', 'routineExerciseId', id)
      break
    case 'exercises': {
      const res = next.routineExercises.filter((re) => re.exerciseId === id).map((re) => re.id)
      drop('routineExercises', (r) => r.exerciseId === id)
      drop('exerciseSets', (r) => res.includes(r.routineExerciseId as string))
      drop('workoutSetLogs', (r) => r.exerciseId === id)
      break
    }
    case 'workoutSessions':
      drop('workoutSetLogs', (r) => r.sessionId === id)
      break
    case 'habits':
      drop('habitLogs', (r) => r.habitId === id)
      break
  }
  return next as unknown as DB
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      db: emptyDB(),
      settings: DEFAULT_SETTINGS,
      initialized: false,
      hydrated: false,

      insert: (table, data) => {
        const ts = nowISO()
        const row = { ...data, id: data.id ?? uid(table.slice(0, 3)), createdAt: ts, updatedAt: ts } as unknown as Row<typeof table>
        set((s) => ({ db: { ...s.db, [table]: [...(s.db[table] as unknown[]), row] } }))
        return row
      },
      insertMany: (table, list) => {
        const ts = nowISO()
        const rows = list.map((data) => ({ ...data, id: data.id ?? uid(table.slice(0, 3)), createdAt: ts, updatedAt: ts })) as unknown as Row<typeof table>[]
        set((s) => ({ db: { ...s.db, [table]: [...(s.db[table] as unknown[]), ...rows] } }))
        return rows
      },
      update: (table, id, patch) => {
        const ts = nowISO()
        set((s) => ({
          db: {
            ...s.db,
            [table]: (s.db[table] as unknown as AnyRow[]).map((r) => (r.id === id ? { ...r, ...patch, updatedAt: ts } : r)),
          },
        }))
      },
      updateWhere: (table, pred, patch) => {
        const ts = nowISO()
        set((s) => ({
          db: {
            ...s.db,
            [table]: (s.db[table] as unknown as Row<typeof table>[]).map((r) => (pred(r) ? { ...r, ...patch, updatedAt: ts } : r)),
          },
        }))
      },
      remove: (table, id) => set((s) => ({ db: cascadeRemove(s.db, table, id) })),
      replaceDB: (db) => set({ db }),

      setUser: (patch) => set((s) => ({ db: { ...s.db, user: { ...s.db.user, ...patch, updatedAt: nowISO() } } })),
      setSettings: (patch) =>
        set((s) => {
          const p = typeof patch === 'function' ? patch(s.settings) : patch
          return { settings: { ...s.settings, ...p } }
        }),

      loadDemo: () => {
        const cleaned = stripDemo(get().db)
        set({ db: buildDemoData(cleaned), initialized: true })
      },
      clearDemo: () => set((s) => ({ db: stripDemo(s.db) })),
      resetAll: () => set((s) => ({ db: emptyDB(s.db.user.name), settings: { ...DEFAULT_SETTINGS }, initialized: true })),
    }),
    {
      name: 'lifeos:v1',
      version: 1,
      storage: createJSONStorage(() => localAdapter),
      partialize: (s) => ({ db: s.db, settings: s.settings, initialized: s.initialized }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>
        const base = emptyDB()
        return {
          ...current,
          ...p,
          // garantiza que tablas nuevas existan tras actualizar la app
          db: { ...base, ...(p.db ?? {}) } as DB,
          settings: {
            ...DEFAULT_SETTINGS,
            ...(p.settings ?? {}),
            notifications: { ...DEFAULT_SETTINGS.notifications, ...(p.settings?.notifications ?? {}) },
            pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...(p.settings?.pomodoro ?? {}) },
            dashboard: { ...DEFAULT_SETTINGS.dashboard, ...(p.settings?.dashboard ?? {}) },
            ai: { ...DEFAULT_SETTINGS.ai, ...(p.settings?.ai ?? {}) },
          },
        }
      },
    },
  ),
)

function finishHydration() {
  const s = useStore.getState()
  if (!s.initialized) s.loadDemo()
  useStore.setState({ hydrated: true })
}
if (useStore.persist.hasHydrated()) finishHydration()
else useStore.persist.onFinishHydration(finishHydration)

function stripDemo(db: DB): DB {
  const out = { ...db } as unknown as Record<string, unknown>
  for (const k of Object.keys(db) as (keyof DB)[]) {
    if (k === 'user') continue
    out[k] = (db[k] as { demo?: boolean }[]).filter((r) => !r.demo)
  }
  return out as unknown as DB
}

/* Selectores de conveniencia */
export const useDB = <T>(sel: (db: DB) => T) => useStore((s) => sel(s.db))
export const useSettings = () => useStore((s) => s.settings)
export const store = () => useStore.getState()
