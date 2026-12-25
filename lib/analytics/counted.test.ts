import { describe, expect, it } from 'vitest';
import { counted } from './counted';

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const visit = { host: 'william-lin.com', userAgent: PHONE, own: false };

describe('counted', () => {
  it('counts a visitor of the real site', () => {
    expect(counted(visit)).toBe(true);
    expect(counted({ ...visit, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' })).toBe(true);
  });
  it('leaves out trials: a computer, a preview of a version', () => {
    for (const host of ['localhost:3000', '192.168.2.68:3108', 'portfolio-git-feat-palais.vercel.app', 'william-lin.com.example.org', null]) expect(counted({ ...visit, host }), String(host)).toBe(false);
  });
  it('leaves out robots', () => {
    for (const userAgent of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/143.0.0.0 Safari/537.36',
      'vercel-screenshot/1.0'
    ])
      expect(counted({ ...visit, userAgent }), userAgent).toBe(false);
  });
  it('keeps a phone whose name only looks like one', () => {
    expect(counted({ ...visit, userAgent: 'Mozilla/5.0 (Linux; Android 14; CUBOT KINGKONG) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36' })).toBe(true);
  });
  it('leaves out William', () => {
    expect(counted({ ...visit, own: true })).toBe(false);
  });
});
