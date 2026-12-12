import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, LayoutDashboard, CalendarDays, Dumbbell, LayoutGrid, Search, Bell } from 'lucide-react'
import { useUI, type Route } from '@/app/ui'
import { useStore } from '@/data/store'
import { cn } from '@/lib/utils'
import { ALL_NAV } from './nav'
import { LogoMark } from './Logo'
import { Avatar } from './Avatar'
import { useUnreadCount } from '@/features/notifications/useNotifications'

export function MobileTopbar() {
  const { setPalette, setNotificationsOpen, navigate } = useUI()
  const user = useStore((s) => s.db.user)
  const unread = useUnreadCount()
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line/60 bg-bg/80 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <button onClick={() => navigate('dashboard')} className="flex items-center gap-2" aria-label="Inicio">
        <LogoMark size={28} />
        <span className="font-display text-[15px] font-bold tracking-[0.02em]">LIFE OS</span>
      </button>
      <div className="flex items-center gap-1">
        <button onClick={() => setPalette(true)} className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-elevated" aria-label="Buscar">
          <Search size={19} />
        </button>
        <button onClick={() => setNotificationsOpen(true)} className="relative grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-elevated" aria-label="Notificaciones">
          <Bell size={19} />
          {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-bg" />}
        </button>
        <button onClick={() => navigate('ajustes')} aria-label="Perfil" className="ml-1">
          <Avatar name={user.name} src={user.avatar} size={30} />
        </button>
      </div>
    </header>
  )
}

const TABS: { route: Route; label: string; icon: typeof Plus }[] = [
  { route: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { route: 'agenda', label: 'Agenda', icon: CalendarDays },
  { route: 'gym', label: 'Gym', icon: Dumbbell },
]

export function MobileTabbar() {
  const { route, navigate, setQuick } = useUI()
  const [more, setMore] = useState(false)
  if (route === 'entrenamiento') return null
  const tab = (t: (typeof TABS)[number]) => {
    const active = route === t.route
    return (
      <button key={t.route} onClick={() => navigate(t.route)} className={cn('flex flex-1 flex-col items-center gap-1 py-1.5 text-[10.5px] font-medium', active ? 'text-fg' : 'text-faint')}>
        <t.icon size={21} strokeWidth={active ? 2.3 : 1.9} className={active ? 'text-accent' : ''} />
        {t.label}
      </button>
    )
  }
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-bg2/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-16 max-w-lg items-center px-2">
          {tab(TABS[0])}
          {tab(TABS[1])}
          <div className="flex flex-1 justify-center">
            <button onClick={() => setQuick(true)} className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-white shadow-glow active:scale-95" aria-label="Crear">
              <Plus size={24} strokeWidth={2.4} />
            </button>
          </div>
          {tab(TABS[2])}
          <button onClick={() => setMore(true)} className={cn('flex flex-1 flex-col items-center gap-1 py-1.5 text-[10.5px] font-medium', !['dashboard', 'agenda', 'gym'].includes(route) ? 'text-fg' : 'text-faint')}>
            <LayoutGrid size={21} className={!['dashboard', 'agenda', 'gym'].includes(route) ? 'text-accent' : ''} />
            Más
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {more && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-card p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
              <div className="grid grid-cols-3 gap-2">
                {ALL_NAV.map((n) => (
                  <button
                    key={n.route}
                    onClick={() => {
                      setMore(false)
                      navigate(n.route)
                    }}
                    className={cn('flex flex-col items-center gap-2 rounded-2xl border p-3.5 text-[12px] font-medium', route === n.route ? 'border-accent/40 bg-accent/10 text-fg' : 'border-line/70 bg-bg2 text-muted')}
                  >
                    <n.icon size={21} className={route === n.route ? 'text-accent' : ''} />
                    {n.label}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
