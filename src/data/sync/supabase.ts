/**
 * Capa de datos en la nube (Supabase / PostgreSQL)
 * ---------------------------------------------------------------
 * Traduce entre el store (camelCase) y las tablas de
 * supabase/migrations/0001_life_os_schema.sql (snake_case).
 * Seguridad: RLS en cada tabla → cada cuenta sólo lee y escribe sus filas.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DB, Settings, TableName, User } from '@/data/types'

/** Tabla del store → tabla de PostgreSQL. Los avisos no se sincronizan (son por dispositivo). */
export const TABLE_MAP: Record<Exclude<TableName, 'notifications'>, string> = {
  events: 'events',
  subjects: 'subjects',
  tasks: 'tasks',
  exams: 'exams',
  studySessions: 'study_sessions',
  exercises: 'exercises',
  routines: 'routines',
  workoutDays: 'workout_days',
  routineExercises: 'routine_exercises',
  exerciseSets: 'exercise_sets',
  workoutSessions: 'workout_sessions',
  workoutSetLogs: 'workout_set_logs',
  habits: 'habits',
  habitLogs: 'habit_logs',
  goals: 'goals',
  transactions: 'transactions',
}
export type SyncTable = keyof typeof TABLE_MAP

/** Orden que respeta las claves foráneas al insertar (al borrar se usa al revés). */
export const SYNC_ORDER: SyncTable[] = [
  'subjects', 'goals', 'tasks', 'exams', 'studySessions', 'events',
  'exercises', 'routines', 'workoutDays', 'routineExercises', 'exerciseSets', 'workoutSessions', 'workoutSetLogs',
  'habits', 'habitLogs', 'transactions',
]

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
const TIME_KEYS = new Set(['dueTime', 'reminderTime'])
const LOCAL_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/ // timestamp sin zona → "yyyy-MM-ddTHH:mm"

export function rowToDb(row: object, userId: string) {
  const out: Record<string, unknown> = { user_id: userId }
  for (const [k, v] of Object.entries(row)) out[toSnake(k)] = v === undefined ? null : v
  return out
}

export function rowFromDb(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) {
    if (k === 'user_id') continue
    const key = toCamel(k)
    let val = v
    if (typeof v === 'string') {
      if (TIME_KEYS.has(key)) val = v.slice(0, 5)
      else if (LOCAL_TS.test(v)) val = v.slice(0, 16)
    }
    if (val === null && (key === 'demo' || key === 'color' || key === 'location' || key === 'teacher')) continue
    out[key] = val
  }
  return out
}

const PAGE = 1000
const CHUNK = 400

export interface CloudSnapshot {
  db: Partial<DB>
  profile: { name: string; avatar: string | null; settings: Partial<Settings> } | null
  total: number
}

export function cloudApi(sb: SupabaseClient, userId: string) {
  return {
    async pullAll(): Promise<CloudSnapshot> {
      const db: Partial<DB> = {}
      let total = 0
      for (const t of SYNC_ORDER) {
        const rows: Record<string, unknown>[] = []
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await sb.from(TABLE_MAP[t]).select('*').order('id').range(from, from + PAGE - 1)
          if (error) throw error
          rows.push(...(data as Record<string, unknown>[]))
          if (!data || data.length < PAGE) break
        }
        ;(db as Record<string, unknown>)[t] = rows.map(rowFromDb)
        if (t !== 'exercises') total += rows.length
      }
      const { data: prof, error } = await sb.from('profiles').select('name, avatar, settings').eq('user_id', userId).maybeSingle()
      if (error) throw error
      return { db, profile: prof as CloudSnapshot['profile'], total }
    },

    async upsert(table: SyncTable, rows: object[]) {
      for (let i = 0; i < rows.length; i += CHUNK) {
        const { error } = await sb.from(TABLE_MAP[table]).upsert(rows.slice(i, i + CHUNK).map((r) => rowToDb(r, userId)), { onConflict: 'user_id,id' })
        if (error) throw error
      }
    },

    async remove(table: SyncTable, ids: string[]) {
      for (let i = 0; i < ids.length; i += CHUNK) {
        const { error } = await sb.from(TABLE_MAP[table]).delete().in('id', ids.slice(i, i + CHUNK))
        if (error) throw error
      }
    },

    async saveProfile(user: User, settings: Settings) {
      const { error } = await sb.from('profiles').upsert({ user_id: userId, name: user.name, avatar: user.avatar ?? null, settings }, { onConflict: 'user_id' })
      if (error) throw error
    },

    /** Sube una base completa (primer inicio de sesión). */
    async pushAll(db: DB, settings: Settings) {
      await this.saveProfile(db.user, settings)
      for (const t of SYNC_ORDER) await this.upsert(t, db[t])
    },

    /** Borra todos los datos de la cuenta (no la cuenta). */
    async wipe() {
      for (const t of [...SYNC_ORDER].reverse()) {
        const { error } = await sb.from(TABLE_MAP[t]).delete().eq('user_id', userId)
        if (error) throw error
      }
    },
  }
}
export type CloudApi = ReturnType<typeof cloudApi>
