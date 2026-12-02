import { NextResponse } from 'next/server';
import { getWarmListsAction } from '@/actions/warm';

export const dynamic = 'force-dynamic';

/**
 * For the Feelz Bot Review skill (Claude in Chrome, signed in): every Warm Leads list, shaped like Feelz Bot's
 * /api/libraries/warm/groups so the same review helper works here.
 */
export async function GET() {
  const res = await getWarmListsAction();
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({
    groups: res.lists.map((l) => ({ set_id: l.id, name: l.name, leads: l.leads, a: l.a, b: l.b, c: l.c, good: l.good, bad: l.bad, skip: l.skip })),
  });
}
