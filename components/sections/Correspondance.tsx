'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion } from 'framer-motion';
import { ContactForm } from '@/components/contact/ContactForm';
import { ScenePlate } from '@/components/motifs/ScenePlate';
import { useSfxContext } from '@/components/providers/SfxProvider';
import { useNearViewport } from '@/lib/useNearViewport';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';

/** When the seal lifts off the sheet in stamp.mp4, in ms. */
const STAMP_LANDS_MS = 2350;

/**
 * Final act. A sheet of paper on the lacquer desk, filmed from above: the form
 * is written on the sheet, and sending it plays the clip of the stone seal
 * coming over to stamp it.
 */
export function Correspondance() {
  const t = useTranslations('final');
  const reduce = usePrefersReducedMotion();
  const { play } = useSfxContext();
  const [sent, setSent] = useState(false);
  const successRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Last screen of the page: the clip and its still wait until the visitor is close
  const near = useNearViewport(videoRef);
  const [stampStill, setStampStill] = useState(false);

  useEffect(() => {
    if (!sent) return;
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      // Where playback is refused (Low Power Mode…), show the stamped sheet as a still
      void video.play().catch(() => setStampStill(true));
    }
    // The gong lands with the seal; focus follows once the stamp is on the page
    const gong = setTimeout(() => play('gong', 0.35), reduce ? 0 : STAMP_LANDS_MS);
    const focus = setTimeout(() => successRef.current?.focus(), reduce ? 0 : 400);
    return () => {
      clearTimeout(gong);
      clearTimeout(focus);
    };
  }, [sent, reduce, play]);

  return (
    <section aria-labelledby="final-title" className="relative">
      <div aria-hidden="true" className="contact-lead" />

      {/* #contact lands here, on the sheet, rather than on the lead-in above it */}
      <div id="contact" className="contact-desk">
        <div className="contact-stage">
          <div className="contact-film">
          {reduce || stampStill ? (
            <ScenePlate scene={sent ? 'stamp-end' : 'stamp'} />
          ) : (
            <video
              ref={videoRef}
              aria-hidden="true"
              tabIndex={-1}
              poster={near ? '/scenes/stamp.webp' : undefined}
              muted
              playsInline
              disablePictureInPicture
              preload={near ? 'auto' : 'none'}
              className="absolute inset-0 h-full w-full object-cover select-none pointer-events-none"
            >
              <source media="(max-width: 767px)" src="/scenes/stamp-sm.mp4" type="video/mp4" />
              <source src="/scenes/stamp.mp4" type="video/mp4" />
            </video>
          )}
          </div>

          <div className="contact-paper">
            <div className="contact-head">
              <h2 id="final-title">
                {t('title')}
              </h2>
              <AnimatePresence mode="wait" initial={false}>
                {sent ? (
                  <motion.p
                    key="sent"
                    ref={successRef}
                    tabIndex={-1}
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4 }}
                    className="outline-none"
                  >
                    {t('success')}
                  </motion.p>
                ) : (
                  <motion.p
                    key="intro"
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="opacity-80"
                  >
                    {t('subtitle')}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence initial={false}>
              {!sent && (
                <ContactForm key="form" onSent={() => setSent(true)} />
              )}
            </AnimatePresence>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="contact-foot absolute inset-x-0 bottom-0 h-[7%] pointer-events-none"
        />
      </div>
    </section>
  );
}
