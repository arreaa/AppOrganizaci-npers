import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { useStore } from '@/data/store'
import type { DB } from '@/data/types'
import { emptyDB } from '@/data/seed'
import { DEFAULT_SETTINGS } from '@/data/defaults'
import { supabase } from './client'
import { cloudApi, SYNC_ORDER, type CloudApi, type SyncTable } from './supabase'

/**
 * Motor de sincronización
 * ---------------------------------------------------------------
 * - Al iniciar sesión descarga los datos de la cuenta (fuente de verdad).
 * - Después observa el store: cada cambio se sube con un pequeño retraso
 *   (upsert de filas nuevas/modificadas y borrado de las eliminadas).
 * - localStorage sigue funcionando como caché para abrir la app al instante.
 */
export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error' | 'offline'

interface CloudState {
  session: Session | null
  ready: boolean // sesión comprobada
  phase: 'signed-out' | 'loading' | 'choose-start' | 'ready'
  recovery: boolean // el usuario llegó desde el enlace de "recuperar contraseña"
  status: SyncStatus
  lastError: string | null
  lastSyncedAt: string | null
  remoteEmpty: boolean
}

export const useCloud = create<CloudState>(() => ({
  session: null,
  ready: false,
  phase: 'signed-out',
  recovery: false,
  status: 'idle',
  lastError: null,
  lastSyncedAt: null,
  remoteEmpty: false,
}))

let api: CloudApi | null = null
let unsubscribeStore: (() => void) | null = null
let applyingRemote = false
let timer: number | null = null
const pending = { upserts: new Map<SyncTable, Map<string, object>>(), deletes: new Map<SyncTable, Set<string>>(), profile: false }

const LAST_USER_KEY = 'lifeos:cloud-user'
const errText = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : 'Error de conexión')

function applyRemote(db: DB, settings?: Partial<typeof DEFAULT_SETTINGS>) {
  applyingRemote = true
  const cur = useStore.getState()
  useStore.setState({
    db: { ...db, notifications: cur.db.notifications },
    settings: settings ? { ...DEFAULT_SETTINGS, ...settings, notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications ?? {}) }, pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...(settings.pomodoro ?? {}) }, dashboard: { ...DEFAULT_SETTINGS.dashboard, ...(settings.dashboard ?? {}) }, ai: { ...DEFAULT_SETTINGS.ai, ...(settings.ai ?? {}) } } : cur.settings,
    initialized: true,
  })
  applyingRemote = false
}

/** Primer paso tras iniciar sesión: descargar la cuenta. */
async function loadAccount(session: Session) {
  if (!supabase) return
  api = cloudApi(supabase, session.user.id)
  useCloud.setState({ phase: 'loading', status: 'syncing', lastError: null })
  try {
    const snap = await api.pullAll()
    if (snap.total === 0 && !snap.profile) {
      useCloud.setState({ phase: 'choose-start', remoteEmpty: true, status: 'idle' })
      return
    }
    const base = emptyDB()
    const db = { ...base, ...snap.db, user: { ...base.user, id: session.user.id, name: snap.profile?.name || session.user.email?.split('@')[0] || '', avatar: snap.profile?.avatar ?? null } } as DB
    if (!db.exercises.length) db.exercises = base.exercises
    applyRemote(db, snap.profile?.settings)
    try {
      localStorage.setItem(LAST_USER_KEY, session.user.id)
    } catch {
      /* noop */
    }
    startWatching()
    useCloud.setState({ phase: 'ready', status: 'saved', lastSyncedAt: new Date().toISOString() })
  } catch (e) {
    useCloud.setState({ phase: 'ready', status: 'error', lastError: errText(e) })
    startWatching()
  }
}

/** Primer inicio de una cuenta vacía: con qué empezar. */
export async function chooseStart(mode: 'empty' | 'demo' | 'local', name: string) {
  const session = useCloud.getState().session
  if (!api || !session) return
  useCloud.setState({ phase: 'loading', status: 'syncing' })
  const st = useStore.getState()
  let db: DB
  if (mode === 'local') db = { ...st.db, user: { ...st.db.user, id: session.user.id, name: name || st.db.user.name } }
  else {
    db = emptyDB(name)
    db.user.id = session.user.id
    if (mode === 'demo') {
      applyingRemote = true
      useStore.setState({ db })
      useStore.getState().loadDemo()
      db = useStore.getState().db
      applyingRemote = false
    }
  }
  try {
    await api.pushAll(db, st.settings)
    applyRemote(db)
    try {
      localStorage.setItem(LAST_USER_KEY, session.user.id)
    } catch {
      /* noop */
    }
    startWatching()
    useCloud.setState({ phase: 'ready', status: 'saved', lastSyncedAt: new Date().toISOString(), remoteEmpty: false })
  } catch (e) {
    useCloud.setState({ phase: 'choose-start', status: 'error', lastError: errText(e) })
  }
}

