import re
p='components/palais/textures.ts'; s=open(p).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
# old vine goes
i=s.index('/** A vine curling in on itself'); j=s.index('type Tone = '); s=s[:i]+s[j:]
sub('''/** Chased gold, tiled: interlocking scrolls. */
export function chased(repeat: [number, number] = [1, 1]) {
  const height = relief(512, 512, (c, layer) => {
    layer(() => {
      for (let j = -1; j < 5; j++)
        for (let i = -1; i < 5; i++) scroll(c, i * 128 + (j % 2 ? 64 : 0), j * 128 + 64, 50, (i + j) % 2 ? 1 : -1, j);
    });
  });
  return sculpt(height, { depth: 3, repeat });
}
''','''type Put = typeof lay;
/** The curl every border of the palace is made of: a ruyi head, `w` wide. */
const curl = (put: Put, c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, turn = 0) =>
  put(c, art.curl, x, y, w, w * 0.833, turn);
/** The whole cloud, with its streamers. */
const drift = (put: Put, c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, turn = 0) =>
  put(c, art.cloud, x, y, w, w * 0.375, turn);

/** Ruyi heads all around a rectangle, `m` inside its edge, looking outward. */
function border(put: Put, c: CanvasRenderingContext2D, art: DragonArt, W: number, H: number, m: number, w: number) {
  const nx = Math.round((W - 2 * m) / (w * 1.12));
  const ny = Math.round((H - 2 * m) / (w * 1.12));
  for (let i = 1; i < nx; i++) {
    const x = m + ((W - 2 * m) * i) / nx;
    curl(put, c, art, x, m, w);
    curl(put, c, art, x, H - m, w, Math.PI);
  }
  for (let i = 1; i < ny; i++) {
    const y = m + ((H - 2 * m) * i) / ny;
    curl(put, c, art, m, y, w, -Math.PI / 2);
    curl(put, c, art, W - m, y, w, Math.PI / 2);
  }
  for (const [x, y, a] of [[m, m, -1], [W - m, m, 1], [W - m, H - m, 3], [m, H - m, -3]] as const) curl(put, c, art, x, y, w, (a * Math.PI) / 4);
}

/** A sky of carved clouds filling a rectangle; `s` is the size of the drawing, 512 at full size. */
function sky(c: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, w: number, h: number, s: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) c.drawImage(art.clouds, x + i * s, y + j * s, s + 1, s + 1);
  c.restore();
}

/** Chased gold, tiled: a sky full of clouds. */
export const chased = (art: DragonArt) => sculpt(art.clouds, { depth: 3 });

/** Gold ring around a column: one row of clouds between two mouldings. */
export function ring(art: DragonArt) {
  const W = 1024;
  const H = 512;
  const height = relief(W, H, (c, layer) => {
    for (const x of [0, W / 2, W]) curl(lay, c, art, x, 150, 150, Math.PI);
    for (const x of [W / 4, (W * 3) / 4]) drift(lay, c, art, x, 285, 620);
    layer(() => {
      for (const y of [26, H - 26]) c.fillRect(0, y - 13, W, 26);
      for (const y of [58, H - 58]) c.fillRect(0, y - 5, W, 10);
    });
  });
  return sculpt(height, { depth: 3, repeat: [2, 1] });
}
''')
# screen
i=s.index("    layer(() => {\n      const at: [number, number, number, number][] = [\n        [128, 170"); j=s.index('    lay(c, art.tall, W / 2, 640, 400, 980);')
s=s[:i]+'    sky(c, art, 74, 74, W - 148, H - 148, 364);\n'+s[j:]
# cuff
sub('export function goldCuff() {','export function goldCuff(art: DragonArt) {')
sub('''  const height = relief(W, H, (c, layer) =>
    layer(() => {
      for (let i = 0; i < 12; i++) {
        scroll(c, i * (W / 12) + 42, 118, 32, i % 2 ? -1 : 1, 1.2);
        scroll(c, i * (W / 12), 192, 30, i % 2 ? 1 : -1, 4);
      }
      edge(c);
      c.stroke();
      c.fillRect(0, H - 22, W, 9);
    })
  );''','''  const height = relief(W, H, (c, layer) => {
    // One cloud under every flame, its streamers meeting those of the next
    for (let i = 0; i < 6; i++) drift(lay, c, art, ((i + 0.5) * W) / 6, 150, 232);
    for (let i = 0; i <= 6; i++) curl(lay, c, art, (i * W) / 6, 208, 58);
    layer(() => {
      edge(c);
      c.stroke();
      c.fillRect(0, H - 22, W, 9);
    });
  });''')
