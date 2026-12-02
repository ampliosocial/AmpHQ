import { NextResponse, type NextRequest } from 'next/server';
import { saveWarmLeadsAction, type SaveItem } from '@/actions/warm';

export const dynamic = 'force-dynamic';

/**
 * For the Feelz Bot Review skill: saves a batch of ratings, notes and Prime POCs in one call, as Feelz Bot's
 * /api/research/bulk does. Only same-site requests are accepted (the signed-in AmpHQ tab).
 */
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 });
  let items: SaveItem[] = [];
  try {
    const body = await req.json();
    items = Array.isArray(body?.items) ? body.items : [];
  } catch {
    return NextResponse.json({ error: 'Send JSON: { items: [...] }' }, { status: 400 });
  }
  const res = await saveWarmLeadsAction(items);
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({ saved: res.saved, results: res.results, incomplete: res.results.filter((r) => r.missing?.length).map((r) => r.id) });
}
