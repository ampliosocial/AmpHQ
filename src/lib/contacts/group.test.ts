import { describe, expect, it } from 'vitest';
import type { Guest } from '@/types/crm';
import { contactRows, groupContacts } from './group';

const g = (o: Partial<Guest>) => ({ id: Math.random().toString(36).slice(2), name: '', company: '', email: '', role: '', notes: '', raw_data: {}, ...o }) as Guest;

describe('groupContacts', () => {
  it('puts the Prime POCs first (Main, Backup 1) with their found email, then other found people', () => {
    const rows = [
      g({ id: 'c1', name: 'Acme', company: 'Acme', notes: 'PEOPLE: Jane Doe – Founder; Sam Ortiz – CMO', raw_data: { Tier: 'A', Format: 'Podcast' } }),
      g({ name: 'Jane Doe', company: 'Acme', email: 'jane@acme.com', role: 'Founder & CEO', raw_data: { 'Email Status': 'Valid' } }),
      g({ name: 'Lee Park', company: 'Acme', email: 'lee@acme.com', raw_data: { 'Email Status': 'Risky' } }),
      g({ id: 'c2', name: 'Beta', company: 'Beta', notes: '' }),
    ];
    const [acme, beta] = groupContacts(rows);
    expect(acme.people.map((p) => [p.role, p.name, p.email, p.status])).toEqual([
      ['main', 'Jane Doe', 'jane@acme.com', 'verified'],
      ['backup', 'Sam Ortiz', '', 'not_checked'],
      ['saved', 'Lee Park', 'lee@acme.com', 'risky'],
    ]);
    expect(acme.found).toBe(2);
    expect(acme.tier).toBe('A');
    expect(beta.people).toEqual([]);
    expect(contactRows([acme, beta]).length).toBe(4);
  });
});
