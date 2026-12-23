'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { buildWorld, type Tier, type World } from './world';
import { breathe, compile, compileMaterials, materialsOf } from './compile';
import { stillAt } from '@/lib/palais/path';
import { createSharpness } from '@/lib/palais/sharpness';
import { BLOCKS, EMPEROR_FROM, FROM } from '@/lib/palais/stations';
import { placeCamera } from './journey';

export type Moment = {
  /** Where the visitor is, in screens: the words follow it. */
  u: number;
  /** 0 → 1: the sheet unrolls before the throne. */
  sheet: number;
};

type Props = {
  tier: Tier;
  /** Without motion: one fixed view per text. */
  still: boolean;
  /** Where the page is, in screens (see lib/palais/stations.ts). */
  target: { current: number };
  /** Someone is writing: nothing moves. */
  writing: { current: boolean };
  onReady: () => void;
  onFrame: (now: Moment) => void;
  /** The palace goes dark for an instant while the visitor changes place. */
  onDark: (dark: boolean) => void;
  /** The emperor has just taken his seat. */
  onSeated: () => void;
  /** No 3D after all: the page goes on without it. */
  onFail: () => void;
};

const ARRIVAL_SECONDS = 5.2;
/** Beyond this many screens, one does not run across the palace: one is simply there. */
const JUMP = 2;
const DARK_SECONDS = 0.2;
/** The sheet does not wait for the emperor any longer than this. */
const SHEET_SECONDS = 1.5;

function Walk({ tier, still, target, writing, onReady, onFrame, onDark, onSeated, onFail, composer, sharpness }: Props & { composer: { current: Composer | null }; sharpness: (dt: number) => number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const setFrameloop = useThree((s) => s.setFrameloop);
  const [world, setWorld] = useState<World | null>(null);
  const at = useRef({
    u: 0,
    started: 0,
    /** Whether the visitor came in from the sky, or straight to another room. */
    descent: true,
    dark: 0,
    gx: 0,
    gy: 0,
    near: 0,
    audience: 0,
    homage: 0,
    sheet: 0,
    /** When they arrived before the throne; whether the emperor was already waiting. */
    before: 0,
    waiting: false
  });
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    let gone = false;
    let built: World | null = null;
    camera.layers.enable(1);
    // The effects compile while the textures come down. Their composer appears a few renders late.
    const effects = (async () => {
      for (let i = 0; i < 60 && !gone && (composer.current?.passes.length ?? 0) < 2; i++) await breathe();
      const found = composer.current ? materialsOf(composer.current) : [];
      // Everything is drawn into pictures, but for the last copy, made on the canvas
      await Promise.all([
        compileMaterials(gl, found),
        compileMaterials(gl, found.filter((m) => m.name === 'CopyMaterial'), { toScreen: true })
      ]);
    })();
    buildWorld(gl, scene, camera, tier)
      .then(async (w) => {
        built = w;
        if (gone) return w.dispose();
        w.emperor.onSeated = onSeated;
        const u = still ? stillAt(target.current) : target.current;
        Object.assign(at.current, { u, descent: u < 0.5, waiting: still || u > EMPEROR_FROM });
        placeCamera(camera, u, 0, { x: 0, y: 0 }, 0);
        // Whoever comes straight to a room finds it furnished
        await Promise.all([effects, compile(gl, scene, camera), w.complete(u, true)]);
        if (gone) return;
        setWorld(w);
        setFrameloop('always');
      })
      .catch((e) => {
        console.error('palais', e);
        if (!gone) onFail();
      });
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', onFail);
    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', onFail);
      built?.dispose();
    };
  }, [gl, scene, camera, tier, still, target, onSeated, onFail, composer, setFrameloop]);

  useEffect(() => {
    if (still || window.matchMedia('(pointer: coarse)').matches) return;
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = 1 - (e.clientY / window.innerHeight) * 2;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [still]);

  useFrame((state, dt) => {
    if (!world) return;
    // Changing the sharpness empties the canvas: done here, it is drawn again at once
    const sharp = at.current.started && !world.busy() ? sharpness(dt) : state.viewport.dpr;
    if (state.viewport.dpr !== sharp) state.setDpr(sharp);
    const s = at.current;
    const step = Math.min(dt, 0.05);
    const t = state.clock.elapsedTime;
    const { damp, smoothstep: smooth } = THREE.MathUtils;
    const wanted = still ? stillAt(target.current) : target.current;
    // Whoever writes has the emperor before them: nothing moves until they are done, or walk away
    const letter = BLOCKS.contact[0];
    const held = writing.current && s.u > letter - 0.03 && wanted > letter - 0.5;

    if (s.dark) {
      if (t >= s.dark && world.ready(wanted)) {
        s.dark = 0;
        s.u = wanted;
        // Whoever leaves in the middle of the descent does not finish it in another room
        s.descent = false;
        s.waiting = still || wanted > EMPEROR_FROM;
        s.near = s.audience = s.homage = s.sheet = s.before = 0;
        onDark(false);
      }
    } else if (!held && s.started && Math.abs(wanted - s.u) > (still ? 0.01 : JUMP)) {
      s.dark = t + DARK_SECONDS;
      onDark(true);
    } else if (!held && !still) s.u = damp(s.u, wanted, 3.4, step);
    if (s.u < EMPEROR_FROM) s.waiting = still;

    s.gx = damp(s.gx, held ? 0 : pointer.current.x, 2.2, step);
    s.gy = damp(s.gy, held ? 0 : pointer.current.y, 2.2, step);

    // Behind the veil, everything is drawn once; then the descent starts
    if (!s.started && world.rehearse(t)) {
      s.started = t;
      onReady();
      world.complete(s.u).catch(onFail);
    }
    const arrival = still || !s.descent ? 1 : !s.started ? 0 : Math.min(1, (t - s.started) / ARRIVAL_SECONDS);

    // The sheet unrolls once he is seated, or after a moment if he is still on his way.
    // The last steps are his to grant: they follow his gesture, not the scroll
    const there = s.u > BLOCKS.contact[0] - 0.12;
    if (!there) s.before = 0;
    else if (!s.before) s.before = t;
    const seated = world.emperor.seated;
    const open = there && (seated || t - s.before > SHEET_SECONDS) ? 1 : 0;
    const granted = there && seated ? 1 : 0;
    if (still) s.near = s.audience = s.sheet = granted;
    else {
      s.sheet = open ? Math.min(1, s.sheet + step / 0.7) : Math.max(0, s.sheet - step / 0.4);
      if (!held) {
        s.near = damp(s.near, granted, 1.1, step);
        s.audience = damp(s.audience, s.near, 1.5, step);
      }
    }
    const gaze = { x: s.gx, y: s.gy };
    // Before him one bows, wherever one stopped, and stands up again on the way out
    const bows = smooth(s.u, FROM.throne + 0.7, FROM.throne + 1);
    if (!still) s.homage = damp(s.homage, bows && world.emperor.seconds >= 0 ? 1 : 0, bows ? 0.7 : 3, step);
    placeCamera(camera, s.u, arrival, gaze, still ? 0 : t, s.audience, s.homage * bows, world.emperorAt);
    world.update(t, s.u, camera, gaze, s.waiting);
    onFrame({ u: still ? target.current : s.u, sheet: s.sheet });
  }, -1);

  return null;
}

