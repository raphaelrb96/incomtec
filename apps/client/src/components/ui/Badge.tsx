import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider font-mono border',
  {
    variants: {
      variant: {
        success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        warning: 'bg-rose-50 text-rose-800 border-rose-200',
        danger: 'bg-rose-50 text-rose-700 border-rose-200',
        info: 'bg-sky-50 text-sky-700 border-sky-200',
        neutral: 'bg-zinc-100 text-zinc-700 border-zinc-200',
        industrial: 'bg-rose-50 text-[#9b111e] border-rose-200',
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
