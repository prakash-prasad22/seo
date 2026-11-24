import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const RULES: [string, (v: string) => boolean][] = [
  ['10+ characters', (v) => v.length >= 10],
  ['Uppercase letter', (v) => /[A-Z]/.test(v)],
  ['Lowercase letter', (v) => /[a-z]/.test(v)],
  ['Number', (v) => /[0-9]/.test(v)],
];

export function PasswordHints({ value }: { value: string }) {
  if (!value) return null;
  return (
    <ul className="mt-2 grid grid-cols-2 gap-1 text-xs" aria-live="polite">
      {RULES.map(([label, test]) => {
        const ok = test(value);
        return (
          <li key={label} className={cn('flex items-center gap-1', ok ? 'text-success' : 'text-muted-foreground')}>
            {ok ? <Check className="size-3" /> : <X className="size-3" />}
            {label}
          </li>
        );
      })}
    </ul>
  );
}
