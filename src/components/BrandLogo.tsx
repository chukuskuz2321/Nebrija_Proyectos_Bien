import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 28, className = '' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    width={size}
    height={size}
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pnClaudeBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E07D5B" />
        <stop offset="100%" stopColor="#C6613F" />
      </linearGradient>
      <linearGradient id="pnClaudeCream" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#FAF9F5" />
      </linearGradient>
    </defs>
    <rect
      x="16"
      y="16"
      width="480"
      height="480"
      rx="116"
      fill="url(#pnClaudeBg)"
    />
    <path
      d="M140 378V134H200L316 298V134H372V378H312L196 214V378H140Z"
      fill="url(#pnClaudeCream)"
    />
    <circle cx="384" cy="116" r="24" fill="#FAF9F5" fillOpacity="0.92" />
  </svg>
);
