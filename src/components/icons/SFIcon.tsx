'use client';

import React from 'react';
import type { IconDefinition } from '@bradleyhodges/sfsymbols-types';
import { cn } from '@/lib/utils';
import { actionLines } from './ActionIcons';

export interface SFIconProps extends React.SVGProps<SVGSVGElement> {
  icon: IconDefinition;
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Universal Apple SF Symbol renderer component for AmpHQ.
 * Renders official Apple SF Symbols via vector paths with currentColor scaling.
 */
export function SFIcon({
  icon,
  size,
  className,
  style,
  ...props
}: SFIconProps) {
  if (!icon || !icon.svgPathData) return null;

  const styleOverrides: React.CSSProperties = {
    ...style,
    ...(size ? { width: size, height: size } : {}),
  };

  // Everyday actions (edit, save, delete, download…) use AmpHQ's own line icons
  const lines = actionLines(icon);
  if (lines) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn('inline-block shrink-0 align-middle', className)}
        style={styleOverrides}
        {...props}
      >
        {lines}
      </svg>
    );
  }

  return (
    <svg
      viewBox={icon.viewBox || '0 0 24 24'}
      fill="currentColor"
      aria-hidden="true"
      className={cn('inline-block shrink-0 align-middle', className)}
      style={styleOverrides}
      {...props}
    >
      {icon.svgPathData.map((path, idx) => (
        <path key={idx} d={path.d} fillRule="evenodd" clipRule="evenodd" />
      ))}
    </svg>
  );
}

export default SFIcon;
