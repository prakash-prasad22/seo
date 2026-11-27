import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'shine btn-glow bg-[image:var(--brand-gradient)] bg-[length:200%_auto] bg-left text-white hover:-translate-y-0.5 hover:bg-right active:translate-y-0 [transition:background-position_.5s_ease,transform_.2s_ease,box-shadow_.3s_ease]',
        secondary: 'shine bg-navy-950 text-white hover:-translate-y-0.5 hover:bg-navy-800 dark:bg-white dark:text-navy-950 dark:hover:bg-slate-100',
        outline: 'border border-border bg-card/60 backdrop-blur hover:border-primary hover:text-primary-strong hover:-translate-y-0.5 hover:shadow-md hover:shadow-primary/10',
        ghost: 'hover:bg-muted',
        danger: 'bg-danger text-white hover:bg-red-600',
        link: 'text-primary-strong underline-offset-4 hover:underline px-0',
        glass: 'border border-border bg-card/70 text-foreground backdrop-blur-md hover:border-primary/50 hover:text-primary-strong hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/10',
      },
      size: { sm: 'h-8 px-3 text-xs', md: 'h-10 px-4', lg: 'h-12 rounded-xl px-7 text-base', icon: 'h-9 w-9' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, loading, children, disabled, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
});
Button.displayName = 'Button';
export { buttonVariants };
