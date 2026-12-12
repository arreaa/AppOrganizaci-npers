import { cn } from '@/lib/utils'

export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={cn('shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="rgb(var(--accent))" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="white" strokeOpacity="0.18" />
      <path d="M10 8.5v15h12.5" stroke="white" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="21.5" cy="11" r="2.6" fill="white" fillOpacity="0.92" />
      <path d="M15 18.5h4.5" stroke="white" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <div className="leading-none">
          <div className="font-display text-[15px] font-bold tracking-[0.02em]">LIFE OS</div>
          <div className="mt-1 text-[10.5px] font-medium text-faint">Personal system</div>
        </div>
      )}
    </div>
  )
}