/** Memoised: drawing anew the <Canvas> would empty the picture, and the page changes often. */
export default memo(function Scene(props: Props) {
  const high = props.tier === 'high';
  const max = high ? 1.5 : 1.4;
  const first = high ? 1.5 : 1.25;
  const sharpness = useMemo(() => createSharpness(first, max), [first, max]);
  const composer = useRef<Composer | null>(null);

  return (
    <Canvas
      flat
      shadows="percentage"
      dpr={first}
      // Not a frame before everything is compiled: drawing would freeze the page
      frameloop="never"
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 43, near: 0.1, far: 420, position: [0, 24, 66] }}
      // Only the doors move: world.ts asks for new shadows when they do
      onCreated={({ gl }) => {
        gl.shadowMap.autoUpdate = false;
        // Reading compile errors back makes the browser wait for each shader in turn
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
      }}
    >
      <Walk {...props} composer={composer} sharpness={sharpness} />
      {high ? (
        <EffectComposer ref={composer} multisampling={0}>
          <N8AO halfRes quality="performance" aoRadius={1.6} distanceFalloff={0.8} intensity={2.6} color="#0a0204" />
          <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.78} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <SMAA />
          <Vignette offset={0.22} darkness={0.72} />
          <Noise opacity={0.028} />
        </EffectComposer>
      ) : (
        <EffectComposer ref={composer} multisampling={0}>
          <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <SMAA />
          <Vignette offset={0.25} darkness={0.65} />
        </EffectComposer>
      )}
    </Canvas>
  );
});
