import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  'aria-label'?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', 'aria-label': ariaLabel, ...props }, ref) => {
    return (
      <button
        ref={ref}
        aria-label={ariaLabel || (size === 'icon' && !props.children ? 'Button' : undefined)}
        className={cn(
          'inline-flex items-center justify-center font-medium select-none cursor-pointer',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          'transition-all duration-150 ease-out',
          {
            // Variants
            'bg-[var(--btn-primary-bg)] text-[var(--text-on-primary)] hover:bg-[var(--color-primary-hover)] border border-transparent':
              variant === 'primary',
            'bg-[var(--btn-secondary-bg)] border border-[var(--btn-secondary-border)] text-[var(--btn-secondary-text)] hover:bg-[var(--btn-secondary-hover-bg)]':
              variant === 'secondary',
            'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]':
              variant === 'ghost',
            'bg-rose-600 text-white hover:bg-rose-700':
              variant === 'danger',
            'bg-transparent border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]':
              variant === 'outline',

            // Sizes (Huly standard heights: 24px, 32px, 40px)
            'h-6 px-2 text-[11px] rounded-[var(--extra-small-BorderRadius)] font-medium-11': size === 'sm',
            'h-8 px-3 text-xs rounded-[var(--small-BorderRadius)] font-medium-12': size === 'md',
            'h-10 px-4 text-sm rounded-[var(--medium-BorderRadius)] font-medium-14': size === 'lg',
            'h-8 w-8 p-0 rounded-[var(--small-BorderRadius)]': size === 'icon',
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
