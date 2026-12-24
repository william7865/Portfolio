'use client';

import { createElement, memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, EffectGroup, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { EffectPass, SMAAEffect, SMAAPreset, ToneMappingMode, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { buildWorld, type Tier, type World } from './world';
import { breathe, compile, compileMaterials, materialsOf } from './compile';
import { FILM_FROM, FILM_LEADS, filmAt, grantedAt, LENGTH, voiceAt, type Words } from '@/lib/palais/film';
import { AFTER, EVE, nightAt } from '@/lib/palais/night';
import { stillAt, viewAt } from '@/lib/palais/path';
import { createRest, type Rest } from '@/lib/palais/rest';
import { createSharpness } from '@/lib/palais/sharpness';
import { BLOCKS, FROM, unrolled } from '@/lib/palais/stations';
import { createStruggle } from '@/lib/palais/struggle';
import { paintingAt, placeCamera } from './journey';
import { Grade } from './lens';

export type Moment = {
  /** Where the visitor is, in screens: the words follow it. */
  u: number;
  /** 0 → 1: the sheet unrolls before the throne. */
  sheet: number;
  /** 0 → 1: the black bars, while one comes down from the sky. */
  bars: number;
  /** How far into the film, in seconds, or -1. */
  film: number;
  /** What the emperor is saying. */
  said: Words | null;
};

type Props = {
  tier: Tier;
  /** Without motion: one fixed view per text. */
  still: boolean;
  /** Where the page is, in screens (see lib/palais/stations.ts). */
  target: { current: number };
  /** The visitor asked to come in: they get the film, even if the 3D comes after them. */
  entering: { current: boolean };
  /** Someone is writing: nothing moves. */
  writing: { current: boolean };
  /** The 3D takes over from the picture. Says how much closer that picture has come meanwhile. */
  onReady: () => number;
  onFrame: (now: Moment) => void;
  /** The palace goes dark for an instant while the visitor changes place. */
  onDark: (dark: boolean) => void;
  /** The scene of the great hall starts, or is over. */
  onFilm: (playing: boolean) => void;
  /** Whether someone will not wait for the end of it: asked at every picture, said once. */
  skipped: () => boolean;
  /** Tells which painting is at a point of the screen, once there are paintings. */
  aimRef: { current: ((x: number, y: number) => number) | null };
  /** The device cannot follow, even with the lightest picture. */
  onSlow: () => void;
  /** No 3D after all: the page goes on without it. */
  onFail: () => void;
};

const ARRIVAL_SECONDS = 6.5;
/** Beyond this many screens, one does not run across the palace: one is simply there. */
const JUMP = 2;
const DARK_SECONDS = 0.2;
const LETTER = BLOCKS.contact[0];
/** Seconds he speaks before the sheet unrolls. */
const SPEAKS = 1.1;
/** Where one is when the film starts: the walk only nears its first image. */
const STARTS = FILM_FROM - 0.03;
/** How far the page may drift from the words of the hall before the visitor is taken at their word: they want to leave. */
const LEAVES = 0.32;

const RESTFUL = new WeakSet<Composer>();
/** Lets it skip a picture: the canvas keeps the last one. */
function restful(composer: Composer, rest: Rest) {
  if (RESTFUL.has(composer)) return;
  RESTFUL.add(composer);
  const draw = composer.render.bind(composer);
  composer.render = (dt) => {
    if (!rest.skip) draw(dt);
  };
}

function Walk({ tier, still, target, entering, writing, skipped, onReady, onFrame, onDark, onFilm, aimRef, onSlow, onFail, composer, sharpness }: Props & { composer: { current: Composer | null }; sharpness: (dt: number, film: boolean, calm: boolean) => number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const setFrameloop = useThree((s) => s.setFrameloop);
  const [world, setWorld] = useState<World | null>(null);
  const at = useRef({
    u: 0,
    started: 0,
    near: 1,
    /** Whether the visitor came in from the sky, or straight to another room. */
    descent: true,
    dark: 0,
    gx: 0,
    gy: 0,
    sheet: 0,
    /** Seconds since one stands before the giant. */
    heard: 0,
    /** Seconds into the scene of the hall, or -1; whether it has been played, and whether it is over: seen, or walked past. */
    film: -1,
    played: false,
    over: false,
    /** Whether the page has followed. */
    led: false,
    /** 0..1: how much the film holds the camera. */
    held: 0,
    /** How far behind the visitor the words are: they wait for the end of the film. */
    late: 0,
    /** Where one was looking, and how much one leans into the turn. */
    yaw: 0,
    lean: 0
  });
  const pointer = useRef({ x: 0, y: 0 });
  const struggles = useMemo(() => createStruggle(), []);
  const rest = useMemo(() => createRest(still ? 1 : tier === 'low' ? 1 / 32 : 0), [still, tier]);

  useEffect(() => {
    let gone = false;
    let built: World | null = null;
    camera.layers.enable(1);
    // The effects compile while the textures come down. Their composer appears a few renders late.
    const effects = (async () => {
      for (let i = 0; i < 60 && !gone && (composer.current?.passes.filter((p) => p instanceof EffectPass).length ?? 0) < 2; i++) await breathe();
      const found = composer.current ? materialsOf(composer.current) : [];
      // Everything is drawn into pictures, but for the last copy, made on the canvas
      await Promise.all([
        compileMaterials(gl, found),
        compileMaterials(gl, found.filter((m) => m.name === 'CopyMaterial'), { toScreen: true })
      ]);
    })();
    buildWorld(gl, scene, camera, tier, still)
      .then(async (w) => {
        built = w;
        if (gone) return w.dispose();
        const comes = entering.current && Math.abs(target.current - FILM_LEADS) < 0.1;
        const u = still ? stillAt(target.current) : comes ? FILM_FROM : target.current;
        Object.assign(at.current, { u, descent: u < 0.5, over: still || u > FILM_FROM });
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
  }, [gl, scene, camera, tier, still, target, entering, onFail, composer, setFrameloop]);

  useEffect(() => {
    if (!world) return;
    aimRef.current = (x, y) => paintingAt(camera, x, y);
    return () => {
      aimRef.current = null;
    };
  }, [aimRef, camera, world]);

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
    const sharp = at.current.started && !world.busy() && !rest.slow ? sharpness(dt, at.current.film >= 0, rest.calm) : state.viewport.dpr;
    if (state.viewport.dpr !== sharp) state.setDpr(sharp);
    if (at.current.started && !still && struggles(dt)) onSlow();
    const s = at.current;
    const step = Math.min(dt, 0.05);
    const t = state.clock.elapsedTime;
    const { damp } = THREE.MathUtils;
    const wanted = still ? stillAt(target.current) : target.current;
    const filming = s.film >= 0;
    // Whoever writes has the emperor before them: nothing moves until they are done, or walk away
    const busy = writing.current && s.u > LETTER - 0.03 && wanted > LETTER - 0.5;
    const close = () => {
      s.dark = t + DARK_SECONDS;
      onDark(true);
    };
    if (skipped() && filming && !s.dark) close();

    if (s.dark) {
      if (t >= s.dark && world.ready(wanted)) {
        s.dark = 0;
        s.u = wanted;
        // Whoever leaves in the middle of the descent does not finish it in another room
        s.descent = false;
        s.sheet = s.held = s.late = 0;
        if (filming) {
          s.film = -1;
          // Whoever walks back out of it finds it again when they return
          s.played = wanted > STARTS;
          onFilm(false);
        }
        if (s.played || wanted > STARTS) s.over = true;
        onDark(false);
      }
    } else if (filming) {
      // The clock of the film is its own: a slow picture does not skip a word
      s.film += Math.min(dt, 0.1);
      s.u = damp(s.u, FILM_FROM, 3.4, step);
      s.held = damp(s.held, 1, 5, step);
      if (Math.abs(wanted - FILM_LEADS) < 0.1) s.led = true;
      if (s.led ? Math.abs(wanted - FILM_LEADS) > LEAVES : wanted < FILM_FROM - 0.2) close();
      else if (s.film >= LENGTH) {
        s.film = -1;
        s.played = s.over = true;
        s.held = 1;
        s.late = FILM_LEADS - FILM_FROM;
        s.u = FILM_LEADS;
        onFilm(false);
      }
    } else if (!busy && s.started && (Math.abs(wanted - s.u) > (still ? 0.01 : JUMP) || !world.ready(s.u))) close();
    else {
      if (!busy && !still) s.u = damp(s.u, wanted, 3.4, step);
      s.held = damp(s.held, 0, 1.6, step);
      s.late = damp(s.late, 0, 1.3, step);
      // Far enough outside, the hall forgets that one went past it without a look
      if (s.u < 1.1 && !s.played && !still) s.over = false;
      if (s.started && !s.over && s.u > STARTS) {
        s.film = 0;
        s.led = false;
        onFilm(true);
      }
    }

    s.gx = damp(s.gx, busy ? 0 : pointer.current.x, 2.2, step);
    s.gy = damp(s.gy, busy ? 0 : pointer.current.y, 2.2, step);

    // Behind the veil, everything is drawn once; then the descent starts
    if (!s.started && world.rehearse(t)) {
      s.started = t;
      s.near = onReady();
      world.complete(s.u).catch(onFail);
    }
    const arrival = still || !s.descent ? 1 : !s.started ? 0 : Math.min(1, (t - s.started) / ARRIVAL_SECONDS);

    // At his feet, he grants a word; then the sheet unrolls
    s.heard = s.u > LETTER - 0.25 ? s.heard + step : s.u < LETTER - 0.5 ? 0 : s.heard;
    const open = unrolled(s.u) && s.heard > SPEAKS;
    if (still) s.sheet = unrolled(target.current) ? 1 : 0;
    else s.sheet = open ? Math.min(1, s.sheet + step / 0.7) : Math.max(0, s.sheet - step / 0.4);

    const gaze = { x: s.gx, y: s.gy };
    const e = s.film;
    const { smoothstep } = THREE.MathUtils;
    const { yaw } = viewAt(s.u);
    s.lean = damp(s.lean, THREE.MathUtils.clamp(((yaw - s.yaw) / Math.max(step, 0.004)) * 0.05, -0.045, 0.045), 2.4, step);
    s.yaw = yaw;
    placeCamera(camera, s.u, arrival, gaze, still ? 0 : t, {
      film: s.held > 0.002 ? filmAt(e < 0 ? LENGTH : e) : null,
      held: s.held,
      lean: still ? 0 : s.lean,
      near: s.near
    });
    world.update(t, s.u, camera, gaze, {
      night: e >= 0 ? nightAt(e) : s.over ? AFTER : EVE,
      // The one who came before the visitor stays behind in the hall
      here: 1 - smoothstep(s.u, BLOCKS.hall[1], FROM.gallery),
      close: smoothstep(s.u, FROM.throne + 0.4, LETTER)
    });
    onFrame({
      u: (still ? target.current : s.u) - s.late,
      sheet: s.sheet,
      bars: 1 - smoothstep(arrival, 0.7, 1),
      film: e,
      said: e >= 0 ? voiceAt(e) : still ? null : grantedAt(s.heard)
    });

    const settled = busy || Math.abs(wanted - s.u) < 0.002;
    rest.next(t, !!s.started && arrival === 1 && !filming && e < 0 && !s.dark && s.held < 0.002 && !world.busy() && settled, `${state.size.width} ${state.size.height} ${state.viewport.dpr}`);
    if (composer.current) restful(composer.current, rest);
  }, -1);

  return null;
}

/** One of our own effects among those of the library. */
const primitive = (object: object) => createElement('primitive', { object });

function Print() {
  const grade = useMemo(() => new Grade(), []);
  return primitive(grade);
}

/**
 * Smooth edges, down to the faintest: most of them are dark blue on dark blue. In a pass of its own, on the finished
 * colours: a pass runs first whatever looks at its neighbours, so together with the others it would smooth raw light.
 */
function Smooth({ preset }: { preset: SMAAPreset }) {
  const smooth = useMemo(() => {
    const e = new SMAAEffect({ preset });
    e.edgeDetectionMaterial.edgeDetectionThreshold = 0.022;
    return e;
  }, [preset]);
  return primitive(smooth);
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
      camera={{ fov: 43, near: 0.1, far: 420, position: [-19, 47, 92] }}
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
          <EffectGroup>
            <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.78} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <Print />
          </EffectGroup>
          <EffectGroup>
            <Smooth preset={SMAAPreset.ULTRA} />
            <Vignette offset={0.22} darkness={0.72} />
            {props.still ? <></> : <Noise opacity={0.028} />}
          </EffectGroup>
        </EffectComposer>
      ) : (
        <EffectComposer ref={composer} multisampling={0}>
          <EffectGroup>
            <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.95} luminanceSmoothing={0.3} radius={0.7} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <Print />
          </EffectGroup>
          <EffectGroup>
            <Smooth preset={SMAAPreset.MEDIUM} />
            <Vignette offset={0.25} darkness={0.65} />
          </EffectGroup>
        </EffectComposer>
      )}
    </Canvas>
  );
});
