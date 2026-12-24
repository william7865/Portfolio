'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useSfxContext } from '@/components/providers/SfxProvider';
import { ParisClock } from '@/components/system/ParisClock';
import { stopCoasting } from '@/components/system/SmoothScroll';
import { VersionLink } from '@/components/system/VersionLink';
import { fetchAhead, PHONE, spares } from '@/lib/palais/ahead';
import { FAMILIES, PROJECTS } from '@/lib/palais/content';
import { FILM_LEADS, LINES, type Line } from '@/lib/palais/film';
import { viewAt, viewOf } from '@/lib/palais/path';
import { anchorAt, BLOCKS, END, FROM, opening, scrollFor, shown, STATIONS, unrolled, visitAt, type Anchor, type BlockId } from '@/lib/palais/stations';
import { createAmbience, type Ambience } from './ambience';
import { Block } from './Block';
import { Guard } from './Guard';
import { Letter, LetterFoot } from './Letter';
import { ProjectLinks, ProjectSheet } from './ProjectSheet';
import type { Moment } from './Scene';
import { fetchStill, Stills } from './Stills';
import { askedFor, sheetHash, useSheet } from './useSheet';
import type { Tier } from './world';
import './palace.css';

const loadScene = () => import('./Scene');
const Scene = dynamic(loadScene, { ssr: false });

/** Why there are pictures instead of the 3D: it does not work here, it would crawl, it broke, data is counted, or the visitor said so. */
type Images = 'none' | 'heavy' | 'failed' | 'spare' | 'chosen';
type Mode = { tier: Tier; still: boolean } | Images | null;
/** What the visitor asked for, or what happened, kept when they change language. */
let asked: '3d' | 'chosen' | 'failed' | null = null;
type Step = { period: string; org: string; place: string; role: string; points: string[] };

const ANCHORS = STATIONS.flatMap((s) => (s.anchor ? [s.anchor] : []));
/** What the emperor says, as he says it; what it means is in the messages. */
const VOICE = Object.entries(LINES) as [Line, string][];
const PROJECT_BLOCKS = ['project1', 'project2', 'project3'] as const;

const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Whether the 3D can be shown here: not at all, or only by a processor doing the work of a graphics card. */
let known: 'none' | 'heavy' | 'draws' | undefined;
function cannot() {
  const draws = (o?: WebGLContextAttributes) => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2', o);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return !!gl;
    } catch {
      return false;
    }
  };
  known ??= draws({ failIfMajorPerformanceCaveat: true }) ? 'draws' : draws() ? 'heavy' : 'none';
  return known === 'draws' ? null : known;
}
// Before the page even comes alive: first the code of the 3D, then what it is made of. A link to the palace,
// on another page, brings this file along too: not the rest
if (typeof window !== 'undefined' && /^\/(fr|en)\/?$/.test(window.location.pathname) && !cannot() && !spares()) {
  void loadScene();
  fetchAhead();
}

function fit(): Mode {
  const no = cannot();
  if (no === 'none') return no;
  if (asked === 'chosen' || asked === 'failed') return asked;
  if (asked !== '3d' && (no || spares())) return no ?? 'spare';
  return { tier: window.matchMedia(PHONE).matches ? 'low' : 'high', still: window.matchMedia('(prefers-reduced-motion: reduce)').matches };
}

/** How large the first picture shows the palace, next to the 3D: it comes slowly closer, and a wide window crops it. */
function nearness(veil: HTMLElement | null) {
  if (!veil) return 1;
  const aspect = veil.offsetWidth / Math.max(1, veil.offsetHeight);
  return new DOMMatrix(getComputedStyle(veil).transform).a * Math.max(1, aspect / (aspect > 1 ? 16 / 9 : 1 / 2));
}

/** Where the sections are on the page, and the height of one screen. */
function measure(root: HTMLElement) {
  const sections = [...root.querySelectorAll<HTMLElement>('[data-station]')];
  const top = root.getBoundingClientRect().top + window.scrollY;
  const tops = sections.map((s) => s.offsetTop + top);
  return { tops, unit: tops.length > 1 ? (tops[1]! - tops[0]!) / STATIONS[0]!.screens : 0 };
}

