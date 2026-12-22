'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSfxContext } from '@/components/providers/SfxProvider';
import { createAmbience, type Ambience } from './ambience';
import type { Tier } from './world';
import './palace.css';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

const COPY = {
  fr: {
    role: 'Développeur full stack à Paris',
    enter: 'Entrer dans le palais',
    projects: 'Projets',
    contact: 'Contact',
    cv: 'CV (PDF)',
    nav: 'Se déplacer dans le palais',
    places: ['La porte', 'La grande salle', 'Le trône'],
    hallTitle: 'La grande salle',
    hall: 'De chaque côté s’ouvriront la galerie des projets et le cabinet du lettré.',
    endTitle: 'La salle du trône',
    end: 'L’empereur vous reçoit. Ici, on m’écrira, et le message sera scellé de mon sceau.',
    back: 'Revenir à la porte',
    wait: 'On allume les lanternes…',
    still: 'Votre navigateur ne peut pas afficher la 3D. Voici la porte du palais en image.'
  },
  en: {
    role: 'Full stack developer in Paris',
    enter: 'Enter the palace',
    projects: 'Projects',
    contact: 'Contact',
    cv: 'CV (PDF)',
    nav: 'Move around the palace',
    places: ['The gate', 'The great hall', 'The throne'],
    hallTitle: 'The great hall',
    hall: 'The project gallery and the scholar’s study will open on either side.',
    endTitle: 'The throne room',
    end: 'The emperor receives you. This is where people will write to me, and the message will be sealed with my stamp.',
    back: 'Back to the gate',
    wait: 'Lighting the lanterns…',
    still: 'Your browser cannot show 3D. Here is the palace gate as a picture.'
  }
};
/** Same order as `places`. Kept here so three.js stays out of the page's first script. */
const STOPS = [0, 0.58, 1];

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

export function Palace({ lang }: { lang: string }) {
  const c = lang === 'en' ? COPY.en : COPY.fr;
  const { enabled, play } = useSfxContext();
  const target = useRef(0);
  const [mode, setMode] = useState<{ tier: Tier; still: boolean } | 'none' | null>(null);
  const [ready, setReady] = useState(false);
  const [place, setPlace] = useState(0);
  const title = useRef<HTMLDivElement | null>(null);
  const hall = useRef<HTMLDivElement | null>(null);
  const end = useRef<HTMLDivElement | null>(null);
  const line = useRef<HTMLSpanElement | null>(null);
  const ambience = useRef<Ambience | null>(null);
  const last = useRef({ open: 0, t: 0 });
  const travel = useRef(0);

  useEffect(() => {
    if (!canDraw()) {
      setMode('none');
      return;
    }
    const phone = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMode({ tier: phone ? 'low' : 'high', still });
  }, []);

  const room = () => document.documentElement.scrollHeight - window.innerHeight;

  useEffect(() => {
    const read = () => {
      target.current = room() > 0 ? Math.min(1, Math.max(0, window.scrollY / room())) : 0;
    };
    const stop = () => cancelAnimationFrame(travel.current);
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      ambience.current?.stop();
      ambience.current = null;
    }
  }, [enabled]);
  useEffect(() => () => ambience.current?.stop(), []);

  const goTo = useCallback((p: number) => {
    cancelAnimationFrame(travel.current);
    const from = window.scrollY;
    const to = p * room();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, to);
      return;
    }
    const ms = Math.min(7500, 1400 + (Math.abs(to - from) / Math.max(1, room())) * 9500);
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
      if (k < 1) travel.current = requestAnimationFrame(step);
    };
    travel.current = requestAnimationFrame(step);
  }, []);

  const enter = () => {
    if (enabled) {
      void play('gong', 0.35);
      ambience.current ??= createAmbience();
    }
    goTo(STOPS[1]!);
  };

  const onFrame = useCallback((p: number, audience: number) => {
    const show = (el: HTMLElement | null, o: number, dy = 0) => {
      if (!el) return;
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
      el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    };
    const away = ramp(0.03, 0.12, p);
    show(title.current, 1 - away, -40 * away);
    const h = ramp(0.52, 0.58, p) * (1 - ramp(0.7, 0.77, p));
    show(hall.current, h, 18 * (1 - h));
    // He walks in and sits first; the words come after
    const e = ramp(0.92, 0.985, p) * ramp(0.12, 0.55, audience);
    show(end.current, e, 18 * (1 - e));
    if (line.current) line.current.style.transform = `scaleX(${p.toFixed(4)})`;
    setPlace(p < 0.42 ? 0 : p < 0.86 ? 1 : 2);

    const now = performance.now();
    const open = ramp(0.15, 0.4, p);
    const speed = Math.abs(open - last.current.open) / Math.max(1, now - last.current.t) * 1000;
    last.current = { open, t: now };
    ambience.current?.set(ramp(0.4, 0.56, p), speed);
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  // Only for a visitor who is already listening to the palace
  const onSeated = useCallback(() => {
    if (ambience.current) void play('gong', 0.28);
  }, [play]);

  return (
    <div className="palace" data-ready={ready || mode === 'none'}>
      <div className="palace-view" aria-hidden="true">
        {mode === 'none' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/scenes/gate.webp" alt="" className="palace-fallback" />
        ) : (
          mode && <Scene tier={mode.tier} still={mode.still} target={target} onReady={onReady} onFrame={onFrame} onSeated={onSeated} />
        )}
        <div className="palace-veil" />
      </div>

      <p className="palace-wait" role="status">
        {ready || mode === 'none' ? '' : c.wait}
      </p>

      <nav className="palace-nav" aria-label={c.nav}>
        <ol>
          {c.places.map((name, i) => (
            <li key={name}>
              <button type="button" aria-current={place === i ? 'location' : undefined} onClick={() => goTo(STOPS[i]!)}>
                {name}
              </button>
            </li>
          ))}
        </ol>
        <span className="palace-line" aria-hidden="true">
          <span ref={line} />
        </span>
      </nav>

      <div ref={title} className="palace-title">
        <h1>William Lin</h1>
        <p className="palace-role">{c.role}</p>
        <div className="palace-actions">
          <button type="button" className="palace-enter" onClick={enter}>
            {c.enter}
          </button>
          <p className="palace-links">
            <a href={`/${lang}#projets`}>{c.projects}</a>
            <a href={`/${lang}#contact`}>{c.contact}</a>
            <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">
              {c.cv}
            </a>
          </p>
        </div>
        {mode === 'none' && <p className="palace-role">{c.still}</p>}
      </div>

      <div ref={hall} className="palace-caption" style={{ visibility: 'hidden' }}>
        <h2>{c.hallTitle}</h2>
        <p>{c.hall}</p>
      </div>

      <div ref={end} className="palace-caption" style={{ visibility: 'hidden' }}>
        <h2>{c.endTitle}</h2>
        <p>{c.end}</p>
        <button type="button" className="palace-enter" onClick={() => goTo(0)}>
          {c.back}
        </button>
      </div>
    </div>
  );
}
