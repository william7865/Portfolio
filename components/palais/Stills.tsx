import { useState } from 'react';
import { FILES } from '@/lib/palais/files';
import { BLOCK_IDS, type BlockId } from '@/lib/palais/stations';

const UPRIGHT = '(max-aspect-ratio: 1/1)';
const still = (id: BlockId, tall: boolean) => `${FILES}stills/${id}${tall ? '-tall' : ''}.webp`;
/** Brings the picture of a text, so that it can take over at once; does not wait for it too long. */
export function fetchStill(id: BlockId) {
  const img = new Image();
  img.src = still(id, window.matchMedia(UPRIGHT).matches);
  return Promise.race([img.decode().catch(() => undefined), new Promise((ok) => setTimeout(ok, 1500))]);
}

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
      <source media={UPRIGHT} srcSet={still(id, true)} />
      <img src={still(id, false)} alt="" className="palace-still" data-on={id === at || undefined} onLoad={onReady} onError={onReady} />
    </picture>
  ));
}
