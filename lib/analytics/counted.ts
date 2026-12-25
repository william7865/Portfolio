import { SITE_URL } from '../site';

const LIVE = new URL(SITE_URL).host;

/** They say who they are: search engines, link previews, checks of the site, browsers without a window. (Cubot makes phones.) */
const ROBOT = /(?<!cu)bot\b|crawl|spider|slurp|preview|headless|lighthouse|screenshot|facebookexternalhit|python|curl|wget|axios|node-fetch/i;

/** Left on a browser that has once opened the dashboard: it is William's. */
export const OWN_COOKIE = 'dash_own';

/** Whether a visit is one of somebody else, on the real site: not a trial on a computer or a preview, not a robot, not William. */
export function counted({ host, userAgent, own }: { host: string | null; userAgent: string; own: boolean }): boolean {
  return !own && (host === LIVE || host === `www.${LIVE}`) && !ROBOT.test(userAgent);
}
