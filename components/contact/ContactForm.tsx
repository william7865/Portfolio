'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { useSfxContext } from '@/components/providers/SfxProvider';

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  message: z.string().min(20)
});
type FormData = z.infer<typeof schema>;

/** A letter begun in one language can be finished in the other. */
let draft: FormData | undefined;
const blank: FormData = { name: '', email: '', message: '' };

/** The letter itself: its fields, their checks, its sending. What it is written on is up to the page. */
export function ContactForm({ onSent }: { onSent: () => void }) {
  const t = useTranslations('final');
  const { play } = useSfxContext();
  const [status, setStatus] = useState<'idle' | 'sending' | 'error'>('idle');
  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors }
  } = useForm<FormData>({ resolver: zodResolver(schema), mode: 'onBlur', defaultValues: blank });

  useEffect(() => {
    // Here and not in the default values: the other form only hands its draft over as it goes away
    if (draft) reset(draft);
    return () => {
      draft = getValues();
    };
  }, [getValues, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setStatus('sending');
    play('tick', 0.35);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values)
      });
      if (!res.ok) throw new Error('send-failed');
      setStatus('idle');
      reset(blank);
      onSent();
    } catch {
      setStatus('error');
    }
  });

  return (
    <motion.form
      onSubmit={onSubmit}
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
