'use client';

import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { LETTER_MAX } from '@/lib/letter';
import { useLetter } from './useLetter';

/** The letter of the filmed desk: what it is written on is up to the page. In the palace, see components/palais/Letter.tsx. */
export function ContactForm({ onSent }: { onSent: () => void }) {
  const t = useTranslations('final');
  const { register, errors, status, submit } = useLetter(onSent);

  return (
    <motion.form
      onSubmit={submit}
      noValidate
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="contact-form"
    >
      <div>
        <label htmlFor="name">{t('fields.name')}</label>
        <input
          id="name"
          type="text"
          placeholder={t('fields.namePlaceholder')}
          autoComplete="name"
          aria-invalid={errors.name ? 'true' : undefined}
          aria-describedby={errors.name ? 'name-error' : undefined}
          maxLength={LETTER_MAX.name}
          {...register('name')}
        />
        {errors.name && <p id="name-error" className="field-error">{t('validation.name')}</p>}
      </div>

      <div>
        <label htmlFor="email">{t('fields.email')}</label>
        <input
          id="email"
          type="email"
          placeholder={t('fields.emailPlaceholder')}
          autoComplete="email"
          aria-invalid={errors.email ? 'true' : undefined}
          aria-describedby={errors.email ? 'email-error' : undefined}
          maxLength={LETTER_MAX.email}
          {...register('email')}
        />
        {errors.email && <p id="email-error" className="field-error">{t('validation.email')}</p>}
      </div>

      <div>
        <label htmlFor="message">{t('fields.message')}</label>
        <textarea
          id="message"
          rows={4}
          placeholder={t('fields.messagePlaceholder')}
          aria-invalid={errors.message ? 'true' : undefined}
          aria-describedby={errors.message ? 'message-error' : undefined}
          maxLength={LETTER_MAX.message}
          {...register('message')}
        />
        {errors.message && <p id="message-error" className="field-error">{t('validation.message')}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="submit" disabled={status === 'sending'} className="contact-send">
          {status === 'sending' ? t('sending') : t('send')}
        </button>
        {status === 'error' && (
          <p className="field-error" role="alert" style={{ marginTop: 0 }}>
            {t('error')}
          </p>
        )}
      </div>
    </motion.form>
  );
}
