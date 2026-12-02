import { NextResponse, type NextRequest } from 'next/server';
import { getOutboxPeopleFullAction } from '@/actions/outbox';

export const dynamic = 'force-dynamic';

/** For the outreach skill: one or more people (ids=a,b,c) with the company's notes and mail angle, and their 5 emails so far. */
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get('ids') || req.nextUrl.searchParams.get('id') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const res = await getOutboxPeopleFullAction(ids.slice(0, 50));
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({ people: res.people });
}
