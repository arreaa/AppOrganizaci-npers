import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'sonner'
import { Bell, Plus, AlertTriangle } from 'lucide-react'
import { useUI, type Route } from './ui'
import { useTheme } from './useTheme'
import { useShortcuts } from './useShortcuts'
import { ShortcutsHelp } from './ShortcutsHelp'
import { Placeholder } from './Placeholder'
import { useStore } from '@/data/store'
import { storageAvailable } from '@/data/persistence'
import { Sidebar } from '@/components/layout/Sidebar'
import { MobileTabbar, MobileTopbar } from '@/components/layout/MobileNav'
import { ConfirmHost, MenuHost } from '@/components/ui/overlay'
import { Button, Skeleton } from '@/components/ui/primitives'
import { EditorHost } from '@/features/editors/EditorHost'
import { QuickCreate } from '@/features/editors/QuickCreate'
import { CommandPalette } from '@/features/search/CommandPalette'
import { Dashboard } from '@/features/dashboard/Dashboard'
import { useUnreadCount } from '@/features/notifications/useNotifications'
import { PAGES } from './pages'
import { PomodoroEngine } from '@/features/study/PomodoroEngine'

function Page({ route }: { route: Route }) {
  const P = PAGES[route]
  if (P) return <P />
  if (route === 'dashboard') return <Dashboard />
  const phase: Partial<Record<Route, number>> = { agenda: 2, estudios: 2, gym: 3, entrenamiento: 3, habitos: 4, objetivos: 4, estadisticas: 4, finanzas: 4, ajustes: 5, 'life-ai': 5 }
  return <Placeholder route={route} phase={phase[route] ?? 2} />
}

export default function App() {
  useTheme()
  const hydrated = useStore((s) => s.hydrated)
  const route = useUI((s) => s.route)
  const [help, setHelp] = useState(false)
  const openHelp = useCallback(() => setHelp(true), [])
  useShortcuts(openHelp)
  const [storageError, setStorageError] = useState(false)
  useEffect(() => {
    const on = () => setStorageError(true)
    window.addEventListener('lifeos:storage-error', on)
    return () => window.removeEventListener('lifeos:storage-error', on)
  }, [])
  const fullscreen = route === 'entrenamiento'

  return (
    <div className="flex min-h-dvh">
      {!fullscreen && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        {!fullscreen && <MobileTopbar />}
        {(!storageAvailable || storageError) && (
          <div className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-[12.5px] text-warning">
            <AlertTriangle size={14} />
            {storageError ? 'No se pudo guardar en este navegador (almacenamiento lleno o bloqueado). Exporta tus datos desde Configuración.' : 'Este navegador bloquea el almacenamiento local: los cambios se perderán al recargar. Abre LIFE OS en una pestaña normal para guardarlos.'}
          </div>
        )}
        <main id="main-scroll" className={fullscreen ? 'flex-1' : 'flex-1 pb-28 lg:pb-10'}>
          {!fullscreen && <DesktopTopbar />}
          <div className={fullscreen ? '' : 'mx-auto w-full max-w-[1320px] px-4 pt-5 sm:px-6 lg:px-10 lg:pt-2'}>
            {!hydrated ? (
              <LoadingSkeleton />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div key={route} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
                  <Page route={route} />
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>
      </div>
      {!fullscreen && <MobileTabbar />}
      <EditorHost />
      <QuickCreate />
      <CommandPalette />
      <ConfirmHost />
      <MenuHost />
      <NotificationsSlot />
      <PomodoroEngine />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <ThemedToaster />
    </div>
  )
}

function DesktopTopbar() {
  const { setNotificationsOpen, setQuick } = useUI()
  const unread = useUnreadCount()
  return (
    <div className="mx-auto hidden h-14 w-full max-w-[1320px] items-center justify-end gap-1.5 px-10 lg:flex">
      <button onClick={() => setNotificationsOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-elevated hover:text-fg" aria-label="Notificaciones" title="Notificaciones">
        <Bell size={18} />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9.5px] font-bold text-white">{unread}</span>}
      </button>
      <Button size="sm" variant="primary" icon={Plus} onClick={() => setQuick(true)}>Crear</Button>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-48 rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    </div>
  )
}

function ThemedToaster() {
  const theme = useStore((s) => s.settings.theme)
  return (
    <Toaster
      theme={theme === 'light' ? 'light' : 'dark'}
      position="bottom-right"
      offset={{ bottom: 24 }}
      mobileOffset={{ bottom: 92 }}
      toastOptions={{
        classNames: {
          toast: '!rounded-2xl !border !border-line !bg-elevated !text-fg !shadow-pop !font-sans',
          description: '!text-muted',
          actionButton: '!bg-accent !text-white !rounded-lg',
        },
      }}
    />
  )
}

/** Panel de notificaciones + motor de avisos. */
function NotificationsSlot(): ReactNode {
  const P = PAGES.__notifications
  return P ? <P /> : null
}
