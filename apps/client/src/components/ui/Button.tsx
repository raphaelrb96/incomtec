import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-lg text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: 'bg-[#9b111e] text-white hover:bg-[#7d0d18] shadow-sm shadow-rose-900/20 focus-visible:ring-[#9b111e] font-bold',
        quote: 'bg-gradient-to-r from-[#9b111e] to-[#b91c1c] text-white hover:from-[#7d0d18] hover:to-[#9b111e] font-black shadow-md shadow-rose-900/20 focus-visible:ring-[#9b111e]', // Destaque Cotações B2B
        outline: 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 hover:border-[#9b111e]/50 focus-visible:ring-zinc-400',
        ghost: 'text-zinc-700 hover:bg-rose-50 hover:text-[#9b111e]',
        secondary: 'bg-zinc-100 text-zinc-900 border border-zinc-200 hover:bg-zinc-200/70 hover:border-[#9b111e]/40',
        danger: 'bg-rose-700 text-white hover:bg-rose-600 shadow-sm shadow-rose-700/20',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-11 px-6 text-base font-bold',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
