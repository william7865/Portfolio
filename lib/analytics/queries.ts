import { getSql } from './db';
import { countryName, deviceName, langName, sourceName } from './names';
import { parisClock, TZ } from './paris';
import { RANGES, type RangeKey, type RangeSpec } from './range';
import { ranked, type Ranked } from './ranked';
import { fillBuckets, type Point } from './series';

/**
 * A visit is one person on one day: `visitor_hash` changes at midnight (hash.ts), so counting the distinct ones over a
 * month counts the visits, and never says how many people that makes.
 *
 * `path` is a page (/fr), or a project opened from it (/fr#projet-forkmap).
 */

/**
 * Offsets for `make_interval`. Exactly one is non-zero.
 * Keeping all three bound as parameters avoids splicing a unit into the SQL text.
 *
 * Exported for tests: `count - 1` is where an off-by-one silently shifts the whole window.
 */
export function offsets(spec: RangeSpec) {
  const n = spec.count - 1;
  return {
    hours: spec.bucket === 'hour' ? n : 0,
    days: spec.bucket === 'day' ? n : 0,
    weeks: spec.bucket === 'week' ? n : 0
  };
}

/** Where the range begins, on a clock in Paris. */
function start(range: RangeKey) {
  const { hours, days, weeks } = offsets(RANGES[range]);
  return getSql()`(date_trunc(${RANGES[range].bucket}, now() AT TIME ZONE ${TZ}) - make_interval(hours => ${hours}, days => ${days}, weeks => ${weeks}))`;
}
/**
 * The events of the range. Those without a country are left out: until December 2026 the trials made on a computer were
 * recorded too, and only the live site knows the country.
 * It is the constant that is converted, not `ts`: converted, `ts` would no longer match its index.
 */
const during = (range: RangeKey) => getSql()`country IS NOT NULL AND ts >= ${start(range)} AT TIME ZONE ${TZ}`;

export interface Totals {
  visits: number;
  /** Over the same time, just before. */
  before: number;
  views: number;
}

export async function getTotals(range: RangeKey): Promise<Totals> {
  const [row] = (await getSql()`
    WITH w AS (SELECT ${start(range)} AT TIME ZONE ${TZ} AS start)
    SELECT
      count(DISTINCT visitor_hash) FILTER (WHERE ts >= start)::int AS visits,
      count(DISTINCT visitor_hash) FILTER (WHERE ts < start)::int AS before,
      count(*) FILTER (WHERE ts >= start AND path NOT LIKE '%#%')::int AS views
    FROM events, w
    WHERE country IS NOT NULL AND ts >= start - (now() - start)
  `) as Totals[];
  return row!;
}

/** One point per bucket, gap-filled. The last point is the in-progress bucket. */
export async function getSeries(range: RangeKey): Promise<Point[]> {
  const { bucket, count } = RANGES[range];
  const rows = (await getSql()`
    SELECT to_char(date_trunc(${bucket}, ts AT TIME ZONE ${TZ}), 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS key,
           count(DISTINCT visitor_hash)::int AS visits,
           count(*) FILTER (WHERE path NOT LIKE '%#%')::int AS views
    FROM events
    WHERE ${during(range)}
    GROUP BY 1
  `) as Point[];
  return fillBuckets(rows, { bucket, count, now: parisClock(new Date()) });
}

interface VisitRow {
  of: 'source' | 'country' | 'device' | 'lang' | 'hour';
  value: string | null;
  visits: number;
}

export interface Visitors {
  sources: Ranked[];
  countries: Ranked[];
  devices: Ranked[];
  langs: Ranked[];
  /** Visits by the hour they began, 0 to 23. */
  hours: number[];
}

/** Who came: each visit counts once in each list, whatever the pages it opened. */
export async function getVisitors(range: RangeKey): Promise<Visitors> {
  const rows = (await getSql()`
    WITH visit AS (
      SELECT (array_agg(referrer_host ORDER BY ts) FILTER (WHERE referrer_host IS NOT NULL))[1] AS source,
             min(country) AS country,
             min(device) AS device,
             (array_agg(lang ORDER BY ts DESC) FILTER (WHERE lang IS NOT NULL))[1] AS lang,
             extract(hour FROM min(ts) AT TIME ZONE ${TZ})::int::text AS hour
      FROM events
      WHERE ${during(range)}
      GROUP BY visitor_hash
    )
    SELECT "of", value, count(*)::int AS visits
    FROM visit, LATERAL (VALUES ('source', source), ('country', country), ('device', device), ('lang', lang), ('hour', hour)) AS v("of", value)
    GROUP BY 1, 2
  `) as VisitRow[];
  const list = (of: VisitRow['of'], name: (value: string | null) => string, most?: number) => ranked(rows.filter((r) => r.of === of).map((r) => ({ label: name(r.value), visits: r.visits })), most);
  return {
    sources: list('source', sourceName, 7),
    countries: list('country', countryName, 7),
    devices: list('device', deviceName),
    langs: list('lang', langName),
    hours: Array.from({ length: 24 }, (_, h) => rows.find((r) => r.of === 'hour' && Number(r.value) === h)?.visits ?? 0)
  };
}

export interface Opened {
  /** Visits that opened it, by slug. */
  bySlug: Record<string, number>;
  /** The day the count began, if that is within the range: before it, nobody knows. `null`: nothing was ever counted. */
  since: Date | null | undefined;
}

/** The projects they opened. */
export async function getOpened(range: RangeKey): Promise<Opened> {
  const sql = getSql();
  const [rows, first] = (await Promise.all([
    sql`
      SELECT split_part(path, '#projet-', 2) AS slug, count(DISTINCT visitor_hash)::int AS visits
      FROM events
      WHERE ${during(range)} AND path LIKE '%#projet-%'
      GROUP BY 1
    `,
    sql`SELECT min(ts) AS at, min(ts) > ${start(range)} AT TIME ZONE ${TZ} AS within FROM events WHERE country IS NOT NULL AND path LIKE '%#projet-%'`
  ])) as [{ slug: string; visits: number }[], { at: Date | null; within: boolean | null }[]];
  const { at, within } = first[0]!;
  return {
    bySlug: Object.fromEntries(rows.map((r) => [r.slug, r.visits])),
    since: at ? (within ? parisClock(new Date(at)) : undefined) : null
  };
}
