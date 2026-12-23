import { groundAt, TERRACE, TIERS } from './rooms';

/**
 * Those who serve the emperor, and those who light the way to him. The court of
 * the great hall is in night.ts. No 3D in here.
 */

export type Rank = 'minister' | 'official' | 'servant';
export type Courtier = {
  x: number;
  z: number;
  /** Above the floor of the hall. */
  y: number;
  /** 0 looks toward the gate, π toward the throne. */
  ry: number;
  rank: Rank;
};

const facing = (x: number, z: number, toX: number, toZ: number) => Math.atan2(toX - x, toZ - z);

/** Those who light the way outside, lantern in hand: along the avenue, up the steps, at the gate. */
export const AVENUE: Courtier[] = [
  ...[43, 37.5, 32, 26.5, 21].map((z) => [3.7, z] as const),
  [5.75, TIERS[2]!.front - 0.95] as const,
  [5.75, TIERS[0]!.front - 0.95] as const
].flatMap(([x, z]) => [-1, 1].map((side) => ({ x: side * x, z, y: groundAt(z) - TERRACE, ry: facing(side * x, z, 0, z + 1.2), rank: 'servant' as const })));

/** How low they bend as the visitor walks by, `away` metres from them: radians. */
export function greeting(away: number): number {
  const k = Math.min(1, Math.max(0, (6 - away) / 3.6));
  return 0.46 * k * k * (3 - 2 * k);
}
