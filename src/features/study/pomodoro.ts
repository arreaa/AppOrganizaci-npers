import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { toast } from 'sonner'
import { localAdapter } from '@/data/persistence'
import { useStore } from '@/data/store'
import { toDTStr } from '@/lib/dates'

export type PomoMode = 'focus' | 'short' | 'long'

interface PomoState {
  mode: PomoMode
  running: boolean
  /** timestamp (ms) en que termina el bloque actual si está en marcha */
  endsAt: number | null
  /** segundos restantes cuando está en pausa */
  remaining: number
  cycle: number // focos completados en esta ronda
  sessionId: string | null
  subjectId: string | null
  start: () => void
  pause: () => void
  reset: () => void
  skip: () => void
  setMode: (m: PomoMode) => void
  link: (sessionId: string | null, subjectId: string | null) => void
  tick: () => void
}

const minutesFor = (m: PomoMode) => {
  const p = useStore.getState().settings.pomodoro
  return m === 'focus' ? p.focus : m === 'short' ? p.short : p.long
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    ;[0, 0.22, 0.44].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.2)
    })
  } catch {
    /* sin audio */
  }
}

/** Registra un bloque de foco completado como tiempo real de estudio. */
function logFocus(minutes: number, sessionId: string | null, subjectId: string | null) {
  const s = useStore.getState()
  const sess = sessionId ? s.db.studySessions.find((x) => x.id === sessionId) : undefined
  if (sess) {
    const actual = sess.actualMinutes + minutes
    s.update('studySessions', sess.id, {
      actualMinutes: actual,
      pomodoros: sess.pomodoros + 1,
      status: actual >= sess.durationMinutes ? 'completed' : 'in_progress',
    })
    return sess.id
  }
  const start = toDTStr(new Date(Date.now() - minutes * 60000))
  const row = s.insert('studySessions', {
    subjectId, start, durationMinutes: minutes, actualMinutes: minutes, objective: 'Pomodoro', status: 'completed', notes: '', pomodoros: 1,
  })
  return row.id
}

export const usePomodoro = create<PomoState>()(
  persist(
    (set, get) => ({
      mode: 'focus',
      running: false,
      endsAt: null,
      remaining: 25 * 60,
      cycle: 0,
      sessionId: null,
      subjectId: null,
      start: () => {
        const { remaining } = get()
        set({ running: true, endsAt: Date.now() + remaining * 1000 })
      },
      pause: () => {
        const { endsAt } = get()
        set({ running: false, endsAt: null, remaining: endsAt ? Math.max(0, Math.round((endsAt - Date.now()) / 1000)) : get().remaining })
      },
      reset: () => set({ running: false, endsAt: null, remaining: minutesFor(get().mode) * 60 }),
      setMode: (mode) => set({ mode, running: false, endsAt: null, remaining: minutesFor(mode) * 60 }),
      skip: () => completeBlock(set, get, true),
      link: (sessionId, subjectId) => set({ sessionId, subjectId }),
      tick: () => {
        const { running, endsAt } = get()
        if (running && endsAt && Date.now() >= endsAt) completeBlock(set, get, false)
      },
    }),
    {
      name: 'lifeos:pomodoro',
      storage: createJSONStorage(() => localAdapter),
      partialize: (s) => ({ mode: s.mode, running: s.running, endsAt: s.endsAt, remaining: s.remaining, cycle: s.cycle, sessionId: s.sessionId, subjectId: s.subjectId }),
    },
  ),
)

type Setter = (p: Partial<PomoState>) => void
function completeBlock(set: Setter, get: () => PomoState, skipped: boolean) {
  const st = get()
  const cfg = useStore.getState().settings.pomodoro
  if (st.mode === 'focus') {
    // si se salta, registra sólo el tiempo realmente transcurrido
    const total = cfg.focus * 60
    const left = st.running && st.endsAt ? Math.max(0, (st.endsAt - Date.now()) / 1000) : st.remaining
    const done = skipped ? Math.round((total - left) / 60) : cfg.focus
    let sessionId = st.sessionId
    if (done >= 1) sessionId = logFocus(done, st.sessionId, st.subjectId)
    const cycle = st.cycle + 1
    const next: PomoMode = cycle % cfg.cyclesBeforeLong === 0 ? 'long' : 'short'
    if (!skipped) {
      beep()
      toast.success('¡Bloque de foco completado!', { description: `${done} min registrados. Toca descansar.` })
    }
    set({ mode: next, cycle, sessionId, remaining: (next === 'long' ? cfg.long : cfg.short) * 60, running: cfg.autoStartBreaks && !skipped, endsAt: cfg.autoStartBreaks && !skipped ? Date.now() + (next === 'long' ? cfg.long : cfg.short) * 60000 : null })
  } else {
    if (!skipped) {
      beep()
      toast('Descanso terminado', { description: 'Cuando quieras, empieza otro bloque.' })
    }
    set({ mode: 'focus', remaining: cfg.focus * 60, running: false, endsAt: null })
  }
}

export function pomoRemaining(s: Pick<PomoState, 'running' | 'endsAt' | 'remaining'>) {
  return s.running && s.endsAt ? Math.max(0, Math.round((s.endsAt - Date.now()) / 1000)) : s.remaining
}
