import { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `pl-bg-${uid}`;
  const tagId = `pl-tag-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-label="PriceLens Logo"
      className={`shrink-0 drop-shadow-[0_1px_2px_rgba(31,29,26,0.12)] ${SIZE_CLASSES[size]} ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312C27" />
          <stop offset="100%" stopColor="#1C1917" />
        </linearGradient>
        <linearGradient id={tagId} x1="21" y1="23" x2="37" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5845E" />
          <stop offset="100%" stopColor="#B85D3B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#FAF8F4"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />
      <g transform="rotate(-42 29 29)">
        <path
          d="M21.4 29L25.9 24.3H34.2C35.2 24.3 36 25.1 36 26.1V31.9C36 32.9 35.2 33.7 34.2 33.7H25.9L21.4 29Z"
          fill={`url(#${tagId})`}
        />
        <circle cx="26.6" cy="29" r="1.55" fill="#FAF8F4" />
      </g>
      <circle cx="29" cy="29" r="15.2" stroke="#FAF8F4" strokeWidth="4.1" />
      <path
        d="M19.2 22.8A11.8 11.8 0 0 1 25.6 17.9"
        stroke="#FAF8F4"
        strokeOpacity="0.38"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M40.3 40.3L49.5 49.5"
        stroke="#FAF8F4"
        strokeWidth="4.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
