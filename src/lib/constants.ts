export const ICP = [
  { v: 'editing-gap', l: 'Editing-gap' },
  { v: 'ground-zero', l: 'Ground-zero' },
  { v: 'shoot-coaching', l: 'Shoot-coaching' },
  { v: 'self-sufficient', l: 'Self-sufficient' }
] as const;

export const OUTREACH = [
  { v: 'email', l: 'Email only' },
  { v: 'loom', l: 'Loom walkthrough' },
  { v: 'sample', l: 'Sample edit' }
] as const;

export const STATUS = [
  { v: 'new', l: 'New' },
  { v: 'contacted', l: 'Contacted' },
  { v: 'replied', l: 'Replied' },
  { v: 'meeting', l: 'Meeting set' },
  { v: 'closed', l: 'Closed' },
  { v: 'passed', l: 'Passed' }
] as const;

export const CONFIDENCE = ['High', 'Medium', 'Low'] as const;

export const TABS = [
  { v: 'master', l: 'Master' },
  { v: 'email', l: 'Email only' },
  { v: 'loom', l: 'Loom walkthrough' },
  { v: 'sample', l: 'Sample edit' }
] as const;

export function labelFor<T extends { v: string; l: string }>(list: readonly T[], v: string): string {
  for (let i = 0; i < list.length; i++) {
    if (list[i].v === v) return list[i].l;
  }
  return v || '—';
}
