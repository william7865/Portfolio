import { setRequestLocale } from 'next-intl/server';
import { Palace } from '@/components/palais/Palace';

/** The palace, on its own address until it becomes the home page: kept out of search results. */
export const metadata = { robots: { index: false } };

export default async function PalaisPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  setRequestLocale(lang);
  return <Palace />;
}
