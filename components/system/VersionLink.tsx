'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { MouseEvent } from 'react';
import { stopCoasting } from './SmoothScroll';

/** The part of the visit on the screen: both versions name them alike. */
function here() {
  const parts = [...document.querySelectorAll<HTMLElement>('#projets, #parcours, #contact')];
  return parts.filter((p) => p.getBoundingClientRect().top < window.innerHeight / 2).at(-1)?.id;
}

/** From the palace to the plain version of the site, or back, to the same place. */
export function VersionLink({ className }: { className?: string }) {
  const t = useTranslations('version');
  const lang = useLocale();
  const router = useRouter();
  const plain = usePathname().endsWith('/simple');
  const to = plain ? `/${lang}` : `/${lang}/simple`;
  const go = (e: MouseEvent) => {
    const part = here();
    if (!part || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    stopCoasting();
    router.push(`${to}#${part}`);
  };
  return (
    // Not fetched ahead: the palace has enough on its way
    <Link href={to} prefetch={false} className={className} onClick={go}>
      {t(plain ? 'palace' : 'simple')}
    </Link>
  );
}
