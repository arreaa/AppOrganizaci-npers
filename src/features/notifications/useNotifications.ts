import { useEffect } from 'react'
import { useStore } from '@/data/store'
import { dueNow, showSystemNotification } from './engine'
import { subDays } from 'date-fns'

export function useUnreadCount() {
  return useStore((s) => s.db.notifications.filter((n) => !n.readAt && new Date(n.triggerAt) <= new Date()).length)
}

/** Ejecuta el motor de avisos cada minuto mientras la app está abierta. */
export function useNotificationEngine() {
  const hydrated = useStore((s) => s.hydrated)
  useEffect(() => {
    if (!hydrated) return
    const tick = () => {
      const { db, settings, insertMany, update } = useStore.getState()
      const due = dueNow(db, settings)
      if (due.length) {
        const rows = insertMany(
          'notifications',
          due.map((c) => ({ kind: c.kind, title: c.title, body: c.body, sourceId: c.sourceId, dedupeKey: c.dedupeKey, triggerAt: c.triggerAt.toISOString(), readAt: null, deliveredToSystem: false, demo: c.demo })),
        )
        // Sólo los avisos recientes (últimos 10 min) se envían al sistema, para no lanzar una ráfaga al abrir la app.
        if (settings.notifications.system) {
          const recent = Date.now() - 10 * 60_000
          for (const r of rows) {
            if (new Date(r.triggerAt).getTime() >= recent && showSystemNotification(r)) update('notifications', r.id, { deliveredToSystem: true })
          }
        }
      }
      // Limpieza: avisos leídos de hace más de 30 días
      const cutoff = subDays(new Date(), 30).toISOString()
      const old = db.notifications.filter((n) => n.readAt && n.readAt < cutoff)
      if (old.length) useStore.setState((s) => ({ db: { ...s.db, notifications: s.db.notifications.filter((n) => !old.includes(n)) } }))
    }
    tick()
    const id = window.setInterval(tick, 60_000)
    const onVis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [hydrated])
}
