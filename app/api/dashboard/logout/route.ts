import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/analytics/guard';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  // 303: the browser asks for the page. By default it would post to it again, and get an error
  const res = NextResponse.redirect(new URL('/dashboard/login', req.url), 303);
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
