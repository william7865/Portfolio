'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ContactForm } from '@/components/contact/ContactForm';
import { useSfxContext } from '@/components/providers/SfxProvider';
import { ParisClock } from '@/components/system/ParisClock';
import { stopCoasting } from '@/components/system/SmoothScroll';
import { FAMILIES, PROJECTS } from '@/lib/palais/content';
import { FILM_FROM, FILM_LEADS, LINES, type Line } from '@/lib/palais/film';
import { viewAt } from '@/lib/palais/path';
import { anchorAt, BLOCKS, END, FROM, opening, scrollFor, shown, STATIONS, visitAt, type Anchor, type BlockId } from '@/lib/palais/stations';
import { createAmbience, type Ambience } from './ambience';
import { Block } from './Block';
import { Guard } from './Guard';
import type { Moment } from './Scene';
import type { Tier } from './world';
import './palace.css';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

type Mode = { tier: Tier; still: boolean } | 'none' | null;
type Step = { period: string; org: string; place: string; role: string; points: string[] };

const ANCHORS = STATIONS.flatMap((s) => (s.anchor ? [s.anchor] : []));
/** What the emperor says, as he says it; what it means is in the messages. */
const VOICE = Object.entries(LINES) as [Line, string][];
const PROJECT_BLOCKS = ['project1', 'project2', 'project3'] as const;

