import { useEffect, useState } from 'react'
import { Pause, Play, Timer } from 'lucide-react'
import { useUI } from '@/app/ui'
import { formatDuration } from '@/lib/utils'
import { pomoRemaining, usePomodoro } from './pomodoro'

/** Mantiene el Pomodoro funcionando en toda la app y muestra un acceso flotante. */
export function PomodoroEngine() {
  const pomo = usePomodoro()
  const { route, sub, navigate } = useUI()
  const [, force] = useState(0)
  useEffect(() => {
    if (!pomo.running) return
    const t = setInterval(() => {
      usePomodoro.getState().tick()
      force((x) => x + 1)
    }, 500)
    return () => clearInterval(t)
  }, [pomo.running])
  useEffect(() => {
    if (pomo.running) document.title = `${formatDuration(pomoRemaining(pomo))} · LIFE OS`
    else document.title = 'LIFE OS'
  })
  const onPlanner = route === 'estudios' && sub === 'planner'
  if (!pomo.running || onPlanner || route === 'entrenamiento') return null
  return (
    <div className="fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-2xl border border-line bg-elevated/95 p-1.5 pl-3 shadow-pop backdrop-blur lg:bottom-6">
      <button onClick={() => navigate('estudios', 'planner')} className="flex items-center gap-2 text-[13px] font-semibold tabular">
        <Timer size={15} className={pomo.mode === 'focus' ? 'text-accent' : 'text-success'} />
        {formatDuration(pomoRemaining(pomo))}
      </button>
      <button onClick={() => (pomo.running ? pomo.pause() : pomo.start())} className="grid h-8 w-8 place-items-center rounded-xl bg-line/60" aria-label="Pausar">
        {pomo.running ? <Pause size={14} /> : <Play size={14} />}
      </button>
    </div>
  )
}
