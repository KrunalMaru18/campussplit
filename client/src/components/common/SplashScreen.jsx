import React, { useState, useEffect } from 'react';

/**
 * Luxury Charcoal Black & Champagne Gold Splash Screen
 * Respects iOS Dynamic Island, safe areas, and prefers-reduced-motion.
 */
export default function SplashScreen({ isReady = true, minDuration = 1000, onFinished }) {
  const [progress, setProgress] = useState(18);
  const [statusText, setStatusText] = useState('Initializing CampusSplit...');
  const [isFading, setIsFading] = useState(false);
  const [canExit, setCanExit] = useState(false);

  useEffect(() => {
    const minTimer = setTimeout(() => setCanExit(true), minDuration);

    const step1 = setTimeout(() => {
      setProgress(58);
      setStatusText('Syncing groups & balances...');
    }, 350);

    const step2 = setTimeout(() => {
      setProgress(88);
      setStatusText('Preparing workspace...');
    }, 700);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(step1);
      clearTimeout(step2);
    };
  }, [minDuration]);

  useEffect(() => {
    if (isReady && canExit) {
      setProgress(100);
      setStatusText('Ready');

      const fadeTimer = setTimeout(() => setIsFading(true), 160);
      const finishTimer = setTimeout(() => {
        if (onFinished) onFinished();
      }, 600);

      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(finishTimer);
      };
    }
  }, [isReady, canExit, onFinished]);

  return (
    <div
      aria-label="CampusSplit Loading Screen"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-between app-splash-safe select-none bg-[#141414] text-[#FAF7F0] transition-all duration-500 ease-out ${
        isFading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Ambient Champagne Gold Glow */}
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(198, 161, 91, 0.18) 0%, rgba(20, 20, 20, 0) 70%)' }}
      />
      <div
        className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[260px] h-[260px] rounded-full blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(230, 203, 145, 0.10) 0%, rgba(20, 20, 20, 0) 70%)' }}
      />

      {/* Top Indicator Bar */}
      <div className="w-full flex items-center justify-between max-w-sm relative z-10">
        <span className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#A9A49A] bg-[#1B1B1B]/90 px-3 py-1 rounded-full border border-[#39352D]">
          Private Ledger
        </span>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#34D399]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
          <span>Secure</span>
        </div>
      </div>

      {/* Center Emblem & Tagline */}
      <div className="flex flex-col items-center text-center my-auto relative z-10 animate-card-enter">
        <div className="relative mb-7">
          <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-[#C6A15B]/30 via-[#E6CB91]/15 to-transparent blur-xl pointer-events-none" />
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-[#2B2B2B] via-[#1B1B1B] to-[#141414] border border-[#C6A15B]/60 p-4 flex items-center justify-center animate-gold-pulse">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
              <defs>
                <linearGradient id="splash-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#C6A15B" />
                  <stop offset="100%" stopColor="#E6CB91" />
                </linearGradient>
              </defs>
              <path
                d="M23 10.5C21.6 7.8 18.5 6 15 6C9.5 6 5 10.5 5 16C5 18.2 5.7 20.2 6.9 21.8"
                stroke="url(#splash-gold-grad)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M9 21.5C10.4 24.2 13.5 26 17 26C22.5 26 27 21.5 27 16C27 13.8 26.3 11.8 25.1 10.2"
                stroke="url(#splash-gold-grad)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="16" cy="16" r="3.2" fill="#E6CB91" />
              <path d="M11 21L21 11" stroke="#FAF7F0" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight flex items-baseline justify-center mb-2">
          <span className="text-[#FAF7F0]">Campus</span>
          <span className="gold-text-gradient">Split</span>
          <span className="w-2 h-2 rounded-full bg-[#C6A15B] ml-1 self-end mb-1" />
        </h1>

        <p className="text-sm sm:text-base font-medium tracking-wide text-[#A9A49A] mb-8">
          Split Smart. Stay Together.
        </p>

        {/* Gold Progress Bar */}
        <div className="w-48 sm:w-56 h-[3px] bg-[#2B2B2B] rounded-full overflow-hidden mb-3">
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #C6A15B 0%, #E6CB91 100%)',
            }}
          />
        </div>

        <p className="text-xs font-medium text-[#A9A49A] tracking-wide">
          {statusText}
        </p>
      </div>

      {/* Footer */}
      <div className="flex flex-col items-center gap-1 relative z-10">
        <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-[#A9A49A]">
          <span className="text-[#E6CB91]">Gold Edition</span>
          <span className="text-[#39352D]">•</span>
          <span>Encrypted Splits</span>
        </div>
        <p className="text-[10px] text-[#6E6A61] tracking-wide">
          CampusSplit Fintech Platform
        </p>
      </div>
    </div>
  );
}
