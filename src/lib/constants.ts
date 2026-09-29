export const ICP_TIERS = [
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'editing-gap', label: 'Editing-gap' },
  { value: 'ground-zero', label: 'Ground-zero' },
  { value: 'shoot-coaching', label: 'Shoot-coaching' },
  { value: 'self-sufficient', label: 'Self-sufficient' },
];

export const OUTREACH_CHANNELS = [
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'email', label: 'Email only' },
  { value: 'loom', label: 'Loom walkthrough' },
  { value: 'sample', label: 'Sample edit' },
];

export const LEAD_STATUSES = [
  { value: 'new', label: 'New', color: 'var(--text-secondary)', bg: 'var(--bg-surface-hover)' },
  { value: 'contacted', label: 'Contacted', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.1)' },
  { value: 'replied', label: 'Replied', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)' },
  { value: 'in-talk', label: 'In-Talk', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.1)' },
  { value: 'meeting', label: 'Meeting set', color: 'var(--color-primary)', bg: 'var(--color-primary-subtle)' },
  { value: 'closed', label: 'Closed', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' },
  { value: 'passed', label: 'Passed', color: 'var(--text-muted)', bg: 'var(--bg-surface-hover)' },
];

export const EDITOR_LEAD_STATUSES = [
  { value: 'new', label: 'New', color: 'var(--text-secondary)', bg: 'var(--bg-surface-hover)' },
  { value: 'ongoing', label: 'Ongoing', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
  { value: 'edited', label: 'Edited', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' },
  { value: 'dropped', label: 'Dropped', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' },
];

export const CONFIDENCE_LEVELS = ['High', 'Medium', 'Low'];

export const PIPELINE_TABS = [
  { value: 'all', label: 'Master View' },
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'email', label: 'Email Only' },
  { value: 'loom', label: 'Loom Walkthrough' },
  { value: 'sample', label: 'Sample Edit' },
];
