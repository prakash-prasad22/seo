import { InView } from './effects';

/** Decorative, clearly-labelled illustrative charts (no business figures). */
export function GrowthVisual() {
  const bars = [28, 38, 34, 50, 58, 66, 80, 92];
  return (
    <InView className="relative grid gap-4 sm:grid-cols-[1.4fr_1fr]" aria-hidden>
      <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 card-elevate">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">Organic visibility</span>
          <span className="flex items-center gap-3 text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />With strategy</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-warm" />Without</span>
          </span>
        </div>
        <svg viewBox="0 0 320 140" className="mt-4 h-44 w-full">
          <defs>
            <linearGradient id="gv-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="rgb(var(--glow))" stopOpacity="0.25" /><stop offset="100%" stopColor="rgb(var(--glow))" stopOpacity="0" /></linearGradient>
            <linearGradient id="gv-line" x1="0" x2="1"><stop offset="0%" stopColor="#6246ea" /><stop offset="100%" stopColor="#16b5f5" /></linearGradient>
          </defs>
          {[30, 65, 100].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.07" />)}
          <path d="M0 120 C30 118 50 110 80 104 S130 86 160 74 S220 48 250 36 S300 16 320 10 L320 140 L0 140 Z" fill="url(#gv-area)" />
          <path d="M0 120 C30 118 50 110 80 104 S130 86 160 74 S220 48 250 36 S300 16 320 10" fill="none" stroke="url(#gv-line)" strokeWidth="3" strokeLinecap="round" className="chart-draw" />
          <path d="M0 124 C50 122 90 120 140 116 S230 110 320 104" fill="none" stroke="#ff7a45" strokeOpacity="0.75" strokeWidth="2" strokeDasharray="5 6" />
        </svg>
      </div>
      <div className="grid gap-4">
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 card-elevate">
          <p className="text-xs font-semibold">Leads by month</p>
          <div className="mt-4 flex h-24 items-end gap-2">
            {bars.map((h, i) => (
              <span key={i} className="chart-bar flex-1 rounded-t-md bg-[image:var(--brand-gradient)]" style={{ height: `${h}%`, animationDelay: `${i * 0.07}s`, opacity: 0.45 + i * 0.07 }} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-5 rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 card-elevate">
          <svg viewBox="0 0 36 36" className="size-20 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="4" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#6246ea" strokeWidth="4" strokeDasharray="45 100" strokeLinecap="round" pathLength={100} />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#16b5f5" strokeWidth="4" strokeDasharray="28 100" strokeDashoffset="-47" strokeLinecap="round" pathLength={100} />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#ff7a45" strokeWidth="4" strokeDasharray="20 100" strokeDashoffset="-77" strokeLinecap="round" pathLength={100} />
          </svg>
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Channel mix</p>
            <p className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#6246ea]" />Search</p>
            <p className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#16b5f5]" />Paid media</p>
            <p className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#ff7a45]" />Social</p>
          </div>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground/70 sm:col-span-2 sm:text-right">Illustrative visuals: your dashboard shows your real data.</p>
    </InView>
  );
}
