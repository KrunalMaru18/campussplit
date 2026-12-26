import React from 'react';

/**
 * CampusSplit Official Brand Logo
 * Luxury Black, Champagne Gold & Emerald Wallet Emblem
 */
export default function BrandLogo({ size = 'md', showText = true, className = '' }) {
  const iconSizes = showText
    ? {
        xs: 'w-7 h-7 rounded-lg',
        sm: 'w-9 h-9 rounded-xl',
        md: 'w-10 h-10 rounded-xl',
        lg: 'w-14 h-14 rounded-2xl',
        xl: 'w-20 h-20 rounded-2xl',
      }
    : {
        xs: 'w-10 h-10 rounded-xl',
        sm: 'w-14 h-14 rounded-2xl',
        md: 'w-20 h-20 rounded-2xl',
        lg: 'w-24 h-24 sm:w-28 sm:h-28 rounded-3xl',
        xl: 'w-32 h-32 sm:w-36 sm:h-36 rounded-3xl',
      };

  const textSizes = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
    xl: 'text-3xl',
  };

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        className={`${iconSizes[size] || iconSizes.md} overflow-hidden shadow-lg shadow-black/40 shrink-0 bg-black ring-1 ring-[#C6A15B]/35 transition-transform duration-200 hover:scale-105`}
      >
        <img
          src="/icons/logo.png?v=3"
          alt="CampusSplit"
          className="w-full h-full object-cover block"
          draggable="false"
        />
      </div>

      {showText && (
        <div className="flex items-baseline leading-none select-none">
          <span
            className={`${textSizes[size] || textSizes.md} font-black tracking-tight text-[#1B1B1B] dark:text-[#FAF7F0]`}
          >
            Campus
          </span>
          <span
            className={`${textSizes[size] || textSizes.md} font-black tracking-tight gold-text-gradient`}
          >
            Split
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B] ml-1 self-end mb-0.5 shrink-0" />
        </div>
      )}
    </div>
  );
}
