import React from 'react';

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
  fill?: string;
}

export function Logo({ size = 24, className = '', fill = 'currentColor', ...props }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1000 1000"
      width={size}
      height={size}
      className={className}
      fill={fill}
      {...props}
    >
      <path d="M502.66,54.12L0,918.56h157.71c63.06,0,121.15-34.21,151.73-89.36l152.73-275.44h-61.76l102.24-172.48,96.92,172.48h-61.76l152.73,275.44c30.58,55.15,88.67,89.36,151.73,89.36h157.71L502.66,54.12Z" />
    </svg>
  );
}
