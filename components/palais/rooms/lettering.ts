import * as THREE from 'three';
import { nextFrame } from '../compile';

/** Pictures with writing in them, drawn in the fonts of the site. */

const family = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export const FONTS = {
  brush: () => family('--font-ma-shan', 'serif'),
  latin: () => family('--font-cormorant', 'serif')
};

/** `fonts`: what has to be loaded first, as CSS fonts. */
export async function drawn(w: number, h: number, fonts: string[], draw: (c: CanvasRenderingContext2D) => void) {
  await Promise.all(fonts.map((f) => document.fonts.load(f, '林 Aé').catch(() => undefined)));
  await nextFrame();
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