sub('''      c.lineWidth = 4;
      for (const [x, y] of [[300, 26], [300, H - 26], [W - 300, 26], [W - 300, H - 26]] as const) scroll(c, x, y, 17, x < W / 2 ? 1 : -1);
''','''      for (const x of [300, W - 300]) for (const [y, a] of [[30, Math.PI], [H - 30, 0]] as const) curl(stamp, c, art, x, y, 50, a);
''')
sub('''      c.lineWidth = 0.17;
      for (const [x, y] of [[78, 86], [434, 86], [78, 436], [434, 436]] as const) cloud(c, x, y, 32, x < 256 ? 1 : -1);
''','''      for (const [x, y, a] of [[76, 76, -1], [436, 76, 1], [436, 436, 3], [76, 436, -3]] as const) curl(stamp, c, art, x, y, 84, (a * Math.PI) / 4);
''')
# disc
sub('''  return () => {
  const height = relief(1024, 1024, (c, layer) => {
    layer(() => {
      for (let ring = 0; ring < 2; ring++) {
        const n = ring ? 18 : 24;
        const r = ring ? 330 : 440;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          scroll(c, 512 + Math.cos(a) * r, 512 + Math.sin(a) * r, 40, i % 2 ? -1 : 1, a);
        }
      }
''','''  return (art: DragonArt) => {
  const height = relief(1024, 1024, (c, layer) => {
    for (const [n, r, draw, w] of [[12, 440, drift, 236], [20, 331, curl, 84]] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        draw(lay, c, art, 512 + Math.sin(a) * r, 512 - Math.cos(a) * r, w, a);
      }
    layer(() => {
''')
# robe
sub('''      c.lineWidth = 6;
      for (let i = 0; i < 32; i++) scroll(c, i * 64 + 32, S - 72, 25, i % 2 ? 1 : -1, i);
      c.lineWidth = 0.15;
      const drift: [number''','''      for (let i = 0; i < 32; i++) curl(stamp, c, art, i * 64 + 32, S - 70, 58);
      const clouds: [number''')
s=re.sub(r"\[number, number, number, number\]\[\] = \[\n(        \[560, 1560.*?)\n      \];\n      for \(const \[x, y, s, d\] of drift\) cloud\(c, x, y, s, d\);", lambda m: "[number, number, number][] = [\n"+re.sub(r", -?1\]","]",m.group(1))+"\n      ];\n      for (const [x, y, s] of clouds) drift(stamp, c, art, x, y, s * 4.6);", s, flags=re.S)
sub('for (let i = 0; i < n; i++) scroll(c, ((i + 0.5) * S) / n, cuff / 2, S / n / 2.6, i % 2 ? 1 : -1, i);','for (let i = 0; i < n; i++) curl(stamp, c, art, ((i + 0.5) * S) / n, cuff / 2, S / n);')
sub('''      c.lineWidth = 0.15;
      for (const x of [S * 0.25, S * 0.75])
        for (let i = 0; i < 4; i++) cloud(c, x + (i % 2 ? 24 : -24), S * (0.28 + i * 0.17), 30, i % 2 ? 1 : -1);''','''      for (const x of [S * 0.25, S * 0.75])
        for (let i = 0; i < 4; i++) drift(stamp, c, art, x + (i % 2 ? 24 : -24), S * (0.28 + i * 0.17), 130);''')
