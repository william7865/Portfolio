'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RANGE_KEYS, type RangeKey } from '@/lib/analytics/range';
import { RANGE_WORDS } from './words';

/** How far back one looks. While the numbers come, the page keeps the former ones, paler (register.css). */
export function Ranges({ current }: { current: RangeKey }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="register-ranges" role="group" aria-label="Période" data-pending={pending || undefined}>
      {RANGE_KEYS.map((key) => (
        <button key={key} type="button" aria-pressed={key === current} onClick={() => start(() => router.replace(`/dashboard?range=${key}`, { scroll: false }))}>
          {RANGE_WORDS[key].tab}
        </button>
      ))}
    </div>
  );
}
