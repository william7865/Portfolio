import { Columns } from '@/components/dashboard/Columns';
import { Paper } from '@/components/dashboard/Paper';
import { Projects } from '@/components/dashboard/Projects';
import { RankedList } from '@/components/dashboard/RankedList';
import { Ranges } from '@/components/dashboard/Ranges';
import { BUCKET_WORDS, count, pages, RANGE_WORDS } from '@/components/dashboard/words';
import { requireSession } from '@/lib/analytics/guard';
import { getOpened, getSeries, getTotals, getVisitors } from '@/lib/analytics/queries';
import { normalizeRange, RANGES } from '@/lib/analytics/range';
import { bucketName, xTicks } from '@/lib/analytics/ticks';

export const dynamic = 'force-dynamic';

const MOMENTS = { hour: 'Heure', day: 'Jour', week: 'Semaine' };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ range?: string | string[] }> }) {
  await requireSession();
  const asked = (await searchParams).range;
  const range = normalizeRange(Array.isArray(asked) ? asked[0] : asked);
  const { bucket } = RANGES[range];
  const words = RANGE_WORDS[range];
  const [totals, series, visitors, opened] = await Promise.all([getTotals(range), getSeries(range), getVisitors(range), getOpened(range)]);

  return (
    <main className="register">
      <header>
        <form action="/api/dashboard/logout" method="post">
          <button type="submit">Se déconnecter</button>
        </form>
        <h1>Les visites du palais</h1>
        <p className="register-total">
          <strong>{totals.visits.toLocaleString('fr-FR')}</strong>
          <span>
            {totals.visits > 1 ? 'visites' : 'visite'} {words.during}
          </span>
        </p>
        <p>
          {totals.before > 0 ? `${count(totals.before, 'visite')} ${words.before}.` : `Aucune visite ${words.before}.`} {pages(totals.views)} en tout.
        </p>
        <Ranges current={range} />
      </header>
      <Paper>
        <section>
          <h2>{BUCKET_WORDS[bucket]}</h2>
          <Columns moment={MOMENTS[bucket]} ticks={xTicks(series, bucket)} columns={series.map((p) => ({ name: bucketName(p.key, bucket), visits: p.visits, views: p.views, now: p.partial }))} />
        </section>
        <Projects opened={opened} />
        <div className="register-pair">
          <RankedList title="D’où ils viennent" rows={visitors.sources} />
          <RankedList title="De quel pays" rows={visitors.countries} />
        </div>
        {/* Over 24 hours it would say the same as the first one */}
        {bucket !== 'hour' && (
          <section>
            <h2>À quelle heure ils arrivent</h2>
            <Columns moment="Heure" ticks={[0, 6, 12, 18, 23].map((h) => ({ index: h, label: `${h} h` }))} columns={visitors.hours.map((visits, h) => ({ name: `de ${h} h à ${h + 1} h`, visits }))} />
          </section>
        )}
        <div className="register-pair">
          <RankedList title="Avec quel appareil" rows={visitors.devices} />
          <RankedList title="Dans quelle langue" rows={visitors.langs} />
        </div>
        <p className="register-foot">
          Une visite, c’est une personne sur une journée : si elle revient le lendemain, elle compte à nouveau. Les heures sont celles de Paris. Les robots, les essais et tes propres visites depuis ce navigateur ne comptent pas.
        </p>
      </Paper>
    </main>
  );
}
