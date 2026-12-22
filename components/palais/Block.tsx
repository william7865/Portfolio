'use client';

import type { CSSProperties, ReactNode } from 'react';
import { BLOCKS, FADE, FROM, stationAt, type BlockId } from '@/lib/palais/stations';

/**
 * A text of the visit, pinned to the screen for as long as one stands before
 * what it describes. It belongs to the page like any other: only its opacity
 * follows the walk, so it stays within reach of the keyboard, of the search in
 * the page and of screen readers. Taller than the screen, it scrolls first.
 */
export function Block({ id, children }: { id: BlockId; children: ReactNode }) {
  const [from, to] = BLOCKS[id];
  // The letter does not fade in, it unrolls: it is met where a link to it lands
  const before = from === 0 || id === 'contact' ? 0 : FADE;
  const after = id === 'title' ? 0.55 : id === 'contact' ? 0 : FADE;
  const start = from - before - FROM[stationAt(from)];
  const length = before + to - from + after;
  return (
    <div className="palace-stay" data-block={id} style={{ '--start': start, '--length': length } as CSSProperties}>
      <div className="palace-hold">
        <div className="palace-text">{children}</div>
      </div>
    </div>
  );
}
