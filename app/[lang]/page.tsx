import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Palace } from '@/components/palais/Palace';
import { FILES } from '@/lib/palais/files';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return {
    alternates: {
      canonical: `/${lang}`,
      languages: { fr: '/fr', en: '/en', 'x-default': '/fr' }
    }
  };
}

export default async function HomePage({ params }: Props) {
  const { lang } = await params;
  setRequestLocale(lang);

  return (
    <>
      {/* The first picture (palace.css), asked for before the styles that name it have come */}
      <link rel="preload" as="image" href={`${FILES}arrival.webp`} media="(min-aspect-ratio: 1001/1000)" fetchPriority="high" />
      <link rel="preload" as="image" href={`${FILES}arrival-tall.webp`} media="(max-aspect-ratio: 1/1)" fetchPriority="high" />
      <Palace />
    </>
  );
}
