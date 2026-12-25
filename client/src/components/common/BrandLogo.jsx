import React from 'react';

/**
 * Original CampusSplit Brand Logo & Monogram
 * Luxury Charcoal Black & Champagne Gold geometric emblem (interlocking C + S)
 */
export default function BrandLogo({ size = 'md', showText = true, className = '' }) {
  const iconSizes = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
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
      {/* Charcoal Emblem with Champagne Gold Monogram */}
      <div
        className={`${iconSizes[size] || iconSizes.md} rounded-xl bg-gradient-to-br from-[#2B2B2B] via-[#1B1B1B] to-[#141414] border border-[#C6A15B]/55 p-1.5 flex items-center justify-center shadow-lg shadow-black/40 shrink-0 relative overflow-hidden transition-transform duration-200 hover:scale-105`}
      >
        <div className="absolute inset-0 bg-gradient-to-tr from-[#C6A15B]/10 via-transparent to-[#E6CB91]/15 pointer-events-none" />
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full relative z-10"
        >
          <defs>
            <linearGradient id="cs-gold-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C6A15B" />
              <stop offset="100%" stopColor="#E6CB91" />
            </linearGradient>
          </defs>
          {/* Top Arc (Campus Node C) */}
          <path
            d="M23 10.5C21.6 7.8 18.5 6 15 6C9.5 6 5 10.5 5 16C5 18.2 5.7 20.2 6.9 21.8"
            stroke="url(#cs-gold-stroke)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Bottom Arc (Split Node S) */}
          <path
            d="M9 21.5C10.4 24.2 13.5 26 17 26C22.5 26 27 21.5 27 16C27 13.8 26.3 11.8 25.1 10.2"
            stroke="url(#cs-gold-stroke)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Center Dividing Split Prism */}
          <circle cx="16" cy="16" r="3.2" fill="#E6CB91" />
          <path
            d="M11 21L21 11"
            stroke="#FAF7F0"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Brand Wordmark */}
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