export function Palace() {
  const t = useTranslations('palace');
  const tHero = useTranslations('hero');
  const tNow = useTranslations('now');
  const locale = useLocale() as 'fr' | 'en';
  const { enabled, play } = useSfxContext();

  const root = useRef<HTMLDivElement | null>(null);
  const line = useRef<HTMLSpanElement | null>(null);
  const veil = useRef<HTMLDivElement | null>(null);
  const layout = useRef<ReturnType<typeof measure>>({ tops: [], unit: 0 });
  /** Where the page is, in screens. The 3D walks after it. */
  const target = useRef(0);
  const writing = useRef(false);
  /** What had the focus when the visitor left for another window. */
  const left = useRef<EventTarget | null>(null);
  const live = useRef(false);
  const [mode, setMode] = useState<Mode>(null);
  const [ready, setReady] = useState(false);
  const images = typeof mode === 'string' ? mode : null;
  /** Without the 3D, the picture one is before. */
  const [view, setView] = useState<BlockId>('title');
  const [slow, setSlow] = useState(false);
  const enterRef = useRef<HTMLButtonElement | null>(null);
  const entering = useRef(false);
  const [place, setPlace] = useState<Anchor>('accueil');
  const ambience = useRef<Ambience | null>(null);
  const last = useRef({ open: 0, t: 0 });
  /** In the great hall a scene plays, like a film; `skip` tells the 3D not to wait for its end. */
  const [film, setFilm] = useState(false);
  const filming = useRef(false);
  const skip = useRef(false);
  const skipRef = useRef<HTMLButtonElement | null>(null);
  const walk = useRef(0);
  const sheet = useSheet();
  const aimRef = useRef<((x: number, y: number) => number) | null>(null);

  // ── The words follow the walk ─────────────────────────────────────────────
  const paint = useCallback(({ u, sheet, bars, said }: Moment) => {
    const el = root.current;
    if (!el) return;
    el.style.setProperty('--bars', bars.toFixed(3));
    for (const v of el.querySelectorAll<HTMLElement>('[data-voice]')) v.style.opacity = said?.line === v.dataset.voice ? said!.force.toFixed(3) : '0';
    for (const b of el.querySelectorAll<HTMLElement>('[data-block]')) {
      const id = b.dataset.block as BlockId;
      const o = id === 'contact' ? Math.min(1, sheet * 3) : shown(id, u);
      const text = b.querySelector<HTMLElement>('.palace-text')!;
      text.style.opacity = o.toFixed(3);
      text.style.transform = o < 1 && id !== 'contact' ? `translate3d(0, ${(18 * (1 - o)).toFixed(1)}px, 0)` : '';
      b.toggleAttribute('data-on', o > 0.5);
      if (id === 'contact') b.style.setProperty('--sheet', sheet.toFixed(3));
      // His path is told one step after the other, and stays
      if (id === 'path') {
        const steps = b.querySelectorAll<HTMLElement>('.palace-steps > li');
        steps.forEach((li, i) => (li.style.opacity = ramp(-0.12, 0.06, u - BLOCKS.path[0] - i * 0.17).toFixed(3)));
      }
    }
    if (line.current) line.current.style.transform = `scaleX(${depthOfVisit(u).toFixed(4)})`;
    setPlace(anchorAt(u));
  }, []);

  // ── The page: where it is, and how to go somewhere ────────────────────────
  useEffect(() => {
    const el = root.current!;
    let tall = 0;
    /** Pixels scrolled past the end of the visit: a long letter, the foot of the page. */
    let past = 0;
    function read() {
      // Resized meanwhile: the same pixels are no longer the same place
      if (el.offsetHeight !== tall) return size();
      const { tops, unit } = layout.current;
      target.current = visitAt(window.scrollY, tops, unit);
      past = Math.max(0, window.scrollY - scrollFor(END, tops, unit));
      // Before the 3D, or without it, the words follow the page itself
      if (live.current) return;
      paint({ u: target.current, sheet: unrolled(target.current) ? 1 : 0, bars: 0, film: -1, said: null });
      setView(viewOf(target.current));
    }
    function size() {
      const before = layout.current;
      for (const hold of el.querySelectorAll<HTMLElement>('.palace-hold')) hold.style.setProperty('--h', `${hold.offsetHeight}px`);
      layout.current = measure(el);
      tall = el.offsetHeight;
      // A phone turned round, a window resized: the visitor stays where they were
      if (before.unit > 0 && Math.abs(layout.current.unit - before.unit) > 0.5) {
        window.scrollTo({ top: scrollFor(target.current, layout.current.tops, layout.current.unit) + past, behavior: 'instant' });
        if (writing.current) document.activeElement?.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
      read();
    }
    const stop = () => cancelAnimationFrame(walk.current);
    size();
    const watch = new ResizeObserver(size);
    watch.observe(el);
    for (const hold of el.querySelectorAll('.palace-hold')) watch.observe(hold);
    window.addEventListener('scroll', read, { passive: true });
    for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.addEventListener(e, stop, { passive: true });
    return () => {
      stop();
      watch.disconnect();
      window.removeEventListener('scroll', read);
      for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.removeEventListener(e, stop);
    };
  }, [paint]);

  // The language switch, in the header, comes back to the same room
  useEffect(() => {
    document.documentElement.dataset.place = place;
    return () => {
      delete document.documentElement.dataset.place;
    };
  }, [place]);

  /** `then`: once there, unless the visitor went elsewhere on the way. */
  const goTo = useCallback((u: number, onFoot = false, then?: () => void) => {
    cancelAnimationFrame(walk.current);
    stopCoasting();
    const from = window.scrollY;
    const to = scrollFor(u, layout.current.tops, layout.current.unit);
    if (!onFoot || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: to, behavior: 'instant' });
      target.current = u;
      then?.();
      return;
    }
    const ms = Math.min(7500, 1400 + (Math.abs(to - from) / Math.max(1, layout.current.unit)) * 1700);
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
      if (k < 1) walk.current = requestAnimationFrame(step);
      else {
        target.current = u;
        then?.();
      }
    };
    walk.current = requestAnimationFrame(step);
  }, []);

  /** What had the focus is gone: reading goes on from the title one is before. */
  const settle = useCallback(() => {
    const title = root.current?.querySelector<HTMLElement>('[data-block][data-on] :is(h1, h2, h3)');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, []);

  /** Reaching a link with the keyboard brings its room along. */
  const onFocus = (e: FocusEvent) => {
    // Coming back to the window gives the focus again to what had it: the visitor has not asked to go there
    const back = left.current === e.target;
    left.current = null;
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-block]');
    const id = b?.dataset.block as BlockId | undefined;
    if (!b || !id) return;
    // The title is behind them, and the film has begun
    if (filming.current && id === 'title') return;
    if (id === 'contact' && (e.target as HTMLElement).matches('input, textarea')) writing.current = true;
    const seen = id === 'contact' ? unrolled(target.current) : shown(id, target.current) >= 0.5;
    if (!back && !seen) goTo(BLOCKS[id][0] + 0.01);
  };
  const onBlur = (e: FocusEvent) => {
    writing.current = false;
    left.current = document.activeElement === e.target ? e.target : null;
  };

  // Someone was sent the address of a project: it opens before its painting
  useEffect(() => {
    const i = askedFor();
    if (i >= 0) goTo(BLOCKS[PROJECT_BLOCKS[i]!][0] + 0.3);
  }, [goTo]);

  // The sheet closed, one is where one was: going back, a browser may land at the start of the gallery instead
  const stood = useRef(-1);
  useEffect(() => {
    if (sheet.open >= 0) {
      if (stood.current < 0) stood.current = target.current;
    } else if (stood.current >= 0) {
      goTo(stood.current);
      stood.current = -1;
    }
  }, [sheet.open, goTo]);

  /** The painting one stands before, if it is under the pointer: pressing it does what the link beside it does. */
  const pointed = (e: PointerEvent | MouseEvent) => {
    const i = aimRef.current?.((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2) ?? -1;
    const free = i >= 0 && !(e.target as HTMLElement).closest('.palace-text');
    return free && shown(PROJECT_BLOCKS[i]!, target.current) > 0.5 ? i : -1;
  };
  const onPainting = (e: MouseEvent) => {
    const i = pointed(e);
    if (i < 0) return;
    // Where the focus comes back once the sheet is closed
    root.current?.querySelector<HTMLElement>(`[data-sheet="${PROJECTS[i]!.slug}"]`)?.focus({ preventScroll: true });
    sheet.show(i);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse') e.currentTarget.style.cursor = pointed(e) >= 0 ? 'pointer' : '';
  };

  // ── The 3D ────────────────────────────────────────────────────────────────
  useEffect(() => {
    setMode(fit());
  }, []);

  const onReady = useCallback(() => {
    live.current = true;
    setReady(true);
    return nearness(veil.current);
  }, []);
  /** The visit goes on in pictures, from the same place. */
  const leave3D = useCallback(
    (why: Images) => {
      live.current = false;
      const lost = skipRef.current && document.activeElement === skipRef.current;
      if (root.current) delete root.current.dataset.dark;
      setView(viewOf(target.current));
      setMode(why);
      setSlow(false);
      filming.current = false;
      setFilm(false);
      ambience.current?.stop();
      ambience.current = null;
      paint({ u: target.current, sheet: unrolled(target.current) ? 1 : 0, bars: 0, film: -1, said: null });
      if (lost) settle();
    },
    [paint, settle]
  );
  const onFail = useCallback(() => {
    asked = 'failed';
    leave3D('failed');
  }, [leave3D]);
  // Offered once, and not to whoever asked for the 3D
  const onSlow = useCallback(() => {
    if (asked !== '3d') setSlow(true);
  }, []);
  const choose = async (what: '3d' | 'chosen') => {
    asked = what;
    if (what === 'chosen') {
      // The picture first, then the 3D goes: never a black screen in between
      await fetchStill(viewOf(target.current));
      leave3D('chosen');
    }
    setSlow(false);
    settle();
  };
  const onPicture = useCallback(() => setReady(true), []);
  const show3D = () => {
    asked = '3d';
    setReady(false);
    setMode(fit());
    enterRef.current?.focus({ preventScroll: true });
  };
  const onDark = useCallback((dark: boolean) => {
    root.current?.toggleAttribute('data-dark', dark);
  }, []);
  const onFrame = useCallback(
    (now: Moment) => {
      if (!live.current) return;
      paint(now);
      const at = performance.now();
      const open = opening(now.u);
      const speed = (Math.abs(open - last.current.open) / Math.max(1, at - last.current.t)) * 1000;
      last.current = { open, t: at };
      ambience.current?.set(ramp(-1, 6, -viewAt(now.u).z), speed, 1 - ramp(BLOCKS.hall[1], FROM.gallery + 0.5, now.u) + ramp(FROM.throne + 0.2, BLOCKS.contact[0], now.u));
      ambience.current?.film(now.film);
    },
    [paint]
  );

  // ── Sound ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!enabled) {
      ambience.current?.stop();
      ambience.current = null;
    }
  }, [enabled]);
  useEffect(() => () => ambience.current?.stop(), []);
  // The wind does not blow in a tab one no longer sees
  useEffect(() => {
    const hush = () => ambience.current?.rest(document.hidden);
    document.addEventListener('visibilitychange', hush);
    return () => document.removeEventListener('visibilitychange', hush);
  }, []);
  const enter = () => {
    entering.current = true;
    // A few steps inside, the scene of the hall takes over; where it does not, the walk ends at the words of the hall
    goTo(FILM_LEADS, true, () => {
      if (!filming.current && document.activeElement === enterRef.current) document.getElementById('palace-hall')?.focus({ preventScroll: true });
    });
    if (enabled) {
      void play('gong', 0.35);
      if (!images) ambience.current ??= createAmbience();
    }
  };
  // Only for a visitor who is already listening to the palace
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  // ── The film ──────────────────────────────────────────────────────────────
  const onFilm = useCallback(
    (playing: boolean) => {
      filming.current = playing;
      // The button is about to go: whoever stood on it goes on from the words of the hall, unless they walked back out
      if (!playing && skipRef.current && document.activeElement === skipRef.current && shown('hall', target.current) > 0.5) document.getElementById('palace-hall')?.focus({ preventScroll: true });
      setFilm(playing);
      // The page goes where the film leads: to the words of the hall
      if (playing) goTo(FILM_LEADS);
    },
    [goTo]
  );
  const skipped = useCallback(() => {
    const said = skip.current;
    skip.current = false;
    return said;
  }, []);
  useEffect(() => {
    if (!film) return;
    // The wheel turns on by itself for a while: only walking back leaves the film
    const wheel = (e: WheelEvent) => {
      if (e.deltaY <= 0 || e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // So does a finger, on a phone, and so do the keys that scroll
    let finger = 0;
    const touched = (e: TouchEvent) => {
      finger = e.touches[0]?.clientY ?? 0;
    };
    const swipe = (e: TouchEvent) => {
      if (e.touches.length === 1 && e.touches[0]!.clientY < finger && e.cancelable) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skip.current = true;
      const pressed = e.key === ' ' && !e.shiftKey && !(e.target as HTMLElement).closest('a, button, input, textarea');
      if (pressed || ['ArrowDown', 'PageDown', 'End'].includes(e.key)) e.preventDefault();
    };
    // Whoever came in with the keyboard finds the way out under their fingers; afterwards, the words of the hall
    if (document.activeElement?.closest('[data-block="title"], [data-block="hall"]')) skipRef.current?.focus({ preventScroll: true });
    window.addEventListener('wheel', wheel, { passive: false, capture: true });
    window.addEventListener('touchstart', touched, { passive: true, capture: true });
    window.addEventListener('touchmove', swipe, { passive: false, capture: true });
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('touchstart', touched, { capture: true });
      window.removeEventListener('touchmove', swipe, { capture: true });
      window.removeEventListener('wheel', wheel, { capture: true });
      window.removeEventListener('keydown', key);
    };
  }, [film]);

  const steps = tNow.raw('items') as Step[];
  const section = (id: (typeof STATIONS)[number]['id']) => {
    const s = STATIONS.find((x) => x.id === id)!;
    return {
      id: s.anchor,
      'data-station': id,
      className: 'palace-station',
      style: { '--screens': s.screens, '--land': s.land ?? 0 } as CSSProperties
    };
  };

  return (
    <div ref={root} className="palace" data-ready={ready} data-images={images ?? undefined} data-film={film || undefined} onFocus={onFocus} onBlur={onBlur}>
      <div className="palace-view" aria-hidden="true">
        {typeof mode === 'string' ? (
          <Stills at={view} sparing={mode === 'spare'} onReady={onPicture} />
        ) : (
          mode && (
            <Guard onFail={onFail}>
              <Scene
                tier={mode.tier}
                still={mode.still}
                target={target}
                entering={entering}
                writing={writing}
                onReady={onReady}
                onFrame={onFrame}
                onDark={onDark}
                onFilm={onFilm}
                skipped={skipped}
                aimRef={aimRef}
                onSlow={onSlow}
                onFail={onFail}
              />
            </Guard>
          )
        )}
        <div className="palace-bars">
          {VOICE.map(([line, words]) => (
            <p key={line} data-voice={line} className="palace-voice">
              <span lang="zh-Hans">{words}</span>
              {t(`voice.${line}`)}
            </p>
          ))}
        </div>
        <div ref={veil} className="palace-veil" />
        <div className="palace-dark" />
      </div>

      <p className="palace-wait" role="status">
        {ready || images ? '' : t('wait')}
      </p>
      {/* Always there, so that a screen reader says what comes into it */}
      <div className="palace-offer" role="status">
        {slow && (
          <>
            <p>{t('images.slow')}</p>
            <button type="button" onClick={() => void choose('chosen')}>
              {t('images.switch')}
            </button>
            <button type="button" onClick={() => void choose('3d')}>
              {t('images.keep')}
            </button>
          </>
        )}
      </div>

      {film && (
        <button ref={skipRef} type="button" className="palace-skip" onClick={() => (skip.current = true)}>
          {t('skip')}
        </button>
      )}

      <nav className="palace-nav" aria-label={t('nav')}>
        <ul>
          {ANCHORS.map((a) => (
            <li key={a}>
              <a href={`#${a}`} aria-current={place === a ? 'location' : undefined} onClick={stopCoasting}>
                {t(`links.${a}`)}
              </a>
            </li>
          ))}
          <li>
            <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">
              {t('links.cv')}
            </a>
          </li>
        </ul>
        <span className="palace-line" aria-hidden="true">
          <span ref={line} />
        </span>
      </nav>

      <section {...section('gate')} aria-labelledby="palace-name">
        <Block id="title">
          <h1 id="palace-name">William Lin</h1>
          <p className="palace-role">{tHero('role').replace(/\.$/, '')}</p>
          <div className="palace-actions">
            <button ref={enterRef} type="button" className="palace-enter" onClick={enter}>
              {t('enter')}
            </button>
            <p className="palace-links">
              <a href="#projets" onClick={stopCoasting}>{tHero('links.projects')}</a>
              <a href="#contact" onClick={stopCoasting}>{tHero('links.contact')}</a>
              <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">
                {tHero('links.cv')}
              </a>
              <VersionLink />
            </p>
          </div>
          {images && (
            <p className="palace-images">
              {images !== 'chosen' && t(`images.${images}`)}{' '}
              {images !== 'none' && (
                <button type="button" onClick={show3D}>
                  {t('images.show')}
                </button>
              )}
            </p>
          )}
        </Block>
      </section>

      <section {...section('hall')} aria-labelledby="palace-hall">
        <Block id="hall">
          <h2 id="palace-hall" tabIndex={-1} className="palace-big">{t('hall')}</h2>
          <p>{tHero('lede')}</p>
        </Block>
      </section>

      <section {...section('gallery')} aria-labelledby="palace-gallery" onClick={onPainting} onPointerMove={onPointerMove}>
        {PROJECTS.map((p, i) => (
          <Block key={p.slug} id={PROJECT_BLOCKS[i]!}>
            {i === 0 && <h2 id="palace-gallery" className="palace-room">{t('gallery')}</h2>}
            <h3 className="palace-big">{p.title}</h3>
            <p>{p.tagline[locale]}</p>
            <p className="palace-small">
              {p.year}, {p.role}. {p.tags.join(', ')}.
            </p>
            <p className="palace-links">
              <a href={sheetHash(p.slug)} data-sheet={p.slug} aria-haspopup="dialog" aria-label={`${t('project')}, ${p.title}`} onClick={sheet.pressed}>
                {t('project')}
              </a>
              <ProjectLinks of={i} />
            </p>
          </Block>
        ))}
      </section>

      <div {...section('crossing')} />

      <section {...section('study')} aria-labelledby="palace-study">
        <Block id="skills">
          <h2 id="palace-study" className="palace-room">{t('study')}</h2>
          <h3 className="palace-big">{t('skills')}</h3>
          <dl className="palace-families">
            {FAMILIES.map((f) => (
              <div key={f.id}>
                <dt>
                  <span aria-hidden="true">{f.hanzi}</span> {t(`families.${f.id}`)}
                </dt>
                <dd>{f.skills.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </Block>
        <Block id="path">
          <h3 className="palace-big">{tNow('title')}</h3>
          <ol className="palace-steps">
            {steps.map((s) => (
              <li key={s.org}>
                <h4>
                  {s.org}
                  {s.place && <span>, {s.place}</span>}
                </h4>
                <p>{s.role}</p>
                <p className="palace-small">
                  {s.period}
                  {s.points.length > 0 && <span className="palace-points">. {s.points.join(', ')}.</span>}
                </p>
              </li>
            ))}
          </ol>
          <div className="palace-foot">
            <p className="palace-links">
              <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">
                {t('cv')}
              </a>
            </p>
            <ParisClock />
          </div>
        </Block>
      </section>

      <section {...section('throne')} aria-labelledby="palace-letter">
        <Block id="contact">
          <Letter />
          <LetterFoot onBack={stopCoasting} />
        </Block>
      </section>

      <ProjectSheet open={sheet.open} turn={sheet.turn} close={sheet.close} onLost={settle} />
    </div>
  );
}

/** The thin line under the menu: its ends are the gate and the throne. */
const depthOfVisit = (u: number) => u / BLOCKS.contact[0] > 1 ? 1 : u / BLOCKS.contact[0];
