'use client';

import type { CSSProperties, ReactNode } from 'react';
import { BLOCKS, FADE, FROM, stationAt, type BlockId } from '@/lib/palais/stations';

/**
 * A text of the visit, pinned to the screen for as long as one stands before
 * what it describes. It belongs to the page like any other: only its opacity
 * follows the walk, so it stays within reach of the keyboard, of the search in
 * the page and of screen readers. It comes up with the page while it appears,
 * and is pinned once fully there. Taller than the screen, it scrolls first.
 */
export function Block({ id, children }: { id: BlockId; children: ReactNode }) {
  const [from, to] = BLOCKS[id];
  // The title leaves with the first steps, the letter never does
  const after = id === 'title' ? 0.55 : id === 'contact' ? 0 : FADE;
  const start = from - FROM[stationAt(from)];
  return (
    <div
      className="palace-stay"
      data-block={id}
      // Palace.tsx sets it afterwards; the first links answer before the page comes alive
      data-on={id === 'title' ? '' : undefined}
      style={{ '--start': start, '--length': to - from + after } as CSSProperties}
    >
      <div className="palace-hold">
        <div className="palace-text">{children}</div>
      </div>
    </div>
  );
}
