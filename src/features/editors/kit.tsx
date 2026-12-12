import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Trash2, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/primitives'
import { Modal, confirm } from '@/components/ui/overlay'
import { useStore } from '@/data/store'
import type { DB, TableName } from '@/data/types'
import { cn } from '@/lib/utils'

export function useFormState<T extends object>(initial: T) {
  const [v, setV] = useState<T>(initial)
  const set = <K extends keyof T>(k: K, val: T[K]) => setV((p) => ({ ...p, [k]: val }))
  return [v, set, setV] as const
}

export function EditorModal({ open, onClose, title, icon, children, onSave, onDelete, extra, saveLabel = 'Guardar', size = 'md', canSave = true }: {
  open: boolean
  onClose: () => void
  title: string
  icon?: LucideIcon
  children: ReactNode
  onSave: () => void
  onDelete?: () => void
  extra?: ReactNode
  saveLabel?: string
  size?: 'sm' | 'md' | 'lg'
  canSave?: boolean
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      icon={icon}
      size={size}
      footer={
        <>
          {onDelete && <Button variant="danger" icon={Trash2} onClick={onDelete} className="mr-auto">Eliminar</Button>}
          {extra}
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={onSave} disabled={!canSave}>
            {saveLabel}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (canSave) onSave()
        }}
        className="flex flex-col gap-4"
      >
        {children}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

/** Elimina con confirmación y ofrece "Deshacer" restaurando la instantánea previa. */
export async function deleteWithUndo(table: TableName, id: string, what: string, opts: { title?: string; description?: string; skipConfirm?: boolean } = {}) {
  if (!opts.skipConfirm) {
    const ok = await confirm({
      title: opts.title ?? `¿Eliminar ${what}?`,
      description: opts.description ?? 'Podrás deshacerlo justo después desde el aviso inferior.',
    })
    if (!ok) return false
  }
  const s = useStore.getState()
  const snapshot: DB = s.db
  s.remove(table, id)
  toast.success(`${capitalizeFirst(what)} eliminado`, {
    action: { label: 'Deshacer', onClick: () => useStore.getState().replaceDB(snapshot) },
  })
  return true
}

const capitalizeFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function ChipSelect<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; color?: string; icon?: LucideIcon }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn('flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-all', active ? 'border-transparent text-fg' : 'border-line text-muted hover:text-fg')}
            style={active ? { background: `color-mix(in srgb, ${o.color ?? 'rgb(var(--accent))'} 20%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${o.color ?? 'rgb(var(--accent))'} 55%, transparent)` } : undefined}
          >
            {o.icon ? <o.icon size={14} style={{ color: o.color }} /> : o.color && <span className="h-2 w-2 rounded-full" style={{ background: o.color }} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Row2({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', className)}>{children}</div>
}
export function Row3({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
}
