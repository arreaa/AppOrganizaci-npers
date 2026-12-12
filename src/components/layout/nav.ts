import {
  LayoutDashboard, CalendarDays, GraduationCap, Dumbbell, ListChecks, Target, ChartNoAxesColumn, Wallet, Settings, Sparkles,
  type LucideIcon,
} from 'lucide-react'
import type { Route } from '@/app/ui'

export interface NavItem {
  route: Route
  label: string
  icon: LucideIcon
  shortcut?: string
}

export const NAV: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, shortcut: 'G D' },
  { route: 'agenda', label: 'Agenda', icon: CalendarDays, shortcut: 'G A' },
  { route: 'estudios', label: 'Estudios', icon: GraduationCap, shortcut: 'G E' },
  { route: 'gym', label: 'Gym Manager', icon: Dumbbell, shortcut: 'G G' },
  { route: 'habitos', label: 'Hábitos', icon: ListChecks, shortcut: 'G H' },
  { route: 'objetivos', label: 'Objetivos', icon: Target, shortcut: 'G O' },
  { route: 'estadisticas', label: 'Estadísticas', icon: ChartNoAxesColumn, shortcut: 'G S' },
  { route: 'finanzas', label: 'Finanzas', icon: Wallet, shortcut: 'G F' },
]

export const NAV_SECONDARY: NavItem[] = [
  { route: 'life-ai', label: 'Life AI', icon: Sparkles },
  { route: 'ajustes', label: 'Configuración', icon: Settings, shortcut: 'G ,' },
]

export const ALL_NAV = [...NAV, ...NAV_SECONDARY]