function startWatching() {
  unsubscribeStore?.()
  unsubscribeStore = useStore.subscribe((next, prev) => {
    if (applyingRemote || !api) return
    if (next.db.user !== prev.db.user || next.settings !== prev.settings) pending.profile = true
    if (next.db === prev.db) return schedule()
    for (const t of SYNC_ORDER) {
      const a = prev.db[t] as { id: string }[]
      const b = next.db[t] as { id: string }[]
      if (a === b) continue
      const before = new Map(a.map((r) => [r.id, r]))
      const ups = pending.upserts.get(t) ?? new Map()
      const dels = pending.deletes.get(t) ?? new Set()
      for (const r of b) {
        if (before.get(r.id) !== r) {
          ups.set(r.id, r)
          dels.delete(r.id)
        }
        before.delete(r.id)
      }
      for (const id of before.keys()) {
        dels.add(id)
        ups.delete(id)
      }
      pending.upserts.set(t, ups)
      pending.deletes.set(t, dels)
    }
    schedule()
  })
}

function hasPending() {
  return pending.profile || [...pending.upserts.values()].some((m) => m.size) || [...pending.deletes.values()].some((s) => s.size)
}

function schedule(delay = 900) {
  if (!hasPending()) return
  if (timer) window.clearTimeout(timer)
  timer = window.setTimeout(flush, delay)
}

let flushing = false
export async function flush() {
  if (!api || flushing || !hasPending()) return
  if (!navigator.onLine) return useCloud.setState({ status: 'offline' })
  flushing = true
  useCloud.setState({ status: 'syncing' })
  // Tomamos lo pendiente; si algo falla se vuelve a encolar.
  const ups = new Map([...pending.upserts].map(([t, m]) => [t, [...m.values()]] as [SyncTable, object[]]))
  const dels = new Map([...pending.deletes].map(([t, s]) => [t, [...s]] as [SyncTable, string[]]))
  const profile = pending.profile
  pending.upserts.clear()
  pending.deletes.clear()
  pending.profile = false
  try {
    for (const t of [...SYNC_ORDER].reverse()) {
      const ids = dels.get(t)
      if (ids?.length) await api.remove(t, ids)
    }
    for (const t of SYNC_ORDER) {
      const rows = ups.get(t)
      if (rows?.length) await api.upsert(t, rows)
    }
    if (profile) {
      const s = useStore.getState()
      await api.saveProfile(s.db.user, s.settings)
    }
    useCloud.setState({ status: 'saved', lastError: null, lastSyncedAt: new Date().toISOString() })
  } catch (e) {
    for (const [t, rows] of ups) {
      const m = pending.upserts.get(t) ?? new Map()
      for (const r of rows as { id: string }[]) if (!m.has(r.id)) m.set(r.id, r)
      pending.upserts.set(t, m)
    }
    for (const [t, ids] of dels) {
      const s = pending.deletes.get(t) ?? new Set()
      ids.forEach((id) => s.add(id))
      pending.deletes.set(t, s)
    }
    pending.profile ||= profile
    useCloud.setState({ status: navigator.onLine ? 'error' : 'offline', lastError: errText(e) })
  } finally {
    flushing = false
    if (hasPending()) schedule(useCloud.getState().status === 'error' ? 15000 : 300)
  }
}

/** Vuelve a descargar todo de la nube (p. ej. tras usar otro dispositivo). */
export async function refreshFromCloud() {
  const s = useCloud.getState().session
  if (s) {
    await flush()
    await loadAccount(s)
  }
}

export async function wipeCloudData() {
  if (!api) return
  await api.wipe()
}

function stopWatching() {
  unsubscribeStore?.()
  unsubscribeStore = null
  api = null
  pending.upserts.clear()
  pending.deletes.clear()
  pending.profile = false
}

export async function signOut() {
  await flush()
  stopWatching()
  await supabase?.auth.signOut()
  // Limpia la caché local para que la siguiente persona no vea estos datos.
  applyingRemote = true
  useStore.setState({ db: emptyDB(''), settings: { ...DEFAULT_SETTINGS }, initialized: true })
  applyingRemote = false
  try {
    localStorage.removeItem(LAST_USER_KEY)
  } catch {
    /* noop */
  }
}

/** Se llama una vez al arrancar la app (sólo si hay Supabase configurado). */
export function initCloud() {
  if (!supabase) return
  supabase.auth.onAuthStateChange((event, session) => {
    const prev = useCloud.getState().session
    useCloud.setState({ session, ready: true, recovery: event === 'PASSWORD_RECOVERY' ? true : useCloud.getState().recovery })
    if (!session) {
      stopWatching()
      useCloud.setState({ phase: 'signed-out' })
      return
    }
    // Carga la cuenta sólo cuando cambia el usuario (no en cada refresco de token).
    if (!prev || prev.user.id !== session.user.id) {
      // Si la caché local es de otra cuenta, se descarta antes de mostrar nada.
      let last: string | null = null
      try {
        last = localStorage.getItem(LAST_USER_KEY)
      } catch {
        /* noop */
      }
      if (last && last !== session.user.id) {
        applyingRemote = true
        useStore.setState({ db: emptyDB(''), initialized: true })
        applyingRemote = false
      }
      setTimeout(() => loadAccount(session), 0)
    }
  })
  window.addEventListener('online', () => schedule(100))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}