sub('export function band(belt: boolean) {','export function band(art: DragonArt, belt: boolean) {')
sub('''        c.lineWidth = 7;
        for (let i = 0; i < 6; i++) scroll(c, W / 2, (i + 0.5) * (H / 6), 32, i % 2 ? 1 : -1, i % 2 ? Math.PI : 0);
''','''        for (let i = 0; i < 6; i++) curl(stamp, c, art, W / 2, (i + 0.5) * (H / 6), 84);
''')
sub('''      c.lineWidth = 0.15;
      cloud(c, 150, 130, 40);
      cloud(c, 370, 200, 36, -1);
      cloud(c, 256, 1140, 40, -1);
''','''      drift(stamp, c, art, 165, 130, 200);
      drift(stamp, c, art, 360, 215, 180);
      drift(stamp, c, art, 256, 1140, 220);
''')
sub('''      c.lineWidth = 6;
      for (let i = 0; i < 26; i++) for (const x of [30, W - 30]) scroll(c, x, 30 + i * 55, 17, i % 2 ? 1 : -1, i);
      for (let i = 0; i < 7; i++) scroll(c, 76 + i * 60, H - 49, 24, i % 2 ? 1 : -1, i);
''','''      for (let i = 0; i < 26; i++) for (const d of [-1, 1]) curl(stamp, c, art, W / 2 + d * (W / 2 - 31), 32 + i * 55, 46, (d * Math.PI) / 2);
      for (let i = 0; i < 6; i++) curl(stamp, c, art, 101 + i * 62, H - 53, 62);
''')
i=s.index("        for (let i = 0; i < 12; i++) {\n          const k = 44 + i * 61.8;"); j=s.index("      lay(c, art.round, 384, 392, 620, 620);")
s=s[:i]+'''      });
      border(lay, c, art, 768, 768, 44, 42);
      sky(c, art, 77, 77, 614, 614, 307);
'''+s[j:]
sub('''      c.lineWidth = 6;
      for (let i = 0; i < 17; i++) for (const y of [42, H - 42]) scroll(c, 42 + i * 58.7, y, 20, i % 2 ? 1 : -1, i);
      for (let i = 1; i < 12; i++) for (const x of [42, W - 42]) scroll(c, x, 42 + i * 57, 20, i % 2 ? 1 : -1, i);
''','''      border(stamp, c, art, W, H, 42, 54);
''')
sub('''      c.lineWidth = 0.15;
      for (const x of [165, W - 165]) for (const y of [170, 384, 598]) cloud(c, x, y, 52, x < 512 ? 1 : -1);
''','''      for (const d of [-1, 1]) for (const [x, y] of [[332, 160], [368, 384], [332, 608]] as const) drift(stamp, c, art, W / 2 + d * x, y, 190);
''')
i=s.index("        for (let i = 0; i < 11; i++) for (const y of [49, H - 49])"); j=s.index("      for (let j = 0; j < 4; j++)\n        for (let i = -1; i < 7; i++) {")
s=s[:i]+'''      });
      border(lay, c, art, W, H, 49, 48);
      sky(c, art, 86, 86, W - 172, H - 172, 596);
'''+s[j:]
assert 'scroll(' not in s, [l for l in s.split('\n') if 'scroll(' in l]
open(p,'w').write(s)

p='components/palais/dragon.ts'; s=open(p).read()
i=s.index('// ── Seen from the front, to be carved'); s=s[:i]+'''// ── The same in low relief, to be carved and sewn ──────────────────────────

/** Pictures of heights, white on transparent: rising through a tall panel, curled in a medallion, and the clouds around. */
export type DragonArt = Record<'tall' | 'round' | 'clouds' | 'cloud' | 'curl', HTMLCanvasElement>;

export async function dragonArt(base: string): Promise<DragonArt> {
  const load = async (name: string) => {
    const image = await new THREE.ImageLoader().loadAsync(`${base}${name}.webp`);
    const el = document.createElement('canvas');
    el.width = image.width;
    el.height = image.height;
    el.getContext('2d')!.drawImage(image, 0, 0);
    return el;
  };
  const [tall, round, clouds, cloud, curl] = await Promise.all(['dragon-tall', 'dragon-round', 'clouds', 'cloud', 'curl'].map(load));
  return { tall: tall!, round: round!, clouds: clouds!, cloud: cloud!, curl: curl! };
}
'''
sub("import { breathe, compileMaterials } from './compile';\n",''); open(p,'w').write(s)
p='components/palais/world.ts'; s=open(p).read()
sub('''  const sculpted = loadDragon(base, high);
''',''); sub('''    sculpted,
    sculpted.then((k) => dragonArt(renderer, k)),
''','''    loadDragon(base, high),
    dragonArt(base),
'''); sub('tex.chased()','tex.chased(art)'); sub('tex.chased([5, 1])','tex.ring(art)'); sub('tex.goldCuff()','tex.goldCuff(art)'); sub('drawDisc()','drawDisc(art)'); open(p,'w').write(s)
p='components/palais/emperor.ts'; s=open(p).read()
sub('tex.band(false)','tex.band(art, false)'); sub('tex.band(true)','tex.band(art, true)'); open(p,'w').write(s)
