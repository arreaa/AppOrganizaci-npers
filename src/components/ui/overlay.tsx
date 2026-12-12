import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, X, type LucideIcon } from 'lucide-react'
import { create } from 'zustand'
import { cn } from '@/lib/utils'
import { Button } from './primitives'

/* ─────────── Modal ─────────── */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', icon: Icon, className }: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  icon?: LucideIcon
  className?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  const widths = { sm: 'sm:max-w-[420px]', md: 'sm:max-w-[560px]', lg: 'sm:max-w-[760px]', xl: 'sm:max-w-[980px]' }
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className={cn('relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-card shadow-pop sm:rounded-3xl', widths[size], className)}
          >
            {(title || Icon) && (
              <div className="flex items-start gap-3 border-b border-line/70 px-5 py-4 sm:px-6">
                {Icon && (
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
                    <Icon size={18} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="text-[17px] font-semibold">{title}</h2>
                  {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
                </div>
                <button onClick={onClose} className="-mr-1 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-elevated hover:text-fg" aria-label="Cerrar">
                  <X size={18} />
                </button>
              </div>
            )}
            <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line/70 bg-bg2/50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ─────────── Confirmación global para acciones destructivas ─────────── */
interface ConfirmOpts {
  title: string
  description?: string
  confirmLabel?: string
  tone?: 'danger' | 'primary'
}
interface ConfirmState {
  opts: ConfirmOpts | null
  resolve: ((v: boolean) => void) | null
  ask: (o: ConfirmOpts) => Promise<boolean>
  close: (v: boolean) => void
}
export const useConfirmStore = create<ConfirmState>((set, get) => ({
  opts: null,
  resolve: null,
  ask: (opts) => new Promise<boolean>((resolve) => set({ opts, resolve })),
  close: (v) => {
    get().resolve?.(v)
    set({ opts: null, resolve: null })
  },
}))
export const confirm = (o: ConfirmOpts) => useConfirmStore.getState().ask(o)

export function ConfirmHost() {
  const { opts, close } = useConfirmStore()
  return (
    <Modal open={!!opts} onClose={() => close(false)} size="sm">
      {opts && (
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <div className={cn('grid h-12 w-12 place-items-center rounded-2xl', opts.tone === 'primary' ? 'bg-accent/12 text-accent' : 'bg-danger/12 text-danger')}>
            <AlertTriangle size={22} />
          </div>
          <h2 className="text-[17px] font-semibold">{opts.title}</h2>
          {opts.description && <p className="text-[13.5px] leading-relaxed text-muted">{opts.description}</p>}
          <div className="mt-3 flex w-full gap-2">
            <Button className="flex-1" onClick={() => close(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" variant={opts.tone === 'primary' ? 'primary' : 'danger'} onClick={() => close(true)} autoFocus>
              {opts.confirmLabel ?? 'Eliminar'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ─────────── Menú desplegable / contextual ─────────── */
export interface MenuItem {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  danger?: boolean
  shortcut?: string
  disabled?: boolean
}
export type MenuEntry = MenuItem | 'separator'

interface MenuState {
  open: boolean
  x: number
  y: number
  items: MenuEntry[]
  show: (x: number, y: number, items: MenuEntry[]) => void
  hide: () => void
}
export const useMenuStore = create<MenuState>((set) => ({
  open: false,
  x: 0,
  y: 0,
  items: [],
  show: (x, y, items) => set({ open: true, x, y, items }),
  hide: () => set({ open: false }),
}))

/** Abre un menú contextual en la posición del ratón (clic derecho) o bajo un botón. */
export function openMenu(e: React.MouseEvent, items: MenuEntry[]) {
  e.preventDefault()
  e.stopPropagation()
  const target = e.currentTarget as HTMLElement
  if (e.type === 'contextmenu') useMenuStore.getState().show(e.clientX, e.clientY, items)
  else {
    const r = target.getBoundingClientRect()
    useMenuStore.getState().show(r.right, r.bottom + 6, items)
  }
}

export function MenuHost() {
  const { open, x, y, items, hide } = useMenuStore()
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    let nx = x - (x + r.width > window.innerWidth - 8 ? r.width : 0)
    let ny = y
    if (ny + r.height > window.innerHeight - 8) ny = Math.max(8, y - r.height - 8)
    nx = Math.max(8, nx)
    setPos({ x: nx, y: ny })
  }, [open, x, y])
  useEffect(() => {
    if (!open) return
    const close = () => hide()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    window.addEventListener('pointerdown', close)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, hide])
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.12 }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-[90] min-w-[200px] rounded-xl border border-line bg-elevated p-1 shadow-pop"
          style={{ left: pos.x, top: pos.y }}
          role="menu"
        >
          {items.map((it, i) =>
            it === 'separator' ? (
              <div key={i} className="my-1 h-px bg-line" />
            ) : (
              <button
                key={i}
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  hide()
                  it.onSelect()
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:opacity-40',
                  it.danger ? 'text-danger hover:bg-danger/12' : 'text-fg hover:bg-line/60',
                )}
              >
                {it.icon && <it.icon size={15} className={it.danger ? '' : 'text-muted'} />}
                <span className="flex-1">{it.label}</span>
                {it.shortcut && <span className="text-[11px] text-faint">{it.shortcut}</span>}
              </button>
            ),
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
