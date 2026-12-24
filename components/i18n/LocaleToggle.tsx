'use client';

import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

export function LocaleToggle() {
  const t = useTranslations('nav');
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const current = (params?.lang as string) || 'fr';
  const next = current === 'fr' ? 'en' : 'fr';

  // SSR-safe target: start with the locale root, then upgrade to the deep link
  // after mount. usePathname() resolves differently on server vs. client during
  // streaming, which causes a hydration mismatch on the href.
  const [target, setTarget] = useState(`/${next}`);

  useEffect(() => {
    if (!pathname) return;
    const stripped = pathname.replace(new RegExp(`^/${current}(?=/|$)`), '');
    setTarget(`/${next}${stripped || ''}`);
  }, [pathname, current, next]);

  return (
    <Link
      href={target}
      onClick={(e) => {
        // In the palace, one stays where one stands: the page has the same height in both languages
        if (!document.documentElement.dataset.place || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        router.push(target, { scroll: false });
      }}
      aria-label={`FR / EN, ${t('switch')}`}
      className="font-mono text-xs tracking-[0.24em] text-[var(--color-gold)] hover:text-[var(--color-gold-bright)] transition-colors px-2 py-1"
    >
      <span className={current === 'fr' ? 'text-[var(--color-gold-bright)]' : 'opacity-60'}>FR</span>
      <span className="mx-1 opacity-40">/</span>
      <span className={current === 'en' ? 'text-[var(--color-gold-bright)]' : 'opacity-60'}>EN</span>
    </Link>
  );
}
