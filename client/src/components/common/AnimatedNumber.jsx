import React, { useState, useEffect, useRef } from 'react';
import { formatCurrency } from '../../utils/formatters';

/**
 * Smoothly animates financial statistics when dashboard data loads.
 * Respects prefers-reduced-motion automatically.
 */
export default function AnimatedNumber({ value = 0, duration = 650, prefix = '', suffix = '', isCurrency = true }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || duration <= 0) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    const startVal = prevRef.current;
    const startTime = performance.now();
    let frameId;

    const tick = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (target - startVal) * eased);

      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
        prevRef.current = target;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  if (isCurrency) {
    return (
      <span>
        {prefix}
        {formatCurrency(display)}
        {suffix}
      </span>
    );
  }

  return (
    <span>
      {prefix}
      {Math.round(display).toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}