const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function canDraw() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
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
  const tFinal = useTranslations('final');
  const locale = useLocale() as 'fr' | 'en';
  const { enabled, play } = useSfxContext();

  const root = useRef<HTMLDivElement | null>(null);
  const line = useRef<HTMLSpanElement | null>(null);
  const layout = useRef<ReturnType<typeof measure>>({ tops: [], unit: 0 });
  /** Where the page is, in screens. The 3D walks after it. */
  const target = useRef(0);
  const writing = useRef(false);
  /** What had the focus when the visitor left for another window. */
  const left = useRef<EventTarget | null>(null);
  const live = useRef(false);
  const [mode, setMode] = useState<Mode>(null);
  const [ready, setReady] = useState(false);
  const [place, setPlace] = useState<Anchor>('accueil');
  const [sent, setSent] = useState(false);
  const thanks = useRef<HTMLParagraphElement | null>(null);
  const ambience = useRef<Ambience | null>(null);
  const last = useRef({ open: 0, t: 0 });
  /** In the great hall a scene plays, like a film; `skip` tells the 3D not to wait for its end. */
  const [film, setFilm] = useState(false);
  const filming = useRef(false);
  const skip = useRef(false);
  const skipRef = useRef<HTMLButtonElement | null>(null);
  const walk = useRef(0);

  // ── The words follow the walk ─────────────────────────────────────────────
  const paint = useCallback(({ u, sheet, bars, said }: Moment) => {
    const el = root.current;
    if (!el) return;
    el.style.setProperty('--bars', bars.toFixed(3));
    for (const v of el.querySelectorAll<HTMLElement>('[data-voice]')) v.style.opacity = said?.line === v.dataset.voice ? said!.force.toFixed(3) : '0';
    for (const b of el.querySelectorAll<HTMLElement>('[data-block]')) {
      const id = b.dataset.block as BlockId;
      const o = id === 'contact' ? shown(id, u) * Math.min(1, sheet * 3) : shown(id, u);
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
      if (!live.current) paint({ u: target.current, sheet: 1, bars: 0, film: -1, said: null });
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

  const goTo = useCallback((u: number, onFoot = false) => {
    cancelAnimationFrame(walk.current);
    stopCoasting();
    const from = window.scrollY;
    const to = scrollFor(u, layout.current.tops, layout.current.unit);
    if (!onFoot || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: to, behavior: 'instant' });
      return;
    }
    const ms = Math.min(7500, 1400 + (Math.abs(to - from) / Math.max(1, layout.current.unit)) * 1700);
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
      if (k < 1) walk.current = requestAnimationFrame(step);
    };
    walk.current = requestAnimationFrame(step);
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
    if (!back && shown(id, target.current) < 0.5) goTo(BLOCKS[id][0] + 0.01);
  };
  const onBlur = (e: FocusEvent) => {
    writing.current = false;
    left.current = document.activeElement === e.target ? e.target : null;
  };

  // ── The 3D ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!canDraw()) {
      setMode('none');
      return;
    }
    const phone = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMode({ tier: phone ? 'low' : 'high', still });
  }, []);

  const onReady = useCallback(() => {
    live.current = true;
    setReady(true);
  }, []);
  const onFail = useCallback(() => {
    live.current = false;
    if (root.current) delete root.current.dataset.dark;
    setMode('none');
    filming.current = false;
    setFilm(false);
    paint({ u: target.current, sheet: 1, bars: 0, film: -1, said: null });
  }, [paint]);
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
    // A few steps inside, the scene of the hall takes over
    goTo(FILM_FROM + 0.05, true);
    if (enabled) {
      void play('gong', 0.35);
      ambience.current ??= createAmbience();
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
    if (document.activeElement?.closest('[data-block="title"]')) skipRef.current?.focus({ preventScroll: true });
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

  useEffect(() => {
    if (!sent) return;
    void playRef.current('gong', 0.35);
    thanks.current?.focus({ preventScroll: true });
  }, [sent]);

  const onSent = () => {
    // The field goes away with the form, without a word
    writing.current = false;
    setSent(true);
  };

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
    <div ref={root} className="palace" data-ready={ready || mode === 'none'} data-film={film || undefined} onFocus={onFocus} onBlur={onBlur}>
      <div className="palace-view" aria-hidden="true">
        {mode === 'none' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/scenes/gate.webp" alt="" className="palace-fallback" />
        ) : (
          mode && (
            <Guard onFail={onFail}>
              <Scene
                tier={mode.tier}
                still={mode.still}
                target={target}
                writing={writing}
                onReady={onReady}
                onFrame={onFrame}
                onDark={onDark}
                onFilm={onFilm}
                skipped={skipped}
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
        <div className="palace-veil" />
        <div className="palace-dark" />
      </div>

      <p className="palace-wait" role="status">
        {ready || mode === 'none' ? '' : t('wait')}
      </p>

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
            <button type="button" className="palace-enter" onClick={enter}>
              {t('enter')}
            </button>
            <p className="palace-links">
              <a href="#projets" onClick={stopCoasting}>{tHero('links.projects')}</a>
              <a href="#contact" onClick={stopCoasting}>{tHero('links.contact')}</a>
              <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">
                {tHero('links.cv')}
              </a>
            </p>
          </div>
          {mode === 'none' && <p className="palace-role">{t('still')}</p>}
        </Block>
      </section>

      <section {...section('hall')} aria-labelledby="palace-hall">
        <Block id="hall">
          <h2 id="palace-hall" tabIndex={-1} className="palace-big">{t('hall')}</h2>
          <p>{tHero('lede')}</p>
        </Block>
      </section>

      <section {...section('gallery')} aria-labelledby="palace-gallery">
        {PROJECTS.map((p, i) => (
          <Block key={p.slug} id={PROJECT_BLOCKS[i]!}>
            {i === 0 && <h2 id="palace-gallery" className="palace-room">{t('gallery')}</h2>}
            <h3 className="palace-big">{p.title}</h3>
            <p>{p.tagline[locale]}</p>
            <p className="palace-small">
              {p.year}, {p.role}. {p.tags.join(', ')}.
            </p>
            {(p.demo || p.repo) && (
              <p className="palace-links">
                {([['demo', p.demo], ['code', p.repo]] as const).map(
                  ([kind, url]) =>
                    url && (
                      <a key={kind} href={url} target="_blank" rel="noopener noreferrer" aria-label={t('newTab', { label: t(kind), name: p.title })}>
                        {t(kind)}
                      </a>
                    )
                )}
              </p>
            )}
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
          <div className="palace-sheet">
            <h2 id="palace-letter">{tFinal('title')}</h2>
            {sent ? (
              <p ref={thanks} tabIndex={-1} role="status">
                {tFinal('success')}
              </p>
            ) : (
              <>
                <p>{tFinal('subtitle')}</p>
                <ContactForm onSent={onSent} />
              </>
            )}
          </div>
          <p className="palace-links palace-back">
            <a href="#accueil" onClick={stopCoasting}>{t('back')}</a>
          </p>
        </Block>
      </section>
    </div>
  );
}

/** The thin line under the menu: its ends are the gate and the throne. */
const depthOfVisit = (u: number) => u / BLOCKS.contact[0] > 1 ? 1 : u / BLOCKS.contact[0];
