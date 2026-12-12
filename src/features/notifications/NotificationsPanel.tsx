import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, BellOff, CheckCheck, Trash2, X, GraduationCap, ListTodo, Dumbbell, CalendarDays, Repeat2, Target, Clock, Settings2, Monitor } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatDistanceToNowStrict } from 'date-fns'
import { es } from 'date-fns/locale'
import { useStore } from '@/data/store'
import { useUI, type EditorKind } from '@/app/ui'
import type { AppNotification, NotificationKind } from '@/data/types'
import { Button, EmptyState, IconButton, Segmented } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { fmt } from '@/lib/dates'
import { upcoming } from './engine'
import { useNotificationEngine } from './useNotifications'

const KIND: Record<NotificationKind, { icon: LucideIcon; color: string; editor: EditorKind; label: string }> = {
  exam: { icon: GraduationCap, color: '#69A8FF', editor: 'exam', label: 'Examen' },
  task: { icon: ListTodo, color: '#8B7CFF', editor: 'task', label: 'Tarea' },
  workout: { icon: Dumbbell, color: '#65C995', editor: 'workout', label: 'Entreno' },
  event: { icon: CalendarDays, color: '#E8A45B', editor: 'event', label: 'Evento' },
  habit: { icon: Repeat2, color: '#D98BD0', editor: 'habit', label: 'Hábito' },
  goal: { icon: Target, color: '#3FC2BC', editor: 'goal', label: 'Objetivo' },
}

/** Panel lateral de avisos + motor que los genera. Se monta una sola vez en App. */
export function NotificationsPanel() {
  useNotificationEngine()
  const open = useUI((s) => s.notificationsOpen)
  const setOpen = useUI((s) => s.setNotificationsOpen)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <motion.aside
            role="dialog"
            aria-label="Notificaciones"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            className="absolute bottom-0 right-0 top-0 flex w-full max-w-[420px] flex-col border-l border-line bg-bg2 shadow-pop"
          >
            <PanelBody onClose={() => setOpen(false)} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function PanelBody({ onClose }: { onClose: () => void }) {
  const notifications = useStore((s) => s.db.notifications)
  const db = useStore((s) => s.db)
  const settings = useStore((s) => s.settings)
  const update = useStore((s) => s.update)
  const { openEditor, navigate } = useUI()
  const [tab, setTab] = useState<'inbox' | 'upcoming'>('inbox')
  const [now] = useState(() => new Date())

  const list = useMemo(() => notifications.filter((n) => new Date(n.triggerAt) <= now).sort((a, b) => b.triggerAt.localeCompare(a.triggerAt)), [notifications, now])
  const next = useMemo(() => (tab === 'upcoming' ? upcoming(db, settings, 48, now) : []), [tab, db, settings, now])
  const unread = list.filter((n) => !n.readAt).length

  const markAll = () => useStore.setState((s) => ({ db: { ...s.db, notifications: s.db.notifications.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })) } }))
  const clearRead = () => useStore.setState((s) => ({ db: { ...s.db, notifications: s.db.notifications.filter((n) => !n.readAt) } }))
  const openSource = (n: Pick<AppNotification, 'kind' | 'sourceId'> & { id?: string }) => {
    if (n.id) update('notifications', n.id, { readAt: new Date().toISOString() })
    const k = KIND[n.kind]
    const exists = (db[({ exam: 'exams', task: 'tasks', workout: 'workoutSessions', event: 'events', habit: 'habits', goal: 'goals' } as const)[n.kind]] as { id: string }[]).some((r) => r.id === n.sourceId)
    if (!exists) return
    onClose()
    openEditor({ kind: k.editor, id: n.sourceId })
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Bell size={18} className="text-accent" />
          <h2 className="text-[17px] font-semibold">Notificaciones</h2>
          {unread > 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent tabular">{unread}</span>}
        </div>
        <div className="flex items-center gap-1">
          <IconButton icon={Settings2} label="Preferencias de avisos" size="icon-sm" variant="ghost" onClick={() => { onClose(); navigate('ajustes', 'notificaciones') }} />
          <IconButton icon={X} label="Cerrar" size="icon-sm" variant="ghost" onClick={onClose} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-5 pt-4">
        <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: 'inbox', label: 'Recibidas' }, { value: 'upcoming', label: 'Próximas 48 h' }]} />
        {tab === 'inbox' && list.length > 0 && (
          <div className="flex gap-1">
            <Button size="xs" variant="ghost" icon={CheckCheck} onClick={markAll} disabled={!unread}>Leer todo</Button>
            <IconButton icon={Trash2} label="Borrar leídas" size="icon-sm" variant="ghost" onClick={clearRead} />
          </div>
        )}
      </div>

      {!settings.notifications.enabled && (
        <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3 text-[12.5px] text-warning">
          <BellOff size={15} className="mt-0.5 shrink-0" />
          <span>Los avisos están desactivados. Actívalos en Configuración → Notificaciones.</span>
        </div>
      )}

      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3">
        {tab === 'inbox' ? (
          list.length === 0 ? (
            <EmptyState icon={Bell} title="Sin avisos por ahora" description="Aquí aparecerán los recordatorios de exámenes, tareas, entrenos, eventos, hábitos y objetivos según tus preferencias." />
          ) : (
            <ul className="flex flex-col gap-1">
              {list.map((n) => {
                const k = KIND[n.kind]
                return (
                  <li key={n.id}>
                    <button onClick={() => openSource(n)} className={cn('group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-elevated', !n.readAt && 'bg-card')}>
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${k.color}22`, color: k.color }}>
                        <k.icon size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className={cn('truncate text-[13.5px]', n.readAt ? 'text-muted' : 'font-medium text-fg')}>{n.title}</span>
                          {!n.readAt && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="No leída" />}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{n.body}</span>
                        <span className="mt-1 flex items-center gap-2 text-[11px] text-faint">
                          {k.label} · {formatDistanceToNowStrict(new Date(n.triggerAt), { locale: es, addSuffix: true })}
                          {n.deliveredToSystem && <span className="inline-flex items-center gap-1" title="También se mostró como notificación del sistema"><Monitor size={11} /> sistema</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )
        ) : next.length === 0 ? (
          <EmptyState icon={Clock} title="Nada programado" description="No hay avisos previstos en las próximas 48 horas con tus preferencias actuales." />
        ) : (
          <ul className="flex flex-col gap-1">
            {next.map((c) => {
              const k = KIND[c.kind]
              return (
                <li key={c.dedupeKey}>
                  <button onClick={() => openSource(c)} className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-elevated">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${k.color}22`, color: k.color }}>
                      <k.icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium">{c.title}</span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">{c.body}</span>
                      <span className="mt-1 block text-[11px] text-faint">Aviso el {fmt(c.triggerAt, settings.timeFormat === '12h' ? "EEE d · h:mm a" : "EEE d · HH:mm")}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <p className="border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-faint">
        Los avisos se calculan con tus datos mientras LIFE OS está abierto. Para recibirlos con la app cerrada hace falta un servidor de notificaciones push (ver README).
      </p>
    </>
  )
}
