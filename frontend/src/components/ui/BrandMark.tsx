import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', className = '' }) => {
  const dims =
    size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : 'w-8 h-8 rounded-lg';

  const svgDims = size === 'lg' ? 'w-6 h-6' : size === 'sm' ? 'w-4 h-4' : 'w-4 h-4';

  return (
    <span
      className={`${dims} bg-[#C51F3A] text-[#F4F0EB] inline-flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(197,31,58,0.28)] border border-[#E0435B]/30 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={svgDims}
      >
        <path d="M8 5H5.5A1.5 1.5 0 0 0 4 6.5v11A1.5 1.5 0 0 0 5.5 19H8" />
        <path d="M16 5h2.5A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5H16" />
        <path d="M9.5 9.5 12 12l2.5-2.5" />
        <path d="M12 12v4.5" />
      </svg>
    </span>
  );
};
