/** What the statistics keep, said in words. */

const SOURCES: [RegExp, string][] = [
  [/(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\./, 'LinkedIn'],
  [/(^|\.)google\.(com|[a-z]{2}|(com|co)\.[a-z]{2})$|^com\.google\./, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)baidu\.com$/, 'Baidu'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)github\.com$/, 'GitHub'],
  [/(^|\.)(instagram|facebook)\.com$/, 'Instagram et Facebook'],
  [/(^|\.)(twitter|x)\.com$|^t\.co$/, 'X'],
  [/(^|\.)(chatgpt|openai)\.com$/, 'ChatGPT']
];
/** No source: the address was typed, kept, or pressed in an app that does not say. */
export const sourceName = (host: string | null) => (host ? (SOURCES.find(([at]) => at.test(host))?.[1] ?? host.replace(/^www\./, '')) : 'Lien direct');

const COUNTRIES = new Intl.DisplayNames(['fr'], { type: 'region', fallback: 'none' });
export function countryName(code: string | null): string {
  const known = code && /^[A-Z]{2}$/.test(code) && code !== 'XX' ? COUNTRIES.of(code) : undefined;
  return known ?? 'Pays inconnu';
}

const DEVICES: Record<string, string> = { desktop: 'Ordinateur', mobile: 'Téléphone', tablet: 'Tablette' };
export const deviceName = (device: string | null) => DEVICES[device ?? ''] ?? 'Inconnu';

const LANGS: Record<string, string> = { fr: 'Français', en: 'Anglais' };
export const langName = (lang: string | null) => LANGS[lang ?? ''] ?? 'Inconnue';
