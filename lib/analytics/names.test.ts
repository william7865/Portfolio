import { describe, expect, it } from 'vitest';
import { countryName, deviceName, langName, sourceName } from './names';

describe('names', () => {
  it('gives one name to all the addresses of a source', () => {
    for (const host of ['www.linkedin.com', 'linkedin.com', 'lnkd.in', 'com.linkedin.android']) expect(sourceName(host), host).toBe('LinkedIn');
    for (const host of ['www.google.com', 'www.google.co.uk', 'google.fr', 'com.google.android.gm']) expect(sourceName(host), host).toBe('Google');
    expect(sourceName('m.baidu.com')).toBe('Baidu');
  });
  it('does not mistake a site for another', () => {
    expect(sourceName('notlinkedin.com')).toBe('notlinkedin.com');
    expect(sourceName('www.max.com')).toBe('max.com');
    expect(sourceName('google.example.org')).toBe('google.example.org');
  });
  it('says when nobody knows', () => {
    expect(sourceName(null)).toBe('Lien direct');
    expect(countryName(null)).toBe('Pays inconnu');
    expect(countryName('XX')).toBe('Pays inconnu');
    expect(countryName('nonsense')).toBe('Pays inconnu');
  });
  it('says the rest in French', () => {
    expect(countryName('US')).toBe('États-Unis');
    expect(deviceName('mobile')).toBe('Téléphone');
    expect(langName('en')).toBe('Anglais');
  });
});
