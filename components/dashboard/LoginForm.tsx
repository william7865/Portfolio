'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

/** What went wrong, and what to do about it. */
async function wrong(res: Response | null): Promise<string> {
  if (!res) return 'Le site ne répond pas. Vérifie ta connexion, puis réessaie.';
  if (res.status === 401 || res.status === 400) return 'Ce n’est pas le bon mot de passe.';
  if (res.status === 429) return `Trop d’essais. Réessaie dans ${Math.max(1, Math.ceil(Number(res.headers.get('Retry-After') ?? 60) / 60))} min.`;
  const { error } = await res.json().catch(() => ({ error: '' }));
  return error === 'not-configured' ? 'Le mot de passe n’est pas réglé sur le serveur (DASHBOARD_PASSWORD et SESSION_SECRET).' : 'Le site a eu un problème. Réessaie dans un instant.';
}

export function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!field.current!.value) return field.current!.focus();
    setBusy(true);
    setError('');
    const res = await fetch('/api/dashboard/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: field.current!.value })
    }).catch(() => null);
    // It stays busy until the page is there
    if (res?.ok) return router.replace('/dashboard');
    setError(await wrong(res));
    setBusy(false);
    field.current?.select();
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label htmlFor="dash-pw">Mot de passe</label>
      <input ref={field} id="dash-pw" type="password" autoComplete="current-password" autoFocus aria-invalid={error ? true : undefined} aria-describedby="dash-error" />
      <p id="dash-error" role="alert">
        {error}
      </p>
      <button type="submit" disabled={busy}>
        {busy ? 'Un instant…' : 'Entrer'}
      </button>
    </form>
  );
}
