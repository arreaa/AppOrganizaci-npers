import { cloudEnabled } from '@/data/sync/client'
import { signOut, useCloud } from '@/data/sync/cloud'
import { motion } from 'framer-motion'
import { PanelLeftClose, PanelLeftOpen, Plus, Search, Dumbbell, Settings, Download, Moon, Sun, LogOut } from 'lucide-react'
import { useUI } from '@/app/ui'
import { useStore } from '@/data/store'
import { cn } from '@/lib/utils'
import { Logo, LogoMark } from './Logo'
import { NAV, NAV_SECONDARY, type NavItem } from './nav'
import { Avatar } from './Avatar'
import { openMenu } from '@/components/ui/overlay'

export function Sidebar() {
  const collapsed = useStore((s) => s.settings.sidebarCollapsed)
  const setSettings = useStore((s) => s.setSettings)
  const user = useStore((s) => s.db.user)
  const theme = useStore((s) => s.settings.theme)
  const activeWorkout = useStore((s) => s.db.workoutSessions.find((w) => w.status === 'in_progress'))
  const { route, navigate, setPalette, setQuick } = useUI()

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 248 }}
      transition={{ type: 'spring', stiffness: 400, damping: 40 }}
      className="sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-line/70 bg-bg2/80 backdrop-blur-xl lg:flex"
    >
      <div className={cn('flex h-16 items-center', collapsed ? 'justify-center px-0' : 'justify-between px-4')}>
        {collapsed ? (
          <button onClick={() => navigate('dashboard')} aria-label="Ir al dashboard">
            <LogoMark />
          </button>
        ) : (
          <button onClick={() => navigate('dashboard')} aria-label="Ir al dashboard">
            <Logo />
          </button>
        )}
        {!collapsed && (
          <button
            onClick={() => setSettings({ sidebarCollapsed: true })}
            className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-elevated hover:text-fg"
            aria-label="Contraer barra lateral"
            title="Contraer barra lateral ( [ )"
          >
            <PanelLeftClose size={17} />
          </button>
        )}
      </div>

      <div className={cn('flex flex-col gap-1.5 pb-3', collapsed ? 'px-3' : 'px-3')}>
        <button
          onClick={() => setPalette(true)}
          className={cn('flex h-9 items-center gap-2.5 rounded-xl border border-line/70 bg-card/60 text-[13px] text-muted transition-colors hover:border-line hover:text-fg', collapsed ? 'justify-center' : 'px-3')}
          title="Buscar (Ctrl K)"
        >
          <Search size={15} />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Buscar…</span>
              <span className="kbd">⌘K</span>
            </>
          )}
        </button>
        <button
          onClick={() => setQuick(true)}
          className={cn('flex h-9 items-center gap-2.5 rounded-xl bg-accent/12 text-[13px] font-medium text-accent transition-colors hover:bg-accent/20', collapsed ? 'justify-center' : 'px-3')}
          title="Crear (C)"
        >
          <Plus size={16} strokeWidth={2.4} />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Crear</span>
              <span className="kbd border-accent/30 bg-transparent text-accent">C</span>
            </>
          )}
        </button>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-3">
        {!collapsed && <div className="px-2.5 pb-1.5 pt-2 text-[11px] font-medium text-faint">Espacio</div>}
        <ul className="flex flex-col gap-0.5">
          {NAV.map((n) => (
            <NavButton key={n.route} item={n} active={route === n.route || (route === 'entrenamiento' && n.route === 'gym')} collapsed={collapsed} onClick={() => navigate(n.route)} />
          ))}
        </ul>
        {!collapsed && <div className="px-2.5 pb-1.5 pt-5 text-[11px] font-medium text-faint">Sistema</div>}
        {collapsed && <div className="mx-auto my-3 h-px w-8 bg-line" />}
        <ul className="flex flex-col gap-0.5">
          {NAV_SECONDARY.map((n) => (
            <NavButton key={n.route} item={n} active={route === n.route} collapsed={collapsed} onClick={() => navigate(n.route)} />
          ))}
        </ul>

        {activeWorkout && route !== 'entrenamiento' && (
          <button
            onClick={() => navigate('entrenamiento')}
            className={cn('mt-5 flex w-full items-center gap-2.5 rounded-xl border border-success/30 bg-success/10 text-left text-success', collapsed ? 'h-10 justify-center' : 'px-3 py-2.5')}
            title="Volver al entrenamiento"
          >
            <span className="relative grid h-7 w-7 place-items-center rounded-lg bg-success/15">
              <Dumbbell size={15} />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-success" />
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold">Entrenamiento en curso</span>
                <span className="block truncate text-[11.5px] opacity-80">{activeWorkout.title}</span>
              </span>
            )}
          </button>
        )}
      </nav>

      <div className={cn('border-t border-line/70 p-3', collapsed && 'flex flex-col items-center gap-2')}>
        {collapsed && (
          <button
            onClick={() => setSettings({ sidebarCollapsed: false })}
            className="grid h-9 w-9 place-items-center rounded-lg text-faint hover:bg-elevated hover:text-fg"
            aria-label="Expandir barra lateral"
            title="Expandir barra lateral ( [ )"
          >
            <PanelLeftOpen size={17} />
          </button>
        )}
        <button
          onClick={(e) =>
            openMenu(e, [
              { label: 'Configuración', icon: Settings, onSelect: () => navigate('ajustes') },
              { label: theme === 'light' ? 'Tema oscuro' : 'Tema claro', icon: theme === 'light' ? Moon : Sun, onSelect: () => setSettings({ theme: theme === 'light' ? 'dark' : 'light' }) },
              { label: 'Exportar datos', icon: Download, onSelect: () => navigate('ajustes', 'datos') },
              ...(cloudEnabled ? [{ label: 'Cerrar sesión', icon: LogOut, onSelect: () => { signOut() } }] : []),
            ])
          }
          className={cn('flex w-full items-center gap-2.5 rounded-xl text-left transition-colors hover:bg-elevated', collapsed ? 'justify-center p-1' : 'p-2')}
        >
          <Avatar name={user.name} src={user.avatar} size={32} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{user.name || 'Tu perfil'}</div>
              <div className="truncate text-[11.5px] text-faint">{cloudEnabled ? <SyncLabel /> : 'Perfil local'}</div>
            </div>
          )}
        </button>
      </div>
    </motion.aside>
  )
}

