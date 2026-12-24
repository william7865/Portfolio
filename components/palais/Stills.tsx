import { useState } from 'react';
import { BLOCK_IDS, type BlockId } from '@/lib/palais/stations';

/**
 * The palace without its 3D: the picture that goes with each text, taken in the palace itself (a visit without motion).
 * A picture comes down when one gets there, or just before; `sparing`, only when one gets there.
 */
export function Stills({ at, sparing, onReady }: { at: BlockId; sparing: boolean; onReady: () => void }) {
  const [seen, setSeen] = useState<BlockId[]>([at]);
  if (!seen.includes(at)) setSeen([...seen, at]);
  const next = sparing ? undefined : BLOCK_IDS[BLOCK_IDS.indexOf(at) + 1];
  return BLOCK_IDS.filter((id) => seen.includes(id) || id === next).map((id) => (
    <picture key={id}>
      <source media="(max-aspect-ratio: 1/1)" srcSet={`/palais/stills/${id}-tall.webp`} />
      <img src={`/palais/stills/${id}.webp`} alt="" className="palace-still" data-on={id === at || undefined} onLoad={onReady} onError={onReady} />
    </picture>
  ));
}
