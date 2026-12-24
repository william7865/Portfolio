'use client';

import { useEffect, useRef, type ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { useLetter } from '@/components/contact/useLetter';
import { Seal } from '@/components/motifs/Seal';
import { useEasterEgg } from '@/components/providers/EasterEggProvider';
import { useSfxContext } from '@/components/providers/SfxProvider';
import { VersionLink } from '@/components/system/VersionLink';
import { LETTER_MAX, stillShort } from '@/lib/letter';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import './letter.css';

const LINKEDIN = 'https://www.linkedin.com/in/william-lin-623165295/';
/** The seal comes over the sheet, then falls on it: the print, the gong and the answer wait for it. Same times in letter.css. */
const COMES_MS = 700;
const LANDS_MS = 300;

/** A field of the letter. What is wrong is said beside its name: nothing moves. */
function Line({ id, label, error, long, ...field }: { id: string; label: string; error?: string; long?: boolean } & ComponentProps<'input'> & ComponentProps<'textarea'>) {
  const Tag = long ? 'textarea' : 'input';
  return (
    <div className="letter-line">
      <label htmlFor={id}>{label}</label>
      {error && <p id={`${id}-error`}>{error}</p>}
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...field} />
    </div>
  );
}

/**
 * The letter to the emperor: gold ink on indigo paper, between two rollers.
 * Once it has left, it stays before the visitor as they wrote it, closed by
 * the seal.
 */
export function Letter() {
  const t = useTranslations('final');
  const tLetter = useTranslations('palace.letter');
  const reduce = usePrefersReducedMotion();
  const { play } = useSfxContext();
  const { register, errors, status, submit, again, watch } = useLetter(undefined, reduce ? 0 : COMES_MS);
  const answer = useRef<HTMLParagraphElement | null>(null);
  const sent = status === 'sent';

  useEffect(() => {
    if (!sent) return;
    const lands = setTimeout(
      () => {
        void play('gong', 0.35);
        answer.current?.focus({ preventScroll: true });
      },
      reduce ? 0 : LANDS_MS
    );
    return () => clearTimeout(lands);
  }, [sent, reduce, play]);

  const left = stillShort(errors.message ? watch('message') : '');

  return (
    <div className="palace-sheet" data-state={status}>
      <div className="letter-paper">
        <h2 id="palace-letter">{t('title')}</h2>
        <p>{t('subtitle')}</p>
        <form onSubmit={submit} noValidate>
          <Line id="name" type="text" label={t('fields.name')} placeholder={t('fields.namePlaceholder')} autoComplete="name" maxLength={LETTER_MAX.name} readOnly={sent} error={errors.name && tLetter('name')} {...register('name')} />
          <Line id="email" type="email" label={t('fields.email')} placeholder={t('fields.emailPlaceholder')} autoComplete="email" maxLength={LETTER_MAX.email} readOnly={sent} error={errors.email && tLetter('email')} {...register('email')} />
          <Line id="message" long rows={4} label={t('fields.message')} placeholder={t('fields.messagePlaceholder')} maxLength={LETTER_MAX.message} readOnly={sent} error={errors.message && tLetter('message', { n: left })} {...register('message')} />
          <div className="letter-end">
            {sent ? (
              <div className="letter-answer">
                <p ref={answer} tabIndex={-1} role="status">
                  {t('success')}
                </p>
                <button type="button" className="letter-again" onClick={again}>
                  {tLetter('again')}
                </button>
              </div>
            ) : (
              <div>
                <button type="submit" className="letter-send" disabled={status === 'sending'}>
                  {status === 'sending' ? t('sending') : t('send')}
                </button>
                {status === 'error' && (
                  <p role="alert">
                    {tLetter.rich('error', {
                      a: (words) => (
                        <a href={LINKEDIN} target="_blank" rel="noopener noreferrer">
                          {words}
                        </a>
                      )
                    })}
                  </p>
                )}
              </div>
            )}
            {/* Where the seal will fall */}
            <span className="letter-place" aria-hidden="true">
              <span>林</span>
            </span>
          </div>
        </form>
      </div>
      <span className="letter-roller" aria-hidden="true" />
      <span className="letter-roller" aria-hidden="true" />
      <span className="letter-seal" aria-hidden="true" />
    </div>
  );
}

/** Under the letter, what the foot of the other pages holds. */
export function LetterFoot({ onBack }: { onBack: () => void }) {
  const t = useTranslations('palace');
  const tSeal = useTranslations('hero');
  const { sealClick } = useEasterEgg();
  return (
    <div className="letter-foot">
      <Seal glyph="林" size={26} rotate={-5} onClick={sealClick} ariaLabel={tSeal('seal')} />
      <nav aria-label={t('letter.links')}>
        <a href="/CV.pdf" target="_blank" rel="noopener noreferrer">{t('letter.cv')}</a>
        <a href="https://github.com/william7865" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href={LINKEDIN} target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <VersionLink />
      </nav>
      <a href="#accueil" onClick={onBack}>{t('back')}</a>
    </div>
  );
}
