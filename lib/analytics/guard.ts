import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sessionKey, verifySession } from './session';

export const SESSION_COOKIE = 'dash_session';

/** Whether whoever asks has given the password, less than a week ago. */
export async function hasSession(): Promise<boolean> {
  const secret = process.env.SESSION_SECRET;
  const password = process.env.DASHBOARD_PASSWORD;
  const store = await cookies();
  // Fail closed: a missing secret or password locks the dashboard, never opens it.
  return !!secret && !!password && verifySession(sessionKey(secret, password), store.get(SESSION_COOKIE)?.value, Date.now());
}

/** Redirects to the login page unless a valid session cookie is present. */
export async function requireSession(): Promise<void> {
  if (!(await hasSession())) redirect('/dashboard/login');
}
