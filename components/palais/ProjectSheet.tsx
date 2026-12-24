'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { pictureOf, PROJECTS } from '@/lib/palais/content';
import './sheet.css';

const wrap = (i: number) => (i + PROJECTS.length) % PROJECTS.length;

/** The links of a project, where it has some. */
export function ProjectLinks({ of: i }: { of: number }) {
  const t = useTranslations('palace');
  const p = PROJECTS[i]!;
  return ([['demo', p.demo], ['code', p.repo]] as const).map(
    ([kind, url]) =>
      url && (
        <a key={kind} href={url} target="_blank" rel="noopener noreferrer" aria-label={t('newTab', { label: t(kind), name: p.title })}>
          {t(kind)}
        </a>
      )
  );
}

/**
 * A project, close up: a painted scroll unrolled over the gallery. A native dialog: the page behind it is out of
 * reach, Esc closes it, and the focus goes back where it was; `onLost` finds it a place if it was nowhere.
 */
export function ProjectSheet({ open, turn, close, onLost }: { open: number; turn: (i: number) => void; close: () => void; onLost: () => void }) {
  const t = useTranslations('palace');
  const locale = useLocale() as 'fr' | 'en';
  const dialog = useRef<HTMLDialogElement | null>(null);
  const paper = useRef<HTMLDivElement | null>(null);
  const title = useRef<HTMLHeadingElement | null>(null);
  // It keeps its project while it goes away
  const [last, setLast] = useState(-1);
  if (open >= 0 && open !== last) setLast(open);
  const i = Math.max(0, open >= 0 ? open : last);

  useEffect(() => {
    const d = dialog.current!;
    // Each project is read from its beginning
    paper.current?.scrollTo(0, 0);
    if (open >= 0 && !d.open) {
      d.showModal();
      title.current?.focus();
    } else if (open < 0 && d.open) {
      d.close();
      // Opened by its address, it has nothing to give the focus back to
      if (document.activeElement === document.body) onLost();
    }
    // The title one was on went away with its project
    if (open >= 0 && !d.contains(document.activeElement)) title.current?.focus();
  }, [open, onLost]);

  const p = PROJECTS[i]!;
  const picture = pictureOf(p.slug);
  const points = p.points?.[locale] ?? [];
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') turn(wrap(i - 1));
    if (e.key === 'ArrowRight') turn(wrap(i + 1));
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="sheet-title"
      data-lenis-prevent
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div ref={paper} className="sheet-paper">
        <div aria-live="polite">
          <article key={p.slug} className="sheet-project">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={open >= 0 || last >= 0 ? picture.src : undefined} width={1600} height={1000} alt={t(picture.painted ? 'sheet.painting' : 'sheet.photo', { name: p.title })} />
              {picture.credit && <figcaption>{picture.credit}</figcaption>}
            </figure>
            <div className="sheet-words">
              <h2 ref={title} id="sheet-title" tabIndex={-1}>
                <span lang="zh-Hant" aria-hidden="true">
                  {p.hanzi}
                </span>
                {p.title}
              </h2>
              <p>{p.tagline[locale]}</p>
              {points.length > 0 && (
                <ul>
                  {points.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
              <p className="sheet-small">
                {p.year}, {p.role}. {p.tags.join(', ')}.
              </p>
              {(p.demo || p.repo) && (
                <p className="sheet-links">
                  <ProjectLinks of={i} />
                </p>
              )}
            </div>
          </article>
        </div>
        <nav className="sheet-turn">
          {([['previous', -1], ['next', 1]] as const).map(([way, by]) => {
            const { title } = PROJECTS[wrap(i + by)]!;
            return (
              <button key={way} type="button" data-way={way} aria-label={t(`sheet.${way}`, { name: title })} onClick={() => turn(wrap(i + by))}>
                <svg viewBox="0 0 12 20" aria-hidden="true">
                  <path d="M10 2 2 10l8 8" />
                </svg>
                {title}
              </button>
            );
          })}
        </nav>
      </div>
      <button type="button" className="sheet-close" aria-label={t('sheet.close')} onClick={close}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 3l14 14M17 3 3 17" />
        </svg>
      </button>
      <span className="sheet-roller" aria-hidden="true" />
      <span className="sheet-roller" aria-hidden="true" />
    </dialog>
  );
}
