import { NextResponse } from 'next/server';
import { getOutboxSetsAction } from '@/actions/outbox';

export const dynamic = 'force-dynamic';

/** For the outreach skill (Claude in Chrome, signed in): every Outbox set with its counts. */
export async function GET() {
  const res = await getOutboxSetsAction();
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({ ready: res.ready, sets: res.sets.map(({ id, name, people, written, approved }) => ({ set_id: id, name, people, written, approved })) });
}