function NavButton({ item, active, collapsed, onClick }: { item: NavItem; active: boolean; collapsed: boolean; onClick: () => void }) {
  const Icon = item.icon
  return (
    <li>
      <button
        onClick={onClick}
        title={collapsed ? item.label : item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex h-9 w-full items-center gap-3 rounded-xl text-[13.5px] font-medium transition-colors',
          collapsed ? 'justify-center' : 'px-2.5',
          active ? 'text-fg' : 'text-muted hover:bg-elevated/70 hover:text-fg',
        )}
      >
        {active && (
          <motion.span
            layoutId="nav-active"
            className="absolute inset-0 rounded-xl border border-line/80 bg-card shadow-soft"
            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
          />
        )}
        {active && <motion.span layoutId="nav-bar" className="absolute -left-3 top-2 h-5 w-[3px] rounded-r-full bg-accent" />}
        <Icon size={17} strokeWidth={active ? 2.2 : 1.9} className={cn('relative', active && 'text-accent')} />
        {!collapsed && <span className="relative flex-1 text-left">{item.label}</span>}
      </button>
    </li>
  )
}

function SyncLabel() {
  const status = useCloud((s) => s.status)
  const email = useCloud((s) => s.session?.user.email)
  if (status === 'syncing') return <>Guardando…</>
  if (status === 'error') return <span className="text-warning">Sin sincronizar · reintentando</span>
  if (status === 'offline') return <span className="text-warning">Sin conexión</span>
  return <>{email ?? 'Cuenta'}</>
}
