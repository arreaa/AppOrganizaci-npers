import { CalendarPlus, CheckSquare, ClipboardList, Dumbbell, GraduationCap, ListChecks, Target, Wallet, Zap } from 'lucide-react'
import { motion } from 'framer-motion'
import { Modal } from '@/components/ui/overlay'
import { useUI, type EditorKind } from '@/app/ui'

const OPTIONS: { kind: EditorKind; label: string; desc: string; icon: typeof Zap; color: string; key: string }[] = [
  { kind: 'event', label: 'Evento', desc: 'Algo en tu agenda', icon: CalendarPlus, color: '#8B7CFF', key: 'E' },
  { kind: 'task', label: 'Tarea', desc: 'Algo por hacer', icon: CheckSquare, color: '#69A8FF', key: 'T' },
  { kind: 'studySession', label: 'Sesión de estudio', desc: 'Bloque de estudio', icon: ClipboardList, color: '#69A8FF', key: 'S' },
  { kind: 'exam', label: 'Examen', desc: 'Con cuenta atrás', icon: GraduationCap, color: '#E8A45B', key: 'X' },
  { kind: 'workout', label: 'Entrenamiento', desc: 'Programar sesión', icon: Dumbbell, color: '#65C995', key: 'W' },
  { kind: 'habit', label: 'Hábito', desc: 'Rutina diaria', icon: ListChecks, color: '#D98BD0', key: 'H' },
  { kind: 'goal', label: 'Objetivo', desc: 'Meta a medio plazo', icon: Target, color: '#3FC2BC', key: 'O' },
  { kind: 'transaction', label: 'Movimiento', desc: 'Gasto o ingreso', icon: Wallet, color: '#C7B26A', key: 'M' },
]

export function QuickCreate() {
  const { quickOpen, setQuick, openEditor } = useUI()
  return (
    <Modal open={quickOpen} onClose={() => setQuick(false)} title="Crear" description="¿Qué quieres añadir?" icon={Zap} size="md">
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        onKeyDown={(e) => {
          const o = OPTIONS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
          if (o) {
            e.preventDefault()
            openEditor({ kind: o.kind })
          }
        }}
      >
        {OPTIONS.map((o, i) => (
          <motion.button
            key={o.kind}
            autoFocus={i === 0}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.025 }}
            onClick={() => openEditor({ kind: o.kind })}
            className="group relative flex flex-col items-start gap-3 rounded-2xl border border-line/70 bg-bg2 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-line hover:bg-elevated"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${o.color} 16%, transparent)`, color: o.color }}>
              <o.icon size={18} />
            </span>
            <span>
              <span className="block text-[13.5px] font-semibold">{o.label}</span>
              <span className="block text-[11.5px] text-muted">{o.desc}</span>
            </span>
            <span className="kbd absolute right-2.5 top-2.5 opacity-0 transition-opacity group-hover:opacity-100">{o.key}</span>
          </motion.button>
        ))}
      </div>
    </Modal>
  )
}
