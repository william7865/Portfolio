/**
 * What the palace is made of, asked for while the code that builds it is still on its way: otherwise the line
 * stays idle, and the visitor waits that much longer. No 3D in here.
 */

import { FILES } from './files';

/** Who gets the lighter palace. */
export const PHONE = '(pointer: coarse), (max-width: 767px)';

const BOTH = ['giant.bin', 'court-low.bin', 'kneel.bin', 'floor-map.webp', 'floor-n.webp', 'floor-orm.webp', 'lacquered_cherry_wood_nor_gl.jpg', 'dragon-skin.webp', 'dragon-tall.webp', 'dragon-round.webp', 'dragon-sewn.webp', 'dragon-slab.webp', 'clouds.webp', 'curl.webp', 'emperor-skin.webp', 'emperor-hands.webp', 'emperor-eye.webp'];
export const AHEAD = {
  high: [...BOTH, 'visitor.bin', 'dragon.bin', 'court.bin', 'companions.bin', 'dragon-map.webp', 'dragon-n.webp', 'dragon-orm.webp', 'emperor-skin-n.webp', 'court.webp'],
  low: [...BOTH, 'visitor-low.bin', 'dragon-low.bin', 'companions-low.bin', 'dragon-low-map.webp', 'dragon-low-n.webp', 'dragon-low-orm.webp', 'emperor-skin-low-n.webp', 'court-low.webp']
};

/** The visitor asked their browser to spare their data. */
export const spares = () => !!window.navigator.connection?.saveData;

/** Asks for all of it; the loaders then find it on its way, or already there. */
export function fetchAhead() {
  for (const f of AHEAD[window.matchMedia(PHONE).matches ? 'low' : 'high']) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = f.endsWith('.bin') ? 'fetch' : 'image';
    // As the loaders of three do, or the browser would fetch it twice
    link.crossOrigin = 'anonymous';
    link.fetchPriority = 'low';
    link.href = `${FILES}${f}`;
    document.head.append(link);
  }
}

declare global {
  interface Navigator {
    /** Not in every browser. */
    readonly connection?: { readonly saveData?: boolean };
  }
}
