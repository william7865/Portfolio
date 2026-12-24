import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Hero } from '@/components/sections/Hero';
import { Works } from '@/components/sections/Works';
import { Skills } from '@/components/sections/Skills';
import { Path } from '@/components/sections/Path';
import { Gate } from '@/components/sections/Gate';
import { Correspondance } from '@/components/sections/Correspondance';

type Props = { params: Promise<{ lang: string }> };

/** The site before the palace, for whoever prefers it: kept out of search results. */
export const metadata: Metadata = { robots: { index: false } };

export default async function SimplePage({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);

  return (
    <>
      <Hero />
      <Works />
      <Skills />
      <Path />
      <Gate />
      <Correspondance />
    </>
  );
}
