/** Tells the statistics, once and without a name, that this address of the site was opened (app/api/collect). */
export function tell(path: string, lang: string) {
  if (navigator.doNotTrack === '1') return;
  const payload = JSON.stringify({ path, lang, referrer: document.referrer || null });
  try {
    if (navigator.sendBeacon?.('/api/collect', new Blob([payload], { type: 'application/json' }))) return;
  } catch {
    // fall through to fetch
  }
  fetch('/api/collect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true
  }).catch(() => {});
}
