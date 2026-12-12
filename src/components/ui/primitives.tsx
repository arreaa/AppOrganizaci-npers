import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/* ─────────── Button ─────────── */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'subtle'
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:brightness-110 shadow-[0_1px_0_rgb(255_255_255/0.15)_inset,0_6px_20px_-8px_rgb(var(--accent)/0.7)]',
  secondary: 'bg-elevated text-fg hover:bg-line/70 border border-line/70',
  outline: 'border border-line text-fg hover:bg-elevated',
  ghost: 'text-muted hover:text-fg hover:bg-elevated',
  subtle: 'bg-accent/12 text-accent hover:bg-accent/20',
  danger: 'bg-danger/12 text-danger hover:bg-danger/20',
}
const sizes: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-lg',
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-xl',
  lg: 'h-11 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
  'icon-sm': 'h-7 w-7 rounded-lg',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: LucideIcon
  iconRight?: LucideIcon
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, iconRight: IconR, className, children, loading, disabled, type = 'button', ...rest },
  ref,
) {
  const iconSize = size === 'xs' || size === 'icon-sm' ? 14 : size === 'lg' ? 18 : 16
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        Icon && <Icon size={iconSize} strokeWidth={2} />
      )}
      {children}
      {IconR && <IconR size={iconSize} strokeWidth={2} />}
    </button>
  )
})

export function IconButton({ icon, label, ...rest }: Omit<ButtonProps, 'children'> & { label: string; icon: LucideIcon }) {
  return <Button variant="ghost" size="icon" icon={icon} aria-label={label} title={label} {...rest} />
}

/* ─────────── Form controls ─────────── */
const fieldBase =
  'w-full rounded-xl border border-line bg-bg2 px-3 text-[14px] text-fg placeholder:text-faint transition-colors focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:opacity-50'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn(fieldBase, 'h-10', className)} {...p} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, 'min-h-[84px] resize-y py-2.5 leading-relaxed', className)} {...p} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(fieldBase, 'h-10 cursor-pointer appearance-none pr-9', className)} {...p}>
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  )
})

export function Field({ label, hint, error, children, className }: { label?: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-faint">{hint}</span> : null}
    </label>
  )
}

/* ─────────── Switch ─────────── */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors disabled:opacity-40',
        checked ? 'border-accent bg-accent' : 'border-line bg-elevated',
      )}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cn('h-[18px] w-[18px] rounded-full bg-white shadow', checked ? 'ml-[19px]' : 'ml-[2px]')} />
    </button>
  )
}

/* ─────────── Checkbox circular (estilo tareas) ─────────── */
export function CheckCircle({ checked, onChange, color, size = 20, label }: { checked: boolean; onChange: (v: boolean) => void; color?: string; size?: number; label?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? (checked ? 'Marcar como pendiente' : 'Marcar como completada')}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={cn(
        'group relative grid shrink-0 place-items-center rounded-full border-[1.5px] transition-all duration-200 active:scale-90',
        checked ? 'border-transparent' : 'border-faint hover:border-fg/60',
      )}
      style={{ width: size, height: size, background: checked ? color ?? 'rgb(var(--accent))' : undefined }}
    >
      <motion.span initial={false} animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
        <Check size={size * 0.62} strokeWidth={3} className="text-white" />
      </motion.span>
    </button>
  )
}

/* ─────────── Segmented control ─────────── */
export function Segmented<T extends string>({ value, onChange, options, size = 'md', className }: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; icon?: LucideIcon }[]
  size?: 'sm' | 'md'
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('inline-flex rounded-xl border border-line/70 bg-bg2 p-0.5', className)} role="tablist">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex items-center gap-1.5 rounded-[10px] font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              active ? 'text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[10px] bg-elevated shadow-sm ring-1 ring-line" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            {o.icon && <o.icon size={14} className="relative" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ─────────── Badge / Dot ─────────── */
export function Badge({ children, color, className, variant = 'soft' }: { children: ReactNode; color?: string; className?: string; variant?: 'soft' | 'outline' }) {
  const c = color ?? '#9298A4'
  return (
    <span
      className={cn('inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11.5px] font-medium', className)}
      style={variant === 'soft' ? { color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` } : { color: c, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} 40%, transparent)` }}
    >
      {children}
    </span>
  )
}

