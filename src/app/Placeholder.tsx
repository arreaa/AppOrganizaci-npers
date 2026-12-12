import { Hammer } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/ui/primitives'
import { ALL_NAV } from '@/components/layout/nav'
import type { Route } from './ui'

export function Placeholder({ route, phase }: { route: Route; phase: number }) {
  const nav = ALL_NAV.find((n) => n.route === route)
  return (
    <>
      <PageHeader title={nav?.label ?? route} icon={nav?.icon} />
      <div className="card">
        <EmptyState icon={Hammer} title={`Este módulo llega en la fase ${phase}`} description="Estoy construyendo LIFE OS por fases para que cada módulo funcione de verdad antes de pasar al siguiente." />
      </div>
    </>
  )
}
