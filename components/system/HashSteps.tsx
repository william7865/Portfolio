'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * A plain link to a part of the page (#projets) adds a step to the history that Next did not make, and Next ignores it
 * when one comes back to it from another page: the address changes, the page does not. Such a step is given here what
 * the page it belongs to had.
 */
export function HashSteps() {
  const pathname = usePathname();
  const known = useRef<{ path: string; state: unknown } | null>(null);
  useEffect(() => {
    const note = () => {
      if (window.history.state) known.current = { path: window.location.pathname, state: window.history.state };
    };
    const complete = () => {
      if (window.history.state) note();
      else if (known.current?.path === window.location.pathname) window.history.replaceState(known.current.state, '', window.location.href);
    };
    note();
    window.addEventListener('click', note, { capture: true });
    window.addEventListener('hashchange', complete);
    return () => {
      window.removeEventListener('click', note, { capture: true });
      window.removeEventListener('hashchange', complete);
    };
  }, [pathname]);
  return null;
}
