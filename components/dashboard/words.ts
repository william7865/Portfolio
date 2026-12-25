import type { Bucket, RangeKey } from '@/lib/analytics/range';

/** 1 234 visites. In French, zero is singular. */
export const count = (n: number, word: string) => `${n.toLocaleString('fr-FR')} ${word}${n > 1 ? 's' : ''}`;

export const pages = (n: number) => `${count(n, 'page')} vue${n > 1 ? 's' : ''}`;

export const RANGE_WORDS: Record<RangeKey, { tab: string; during: string; before: string }> = {
  '24h': { tab: '24 h', during: 'ces 24 dernières heures', before: 'les 24 heures d’avant' },
  '7d': { tab: '7 jours', during: 'ces 7 derniers jours', before: 'les 7 jours d’avant' },
  '30d': { tab: '30 jours', during: 'ces 30 derniers jours', before: 'les 30 jours d’avant' },
  '90d': { tab: '3 mois', during: 'ces 3 derniers mois', before: 'les 3 mois d’avant' }
};

export const BUCKET_WORDS: Record<Bucket, string> = { hour: 'Heure par heure', day: 'Jour après jour', week: 'Semaine après semaine' };
