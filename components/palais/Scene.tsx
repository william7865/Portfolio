'use client';

import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { buildWorld, type Tier, type World } from './world';
import { breathe, compile, compileMaterials, materialsOf } from './compile';
import { placeCamera } from './journey';

type Props = {
  tier: Tier;
  still: boolean;
  /** Scroll progress wanted by the page, 0..1. */
  target: { current: number };
  onReady: () => void;
  /** Called every frame with the eased progress actually shown. */
  /** `audience` goes from 0 to 1 once the emperor is seated. */
  onFrame: (p: number, audience: number) => void;
  /** The emperor has just taken his seat. */
  onSeated: () => void;
};

const ARRIVAL_SECONDS = 5.2;

function Walk({ tier, still, target, onReady, onFrame, onSeated, composer }: Props & { composer: { current: Composer | null } }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const setFrameloop = useThree((s) => s.setFrameloop);
  const [world, setWorld] = useState<World | null>(null);
  const at = useRef({ p: 0, started: 0, gx: 0, gy: 0, near: 0, audience: 0 });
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
    buildWorld(gl, scene, tier)
      .then(async (w) => {
        built = w;
        if (gone) return w.dispose();
        w.emperor.onSeated = onSeated;
        at.current.p = target.current;
        placeCamera(camera, target.current, 0, { x: 0, y: 0 }, 0);
        await Promise.all([effects, compile(gl, scene, camera)]);
        if (gone) return;
        setWorld(w);
        setFrameloop('always');
      })
      .catch((e) => console.error('palais', e));
    return () => {
      gone = true;
      built?.dispose();
    };
  }, [gl, scene, camera, tier, target, onSeated, composer, setFrameloop]);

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
    const s = at.current;
    const step = Math.min(dt, 0.05);
    const t = state.clock.elapsedTime;
    s.p = still ? target.current : THREE.MathUtils.damp(s.p, target.current, 3.4, step);
    s.gx = THREE.MathUtils.damp(s.gx, pointer.current.x, 2.2, step);
    s.gy = THREE.MathUtils.damp(s.gy, pointer.current.y, 2.2, step);

    // Behind the veil, everything is drawn once; then the descent starts
    if (!s.started && world.rehearse(t)) {
      s.started = t;
      onReady();
    }
    const arrival = still ? 1 : !s.started ? 0 : Math.min(1, (t - s.started) / ARRIVAL_SECONDS);
    // The last steps are his to grant: they follow his gesture, not the scroll
    const granted = world.emperor.seated && s.p > 0.94 ? 1 : 0;
    s.near = still ? granted : THREE.MathUtils.damp(s.near, granted, 1.1, step);
    s.audience = still ? granted : THREE.MathUtils.damp(s.audience, s.near, 1.5, step);
    placeCamera(camera, s.p, arrival, { x: s.gx, y: s.gy }, still ? 0 : t, s.audience);
    world.update(t, s.p, camera, { x: s.gx, y: s.gy }, still);
    onFrame(s.p, s.audience);
  }, -1);

  return null;
}

export default function Scene(props: Props) {
  const high = props.tier === 'high';
  const max = high ? 1.5 : 1.4;
  const [dpr, setDpr] = useState(high ? 1.5 : 1.25);
  const composer = useRef<Composer | null>(null);

  return (
    <Canvas
      flat
      shadows="percentage"
      dpr={dpr}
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
      <PerformanceMonitor
        bounds={() => [50, 59]}
        flipflops={3}
        onIncline={() => setDpr((d) => Math.min(max, d + 0.25))}
        onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
      >
        <Walk {...props} composer={composer} />
      </PerformanceMonitor>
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
}
