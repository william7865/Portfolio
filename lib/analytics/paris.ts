/** William lives in Paris: the days and the hours of the statistics are those of Paris, not UTC. */
export const TZ = 'Europe/Paris';

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
});

/**
 * What a clock in Paris shows at that instant, as a Date whose UTC fields are read (`getUTCHours`…). Postgres does the
 * same with `ts AT TIME ZONE 'Europe/Paris'`: both sides count in the same days.
 */
export function parisClock(instant: Date): Date {
  const p = Object.fromEntries(PARTS.formatToParts(instant).map(({ type, value }) => [type, value]));
  return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
}
