import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider font-mono border',
  {
    variants: {
      variant: {
        success: 'bg-emerald-950/70 text-emerald-400 border-emerald-600/40',
        warning: 'bg-amber-950/70 text-amber-400 border-amber-600/40',
        danger: 'bg-rose-950/70 text-rose-400 border-rose-600/40',
        info: 'bg-orange-950/70 text-orange-400 border-orange-600/40',
        neutral: 'bg-zinc-800 text-zinc-300 border-zinc-700',
        industrial: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
