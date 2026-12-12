import { Keyboard } from 'lucide-react'
import { Modal } from '@/components/ui/overlay'

const ROWS: [string, string[]][] = [
  ['Buscar y comandos', ['⌘/Ctrl', 'K']],
  ['Buscar', ['/']],
  ['Crear (menú rápido)', ['C']],
  ['Contraer barra lateral', ['[']],
  ['Ir al Dashboard', ['G', 'D']],
  ['Ir a la Agenda', ['G', 'A']],
  ['Ir a Estudios', ['G', 'E']],
  ['Ir a Gym Manager', ['G', 'G']],
  ['Ir a Hábitos', ['G', 'H']],
  ['Ir a Objetivos', ['G', 'O']],
  ['Ir a Estadísticas', ['G', 'S']],
  ['Ir a Finanzas', ['G', 'F']],
  ['Ir a Configuración', ['G', ',']],
  ['Agenda: hoy / anterior / siguiente', ['T', '←', '→']],
  ['Agenda: día / semana / mes / próximos', ['1', '2', '3', '4']],
  ['Cerrar ventana', ['Esc']],
]

export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Atajos de teclado" icon={Keyboard} size="sm">
      <ul className="flex flex-col divide-y divide-line/60">
        {ROWS.map(([l, keys]) => (
          <li key={l} className="flex items-center justify-between py-2 text-[13px]">
            <span className="text-fg/90">{l}</span>
            <span className="flex gap-1">{keys.map((k) => <span key={k} className="kbd">{k}</span>)}</span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
