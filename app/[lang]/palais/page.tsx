import { setRequestLocale } from 'next-intl/server';
import { Palace } from '@/components/palais/Palace';

/** SPIKE: the arrival at the palace. Throwaway, kept out of search results. */
export const metadata = { robots: { index: false } };

export default async function PalaisPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  setRequestLocale(lang);
  return <Palace lang={lang} />;
}
