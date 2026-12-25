'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { tell } from '@/lib/analytics/tell';

/** Counts the page one arrives on, then each page one goes to. */
export function AnalyticsBeacon({ lang }: { lang: string }) {
  const pathname = usePathname();
  useEffect(() => tell(pathname, lang), [pathname, lang]);
  return null;
}
