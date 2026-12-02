import { NextResponse, type NextRequest } from 'next/server';
import { saveOutboxEmailsAction, type OutboxSaveItem } from '@/actions/outbox';

export const dynamic = 'force-dynamic';

/**
 * For the outreach skill: saves 5 subjects and 5 emails for many people in one call.
 * Body: { items: [{ id, subjects: [5], bodies: [5] }], redo?: boolean }. Approved people are skipped unless redo.
 * Only same-site requests are accepted (the signed-in AmpHQ tab).
 */
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 });
  let items: OutboxSaveItem[] = [];
  let redo = false;
  try {
    const body = await req.json();
    items = Array.isArray(body?.items) ? body.items : [];
    redo = body?.redo === true;
  } catch {
    return NextResponse.json({ error: 'Send JSON: { items: [...] }' }, { status: 400 });
  }
  const res = await saveOutboxEmailsAction(items, { redo });
  if (!res.success) return NextResponse.json({ error: res.error }, { status: res.error === 'Unauthorized' ? 401 : 400 });
  return NextResponse.json({ saved: res.saved, results: res.results, incomplete: res.results.filter((r) => r.missing?.length).map((r) => r.id) });
}
