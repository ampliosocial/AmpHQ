import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center font-semibold select-none cursor-pointer',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          'transition-colors duration-200 ease-in-out',
          {
            // Variants
            'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover,#1e40af)]':
              variant === 'primary',
            'bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]':
              variant === 'secondary',
            'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]':
              variant === 'ghost',
            'bg-rose-600 text-white hover:bg-rose-700':
              variant === 'danger',
            'bg-transparent border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]':
              variant === 'outline',

            // Sizes
            'h-7 px-2.5 text-[11px] rounded-[var(--radius-sm)]': size === 'sm',
            'h-8 px-3.5 text-xs rounded-[var(--radius-md)]': size === 'md',
            'h-9 px-4 text-sm rounded-[var(--radius-md)]': size === 'lg',
            'h-8 w-8 p-0 rounded-[var(--radius-md)]': size === 'icon',
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
