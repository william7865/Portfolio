'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { tell } from '@/lib/analytics/tell';
import { PROJECTS } from '@/lib/palais/content';

/** The address of a project's sheet. */
export const sheetHash = (slug: string) => `#projet-${slug}`;
/** The project the address asks for: its place among PROJECTS, or -1. */
export const askedFor = () => PROJECTS.findIndex((p) => window.location.hash === sheetHash(p.slug));

/**
 * Which project is open, -1 for none. The address says it: a sheet can be sent to someone, and the back button closes it.
 */
export function useSheet() {
  const [open, setOpen] = useState(-1);
  /** Whether going back leads to the page as it was before the sheet. */
  const ours = useRef(false);

  useEffect(() => {
    const follow = () => {
      const i = askedFor();
      if (i < 0) ours.current = false;
      setOpen(i);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  // Each sheet one opens is counted, by its address
  const lang = useLocale();
  useEffect(() => {
    if (open >= 0) tell(`${window.location.pathname}${sheetHash(PROJECTS[open]!.slug)}`, lang);
  }, [open, lang]);

  /** A link to the sheet does the same by itself: `pressed` is all it has to call. */
  const pressed = useCallback(() => {
    ours.current = true;
  }, []);
  const show = useCallback((i: number) => {
    ours.current = true;
    window.location.hash = sheetHash(PROJECTS[i]!.slug);
  }, []);
  /** From one sheet to the next, in the same place of the history: one step back always closes. */
  const turn = useCallback((i: number) => {
    window.history.replaceState(window.history.state, '', sheetHash(PROJECTS[i]!.slug));
    setOpen(i);
  }, []);
  const close = useCallback(() => {
    if (ours.current) {
      // Once: pressed twice, it would leave the page
      ours.current = false;
      return window.history.back();
    }
    window.history.replaceState(window.history.state, '', '#projets');
    setOpen(-1);
  }, []);

  return { open, pressed, show, turn, close };
}
