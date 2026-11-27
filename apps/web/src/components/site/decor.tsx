import { cn } from '@/lib/utils';

/** Soft animated colour mesh (decorative). Subtle on white, richer in dark mode. */
export function Aurora({ className, intensity = 1 }: { className?: string; intensity?: number }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} style={{ opacity: intensity }}>
      <div className="aurora-blob -left-[10%] -top-[25%] h-[34rem] w-[34rem] bg-[#6246ea]/60" />
      <div className="aurora-blob right-[-12%] top-[0%] h-[30rem] w-[30rem] bg-[#16b5f5]/55 [animation-delay:-8s]" />
      <div className="aurora-blob bottom-[-30%] left-[35%] h-[26rem] w-[36rem] bg-[#ff7a45]/25 [animation-delay:-14s]" />
    </div>
  );
}

/** Infinite horizontal marquee (pauses on hover, disabled with reduced motion). */
export function Marquee({ children, className, reverse }: { children: React.ReactNode; className?: string; reverse?: boolean }) {
  return (
    <div className={cn('marquee overflow-hidden', className)}>
      <div className="marquee-track gap-4" style={reverse ? { animationDirection: 'reverse' } : undefined}>
        <div className="flex shrink-0 gap-4">{children}</div>
        <div className="flex shrink-0 gap-4" aria-hidden>{children}</div>
      </div>
    </div>
  );
}