export function Dot({ color, className, size = 8 }: { color: string; className?: string; size?: number }) {
  return <span className={cn('inline-block shrink-0 rounded-full', className)} style={{ width: size, height: size, background: color }} />
}

/* ─────────── Progress ─────────── */
export function Progress({ value, color, className, height = 6 }: { value: number; color?: string; className?: string; height?: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-line/60', className)} style={{ height }}>
      <motion.div
        className="h-full rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${v}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        style={{ background: color ?? 'rgb(var(--accent))' }}
      />
    </div>
  )
}

export function Ring({ value, size = 64, stroke = 6, color, track, children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? 'rgb(var(--line) / 0.7)'} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color ?? 'rgb(var(--accent))'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  )
}

/* ─────────── Card ─────────── */
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('card', className)} {...rest}>
      {children}
    </div>
  )
}

export function CardHeader({ title, icon: Icon, action, subtitle, iconColor, className }: { title: ReactNode; icon?: LucideIcon; action?: ReactNode; subtitle?: ReactNode; iconColor?: string; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-5 pt-4', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${iconColor ?? 'rgb(var(--accent))'} 14%, transparent)`, color: iconColor ?? 'rgb(var(--accent))' }}>
            <Icon size={15} strokeWidth={2.2} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-semibold">{title}</h3>
          {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

/* ─────────── Empty state ─────────── */
export function EmptyState({ icon: Icon, title, description, action, compact, className }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'gap-2 py-6' : 'gap-3 py-14', className)}>
      <div className="relative">
        <div className="absolute inset-0 rounded-2xl bg-accent/20 blur-xl" />
        <div className={cn('relative grid place-items-center rounded-2xl border border-line bg-elevated text-accent', compact ? 'h-10 w-10' : 'h-14 w-14')}>
          <Icon size={compact ? 18 : 24} strokeWidth={1.8} />
        </div>
      </div>
      <div className="max-w-xs">
        <p className={cn('font-semibold', compact ? 'text-sm' : 'text-[15px]')}>{title}</p>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />
}

/* ─────────── Stat ─────────── */
export function Stat({ label, value, hint, icon: Icon, color, className }: { label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; color?: string; className?: string }) {
  return (
    <div className={cn('card p-4', className)}>
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-muted">{label}</span>
        {Icon && <Icon size={16} style={{ color: color ?? 'rgb(var(--muted))' }} />}
      </div>
      <div className="mt-2 font-display text-[26px] font-semibold leading-none tracking-tight tabular">{value}</div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  )
}

/* ─────────── Page header ─────────── */
export function PageHeader({ title, description, icon: Icon, actions, children }: { title: string; description?: ReactNode; icon?: LucideIcon; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {Icon && (
            <div className="grid h-11 w-11 place-items-center rounded-2xl border border-line bg-card text-accent shadow-soft">
              <Icon size={21} strokeWidth={1.9} />
            </div>
          )}
          <div>
            <h1 className="text-[26px] font-semibold leading-tight sm:text-[28px]">{title}</h1>
            {description && <p className="mt-0.5 text-[13.5px] text-muted">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

/* ─────────── Color picker ─────────── */
export function ColorPicker({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className={cn('grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110', value.toLowerCase() === c.toLowerCase() && 'ring-2 ring-fg/80 ring-offset-2 ring-offset-card')}
          style={{ background: c }}
        >
          {value.toLowerCase() === c.toLowerCase() && <Check size={14} strokeWidth={3} className="text-white" />}
        </button>
      ))}
      <label className="relative grid h-7 w-7 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed border-faint text-faint hover:text-fg" title="Color personalizado">
        <span className="text-sm leading-none">+</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  )
}
