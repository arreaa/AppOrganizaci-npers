import { cn } from '@/lib/utils'

export function Avatar({ name, src, size = 32, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return src ? (
    <img src={src} alt={name} className={cn('shrink-0 rounded-full object-cover ring-1 ring-line', className)} style={{ width: size, height: size }} />
  ) : (
    <div
      className={cn('grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent/80 to-accent/40 font-semibold text-white ring-1 ring-white/10', className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials || '?'}
    </div>
  )
}
