import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./lib/i18n.ts');

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload'
  },
  // Scoped to clickjacking / base-tag / plugin / exfiltration defenses. script-src is
  // still omitted: locking it down needs a per-request nonce, which needs middleware on
  // every route, and middleware currently skips /dashboard and /api by design. Until
  // then this is defense in depth around an app with no known injection sink, not an
  // XSS mitigation — treat input validation as the actual control.
  //
  // form-action/frame-src add no risk here: the login posts via fetch (not a form
  // action) and the app embeds no frames — verified before narrowing.
  {
    key: 'Content-Security-Policy',
    value: [
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
      "frame-src 'none'"
    ].join('; ')
  }
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: import.meta.dirname,
  async redirects() {
    // Where the palace was before it became the home page. The browser keeps the #place by itself.
    return [{ source: '/:lang(fr|en)/palais', destination: '/:lang', permanent: false }];
  },
  async rewrites() {
    // See lib/palais/files.ts
    return [{ source: '/palais-:version(\\d+)/:path*', destination: '/palais/:path*' }];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/palais-:version(\\d+)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
      },
      // Clips and stills are megabytes and not content-hashed: a day in the
      // browser cache, then a background refresh, instead of a re-check per visit.
      {
        source: '/scenes/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }
        ]
      }
    ];
  }
};

export default withNextIntl(nextConfig);
