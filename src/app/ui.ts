import { create } from 'zustand'
import type { DateTimeStr, ID } from '@/data/types'

export const ROUTES = [
  'dashboard', 'agenda', 'estudios', 'gym', 'habitos', 'objetivos', 'estadisticas', 'finanzas', 'life-ai', 'ajustes', 'entrenamiento',
] as const
export type Route = (typeof ROUTES)[number]

export type EditorKind =
  | 'event' | 'task' | 'exam' | 'studySession' | 'subject' | 'workout' | 'habit' | 'goal' | 'transaction' | 'exercise' | 'routine'

export interface EditorState {
  kind: EditorKind
  id?: ID
  /** valores iniciales para un registro nuevo */
  defaults?: Record<string, unknown> & { start?: DateTimeStr }
}

interface UIState {
  route: Route
  navigate: (r: Route, sub?: string) => void
  /** sub-sección de una página (p. ej. pestaña de Estudios) */
  sub: string | null
  setSub: (s: string | null) => void
  editor: EditorState | null
  openEditor: (e: EditorState) => void
  closeEditor: () => void
  paletteOpen: boolean
  setPalette: (v: boolean) => void
  quickOpen: boolean
  setQuick: (v: boolean) => void
  notificationsOpen: boolean
  setNotificationsOpen: (v: boolean) => void
}

function readHash(): { route: Route; sub: string | null } {
  const raw = (typeof window !== 'undefined' ? window.location.hash.replace(/^#\/?/, '') : '') || 'dashboard'
  const [r, s] = raw.split('--')
  const route = (ROUTES as readonly string[]).includes(r) ? (r as Route) : 'dashboard'
  return { route, sub: s ?? null }
}

export const useUI = create<UIState>((set) => ({
  ...readHash(),
  navigate: (route, sub) => {
    const hash = sub ? `${route}--${sub}` : route
    if (window.location.hash.replace('#', '') !== hash) {
      try {
        window.location.hash = hash
      } catch {
        /* sandbox */
      }
    }
    set({ route, sub: sub ?? null })
    document.getElementById('main-scroll')?.scrollTo({ top: 0 })
  },
  setSub: (sub) => {
    set((s) => {
      const hash = sub ? `${s.route}--${sub}` : s.route
      try {
        history.replaceState(null, '', `#${hash}`)
      } catch {
        /* noop */
      }
      return { sub }
    })
  },
  editor: null,
  openEditor: (editor) => set({ editor, quickOpen: false, paletteOpen: false }),
  closeEditor: () => set({ editor: null }),
  paletteOpen: false,
  setPalette: (paletteOpen) => set({ paletteOpen }),
  quickOpen: false,
  setQuick: (quickOpen) => set({ quickOpen }),
  notificationsOpen: false,
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
}))

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const { route, sub } = readHash()
    const cur = useUI.getState()
    if (cur.route !== route || cur.sub !== sub) useUI.setState({ route, sub })
  })
}
