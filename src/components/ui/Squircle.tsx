'use client';

import React from 'react';
import { Squircle as BaseSquircle, SquircleProps } from '@squircle-js/react';

export interface AppSquircleProps extends SquircleProps {
  className?: string;
  children?: React.ReactNode;
  asChild?: boolean;
}

/**
 * AppSquircle: Provides true mathematical Figma superellipse corners
 * with default 0.6 corner smoothing (iOS continuous curvature).
 */
export function Squircle({
  cornerRadius = 14,
  cornerSmoothing = 0.6,
  className = '',
  children,
  ...props
}: AppSquircleProps & React.ComponentPropsWithoutRef<'div'>) {
  return (
    <BaseSquircle
      cornerRadius={cornerRadius}
      cornerSmoothing={cornerSmoothing}
      className={className}
      {...props}
    >
      {children}
    </BaseSquircle>
  );
}

export { SquircleNoScript, StaticSquircle } from '@squircle-js/react';
export default Squircle;
