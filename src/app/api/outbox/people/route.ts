import { NextResponse, type NextRequest } from 'next/server';
import { getOutboxSetAction } from '@/actions/outbox';

export const dynamic = 'force-dynamic';

/** For the outreach skill: one set's people (no notes or emails; read those per person from /api/outbox/person). */
export async function GET(req: NextRequest) {
  const res = await getOutboxSetAction(req.nextUrl.searchParams.get('set_id') || '');
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({ set: res.set, people: res.people });
}
