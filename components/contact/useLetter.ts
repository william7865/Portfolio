'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { letterSchema, type LetterText } from '@/lib/letter';
import { useSfxContext } from '@/components/providers/SfxProvider';

/** A letter begun in one language can be finished in the other. */
let draft: LetterText | undefined;
const blank: LetterText = { name: '', email: '', message: '' };

export type LetterStatus = 'idle' | 'sending' | 'error' | 'sent';

/**
 * A letter to William, whatever it is written on: its fields, their checks, its sending.
 * @param least how long it takes to leave, at the very least, in ms: the time to see it go
 */
export function useLetter(onSent?: () => void, least = 0) {
  const { play } = useSfxContext();
  const [status, setStatus] = useState<LetterStatus>('idle');
  const gone = useRef(false);
  const { register, handleSubmit, getValues, reset, watch, setFocus, formState } = useForm<LetterText>({
    resolver: zodResolver(letterSchema),
    mode: 'onBlur',
    defaultValues: blank
  });

  useEffect(() => {
    // Here and not in the default values: the other form only hands its draft over as it goes away
    if (draft) reset(draft);
    return () => {
      draft = gone.current ? undefined : getValues();
    };
  }, [getValues, reset]);

  const send = async (values: LetterText) => {
    if (gone.current || status === 'sending') return;
    setStatus('sending');
    play('tick', 0.35);
    try {
      const [res] = await Promise.all([
        fetch('/api/contact', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(values)
        }),
        new Promise((done) => setTimeout(done, least))
      ]);
      if (!res.ok) throw new Error('send-failed');
      gone.current = true;
      setStatus('sent');
      onSent?.();
    } catch {
      setStatus('error');
    }
  };
  const submit = (e: FormEvent) => void handleSubmit(send)(e);

  /** A new sheet. */
  const again = () => {
    gone.current = false;
    reset(blank);
    setStatus('idle');
    // Once its fields are there again
    setTimeout(() => setFocus('name'));
  };

  return { register, errors: formState.errors, status, submit, again, watch };
}
