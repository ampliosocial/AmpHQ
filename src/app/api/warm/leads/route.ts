import { NextResponse, type NextRequest } from 'next/server';
import { getWarmListAction } from '@/actions/warm';

export const dynamic = 'force-dynamic';

/** For the YT Sorting Review (Claude in Chrome): one list's leads, shaped like Feelz Bot's /api/libraries/warm/leads. */
export async function GET(req: NextRequest) {
  const listId = req.nextUrl.searchParams.get('set_id') || req.nextUrl.searchParams.get('list_id') || '';
  const res = await getWarmListAction(listId);
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({
    list: res.list,
    leads: res.leads.map((l) => ({
      id: l.id,
      position: l.position,
      yt_tier: l.tier,
      name: l.company || l.name,
      channel_name: l.name,
      website_url: l.website,
      youtube_url: l.youtube,
      linkedin_url: l.linkedin,
      rating: l.rating || null,
      notes: l.notes,
      prime_poc: l.prime_poc,
    })),
  });
}
