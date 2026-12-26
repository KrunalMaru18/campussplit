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
        <div className="relative mb-6">
          <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-tr from-[#C6A15B]/30 via-[#34D399]/15 to-transparent blur-2xl pointer-events-none" />
          <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-[2rem] overflow-hidden bg-black ring-1 ring-[#C6A15B]/40 shadow-2xl shadow-black/60 animate-gold-pulse">
            <img
              src="/icons/logo.png?v=3"
              alt="CampusSplit – Spend Together, Split Smartly"
              className="w-full h-full object-cover block"
              draggable="false"
            />
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-black tracking-tight flex items-baseline justify-center mb-2">
          <span className="text-[#FAF7F0]">Campus</span>
          <span className="gold-text-gradient">Split</span>
          <span className="w-2 h-2 rounded-full bg-[#C6A15B] ml-1 self-end mb-1" />
        </h1>

        <p className="text-sm sm:text-base font-medium tracking-wide text-[#A9A49A] mb-8">
          Spend Together, Split Smartly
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
