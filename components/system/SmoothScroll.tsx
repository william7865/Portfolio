'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

let running: Lenis | null = null;

/** Ends the inertia at once: without it, a wheel still coasting would undo a jump to another place. */
export function stopCoasting() {
  running?.stop();
  running?.start();
}

/**
 * Wheel/trackpad inertia via Lenis. Mounts once at the root.
 *
 * - Disabled when the user prefers reduced motion.
 * - smoothTouch is OFF: native iOS/Android momentum is better than any JS one.
 * - Lenis drives real window scroll, so framer-motion useScroll, anchor
 *   links and IntersectionObserver all keep working unchanged.
 */
export function SmoothScroll() {
  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1.6
    });

    running = lenis;
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      running = null;
      lenis.destroy();
    };
  }, []);

  return null;
}
