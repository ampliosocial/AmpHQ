'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SFIcon, sfArrowDownToLine, sfChevronLeft, sfMagnifyingglass, sfPaperplane, sfPerson2, sfTrash } from '@/components/icons';
import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import FindFoundersEmailsModal from '@/components/pipeline/FindFoundersEmailsModal';
import FindPeopleModal from '@/components/pipeline/FindPeopleModal';
import SendToOutboxModal from '@/components/outbox/SendToOutboxModal';
import { CONTACT_MAX_PER_COMPANY } from '@/lib/contacts/findPlan';
import { buildFounderTargets, isSearchable, type FounderTarget } from '@/lib/founders';
import { CONTACT_HEADINGS, contactRows, groupContacts, type ContactCompany } from '@/lib/contacts/group';
import { initial } from '@/lib/radar/format';
import { domainOf } from '@/lib/warm/shared';
import { deleteContactSetAction, getContactsAction, removeContactCompaniesAction, type ContactSet } from '@/actions/contacts';
import { downloadXlsx } from '@/lib/export/xlsx';
import type { Guest } from '@/types/crm';

const BLUE = '#2563eb';
const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  verified: { label: 'Verified', bg: 'rgba(22,163,74,0.12)', fg: '#15803d' },
  risky: { label: 'Risky', bg: 'rgba(239,159,39,0.17)', fg: '#854f0b' },
  not_checked: { label: 'Not checked', bg: 'var(--bg-subtle)', fg: 'var(--text-secondary)' },
};
const VIEWS = [
  { k: 'all', label: 'All', test: () => true },
  { k: 'ready', label: 'Ready', test: (c: ContactCompany) => c.found > 0 },
  { k: 'email', label: 'Needs email', test: (c: ContactCompany) => c.people.length > 0 && c.found === 0 },
  { k: 'people', label: 'Needs people', test: (c: ContactCompany) => c.people.length === 0 },
] as const;

interface Props {
  sets: ContactSet[];
  guests: Guest[];
  openSet: string | null;
}

/** Contacts, laid out like Feelz Bot's: each company with its Main and backup people, their emails and status. */
export default function ContactsView({ sets: initialSets, guests: initialGuests, openSet }: Props) {
  const router = useRouter();
  const [sets, setSets] = useState(initialSets);
  const [guests, setGuests] = useState(initialGuests);
  const [busy, setBusy] = useState('');
  const [view, setView] = useState<(typeof VIEWS)[number]['k']>('all');
  const [q, setQ] = useState('');
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [finding, setFinding] = useState<FounderTarget[] | null>(null);
  const [findPeople, setFindPeople] = useState<{ list: ContactCompany[]; picked: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const [outbox, setOutbox] = useState<{ list: ContactCompany[]; picked: boolean } | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 4000);
    return () => clearTimeout(t);
  }, [msg]);

  const companies = useMemo(() => groupContacts(guests), [guests]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const test = VIEWS.find((v) => v.k === view)!.test;
    return companies.filter(
      (c) => test(c) && (!s || c.company.toLowerCase().includes(s) || c.people.some((p) => `${p.name} ${p.email}`.toLowerCase().includes(s)))
    );
  }, [companies, view, q]);

  const set = sets.find((s) => s.id === openSet);
  const tickedCompanies = companies.filter((c) => ticked.has(c.guest.id));
  const findTargets = (list: ContactCompany[]) => buildFounderTargets(list.map((c) => c.guest), guests).filter(isSearchable);
  /** Find people works on the ticked companies, or on every company shown when none are ticked. */
  const findScope = tickedCompanies.length ? tickedCompanies : shown;

  const exportCompanies = (list: ContactCompany[], name: string) =>
    downloadXlsx(`contacts-${name}`, 'Contacts', CONTACT_HEADINGS, contactRows(list), [30, 30, 36, 6, 10, 24, 28, 32, 12, 36]);
  const exportXlsx = () => exportCompanies(shown, set?.name || 'contacts');

  /** Export one set (or every set, id 'all') from the sets list. */
  const exportSet = async (id: string, name: string) => {
    setBusy(`export-${id}`);
    try {
      const r = await getContactsAction(id);
      if (!r.success) return setMsg(r.error);
      await exportCompanies(groupContacts(r.guests), name);
    } catch {
      setMsg('The export did not work. Try again.');
    } finally {
      setBusy('');
    }
  };

  const deleteSet = async (s: ContactSet) => {
    if (!window.confirm(`Delete the contact set "${s.name}"?\n\nIts ${s.companies} companies and the people and emails found for them are deleted. The Warm leads stay rated Good, so you can move them to Contacts again. This cannot be undone.`)) return;
    setBusy(`delete-${s.id}`);
    const r = await deleteContactSetAction(s.id);
    setBusy('');
    if (!r.success) return setMsg(r.error);
    setSets((prev) => prev.filter((x) => x.id !== s.id));
    setMsg(`"${s.name}" is deleted.`);
    router.refresh();
  };

  const removeTicked = async () => {
    if (!openSet || !tickedCompanies.length) return;
    const n = tickedCompanies.length;
    if (!window.confirm(`Remove ${n} ${n === 1 ? 'company' : 'companies'} from this set, with the people and emails found for them?\n\nTheir Warm leads stay rated Good, so you can move them again. This cannot be undone.`)) return;
    setBusy('remove');
    const r = await removeContactCompaniesAction(openSet, tickedCompanies.map((c) => c.guest.id));
    setBusy('');
    if (!r.success) return setMsg(r.error);
    const gone = new Set(tickedCompanies.map((c) => c.company.trim().toLowerCase()));
    const goneIds = new Set(tickedCompanies.map((c) => c.guest.id));
    setGuests((prev) => prev.filter((g) => !goneIds.has(g.id) && !gone.has((g.company || '').trim().toLowerCase())));
    setTicked(new Set());
    setMsg(`${r.removed} ${r.removed === 1 ? 'company' : 'companies'} removed.`);
  };

  const head = (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="w-9 h-9 rounded-[10px] grid place-items-center" style={{ backgroundColor: 'rgba(37,99,235,0.12)', color: BLUE }}>
        <SFIcon icon={sfPerson2} className="w-[18px] h-[18px]" />
      </span>
      <h1 className="text-[17px] font-bold text-[var(--text-primary)]">Contacts</h1>
      <div className="grow" />
      {!openSet && sets.length > 0 && (
        <button
          type="button"
          disabled={busy === 'export-all'}
          onClick={() => exportSet('all', 'all')}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" /> {busy === 'export-all' ? 'Exporting…' : 'Export all'}
        </button>
      )}
      {openSet && (
        <>
          {ticked.size > 0 && (
            <button
              type="button"
              disabled={busy === 'remove'}
              onClick={removeTicked}
              title="Remove the ticked companies from this set"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer hover:bg-[rgba(220,38,38,0.06)] disabled:opacity-50"
              style={{ borderColor: 'rgba(220,38,38,0.35)', color: '#b91c1c' }}
            >
              <SFIcon icon={sfTrash} className="w-3.5 h-3.5" /> {busy === 'remove' ? 'Removing…' : `Remove ${ticked.size}`}
            </button>
          )}
          <button
            type="button"
            disabled={!findScope.length}
            onClick={() => setFindPeople({ list: findScope, picked: tickedCompanies.length > 0 })}
            title={`Find the Prime POC's email and other decision makers at ${ticked.size ? 'the ticked companies' : 'every company shown'} (Oppora)`}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] text-[13px] font-semibold text-white cursor-pointer hover:brightness-95 disabled:opacity-50 disabled:cursor-default"
            style={{ backgroundColor: BLUE }}
          >
            Find people
            <span className="min-w-5 px-1.5 rounded-full text-[11px] leading-[18px] text-center" style={{ backgroundColor: 'rgba(255,255,255,0.25)' }}>
              {findScope.length}
            </span>
          </button>
          <button
            type="button"
            disabled={!findScope.some((c) => c.found > 0)}
            onClick={() => setOutbox({ list: findScope, picked: tickedCompanies.length > 0 })}
            title={`Send everyone with an email at ${ticked.size ? 'the ticked companies' : 'every company shown'} to Outbox, to write their 5 emails`}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] font-semibold cursor-pointer hover:bg-[rgba(37,99,235,0.06)] disabled:opacity-50 disabled:cursor-default"
            style={{ borderColor: 'rgba(37,99,235,0.4)', color: BLUE }}
          >
            <SFIcon icon={sfPaperplane} className="w-3.5 h-3.5" /> Send to Outbox
          </button>
          <button
            type="button"
            disabled={!shown.length}
            onClick={exportXlsx}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" /> Export{q || view !== 'all' ? ` ${shown.length}` : ''}
          </button>
        </>
      )}
    </div>
  );

  if (!openSet) {
    return (
      <div className="w-full min-w-0 space-y-4">
        {head}
        <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          {!sets.length ? (
            <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
              No contacts yet. On Warm or a Warm Leads list, rate leads Good and press Move to Contacts.
            </div>
          ) : (
            <table className="w-full border-collapse text-[13px]">
              <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <tr className="text-left text-[11.5px] text-[var(--text-muted)]">
                  <th className="px-3 py-2 font-medium">Set</th>
                  <th className="px-3 py-2 font-medium">Companies</th>
                  <th className="px-3 py-2 font-medium">Ready</th>
                  <th className="px-3 py-2 font-medium">Made</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {sets.map((s) => (
                  <tr key={s.id} className="border-t hover:bg-[var(--bg-surface-hover)]" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-3 py-3">
                      <Link href={`/radar/contacts?set=${s.id}`} prefetch={false} className="font-semibold text-[var(--text-primary)] hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 tabular-nums">{s.companies}</td>
                    <td className="px-3 py-3 tabular-nums" style={{ color: '#15803d' }}>
                      {s.ready}
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-[var(--text-secondary)]">
                      {s.created_at ? new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="inline-flex items-center gap-1 align-middle">
                        <Link href={`/radar/contacts?set=${s.id}`} prefetch={false} className="inline-flex items-center h-7 px-3 rounded-[8px] text-[12px] font-semibold text-white mr-0.5" style={{ backgroundColor: BLUE }}>
                          Open
                        </Link>
                        <button
                          type="button"
                          disabled={busy === `export-${s.id}`}
                          onClick={() => exportSet(s.id, s.name)}
                          aria-label={`Export ${s.name}`}
                          title="Export this set to Excel"
                          className="grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40"
                        >
                          <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                        </button>
                        {s.can_manage && (
                          <button
                            type="button"
                            disabled={busy === `delete-${s.id}`}
                            onClick={() => deleteSet(s)}
                            aria-label={`Delete ${s.name}`}
                            title="Delete this contact set"
                            className="grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[#dc2626] hover:bg-[rgba(220,38,38,0.08)] cursor-pointer disabled:opacity-40"
                          >
                            <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-3">
      {head}
      <div className="flex items-center gap-2 text-[13px]">
        <Link href="/radar/contacts" prefetch={false} className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:underline">
          <SFIcon icon={sfChevronLeft} className="w-3 h-3" /> All sets
        </Link>
        <span className="text-[var(--text-muted)]">/</span>
        <b className="font-semibold text-[var(--text-primary)]">{set?.name || 'All contacts'}</b>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {VIEWS.map((v) => {
          const on = view === v.k;
          return (
            <button
              key={v.k}
              type="button"
              onClick={() => setView(v.k)}
              className="h-9 px-3 rounded-[10px] border text-[13px] cursor-pointer"
              style={on ? { borderColor: BLUE, color: BLUE, backgroundColor: 'rgba(37,99,235,0.06)' } : { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {v.label} <b className="ml-1 font-semibold tabular-nums">{companies.filter(v.test).length}</b>
            </button>
          );
        })}
        <label className="relative ml-2">
          <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company or person"
            aria-label="Search"
            className="h-9 w-64 pl-8 pr-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </label>
      </div>

      <div className="rounded-[var(--radius-xl,16px)] border overflow-x-auto" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <table className="w-full min-w-[1100px] table-fixed border-collapse text-[13px]">
          <colgroup>
            <col style={{ width: 40 }} />
            <col style={{ width: '32%' }} />
            <col style={{ width: 86 }} />
            <col />
            <col style={{ width: '22%' }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 70 }} />
          </colgroup>
          <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <tr className="text-left text-[11.5px] text-[var(--text-muted)]">
              <th className="px-2 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Tick all shown"
                  checked={shown.length > 0 && shown.every((c) => ticked.has(c.guest.id))}
                  onChange={(e) => setTicked(e.target.checked ? new Set(shown.map((c) => c.guest.id)) : new Set())}
                  className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#2563eb]"
                />
              </th>
              <th className="px-2 py-2.5 font-medium">Company</th>
              <th className="px-2 py-2.5 font-medium">Role</th>
              <th className="px-2 py-2.5 font-medium">Person</th>
              <th className="px-2 py-2.5 font-medium">Email</th>
              <th className="px-2 py-2.5 font-medium">Status</th>
              <th className="px-2 py-2.5 font-medium">LinkedIn</th>
            </tr>
          </thead>
          <tbody>
            {!shown.length && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[var(--text-muted)]">
                  Nothing here.
                </td>
              </tr>
            )}
            {shown.map((c) => {
              const span = Math.max(1, c.people.length);
              const chip = c.found
                ? { t: `${c.found} ${c.found === 1 ? 'person' : 'people'} found`, bg: 'rgba(239,159,39,0.17)', fg: '#854f0b' }
                : { t: c.people.length ? 'Needs email' : 'Needs people', bg: 'rgba(220,38,38,0.08)', fg: '#b91c1c' };
              const companyCell = (
                <td rowSpan={span} className="px-2 py-3 align-top border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex gap-2.5">
                    <span className="w-9 h-9 rounded-[8px] flex-none grid place-items-center text-[13px] font-semibold" style={{ backgroundColor: 'rgba(37,99,235,0.1)', color: '#1d4ed8' }} aria-hidden>
                      {initial(c.company)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <b className="font-semibold text-[var(--text-primary)] truncate">{c.company}</b>
                        {c.guest.youtube && (
                          <a href={c.guest.youtube} target="_blank" rel="noopener noreferrer" style={{ color: '#ff0033' }} title="YouTube channel">
                            <YouTubeIcon className="w-[15px] h-[15px]" />
                          </a>
                        )}
                        {c.guest.linkedin && (
                          <a href={c.guest.linkedin} target="_blank" rel="noopener noreferrer" style={{ color: '#0a66c2' }} title="Company LinkedIn">
                            <LinkedInIcon className="w-[14px] h-[14px]" />
                          </a>
                        )}
                        {c.guest.website && (
                          <a href={c.guest.website} target="_blank" rel="noopener noreferrer" style={{ color: '#1d5fa5' }} title={c.guest.website}>
                            <WebsiteIcon className="w-[14px] h-[14px]" />
                          </a>
                        )}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        Warm{c.tier ? ` · Tier ${c.tier}` : ''}
                        {c.format ? ` · ${c.format}` : ''}
                        {c.guest.website ? ` · ${domainOf(c.guest.website)}` : ''}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span className="px-2 py-[2px] rounded-full text-[11.5px] font-medium" style={{ backgroundColor: chip.bg, color: chip.fg }}>
                          {chip.t}
                        </span>
                        {c.people.some((p) => p.poc && !p.email) && (
                          <button
                            type="button"
                            onClick={() => {
                              const t = findTargets([c]);
                              if (t.length) setFinding(t);
                              else setMsg('Everyone named for this company is already searched.');
                            }}
                            className="text-[12px] cursor-pointer hover:underline"
                            style={{ color: BLUE }}
                          >
                            Find email
                          </button>
                        )}
                        {c.people.length < CONTACT_MAX_PER_COMPANY && (
                          <button
                            type="button"
                            onClick={() => setFindPeople({ list: [c], picked: true })}
                            className="text-[12px] cursor-pointer hover:underline text-[var(--text-secondary)]"
                            title="Find the Prime POC and other decision makers at this company (Oppora)"
                          >
                            Find more people
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
              );
              const tick = (
                <td rowSpan={span} className="px-2 py-3 align-top border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <input
                    type="checkbox"
                    aria-label={`Tick ${c.company}`}
                    checked={ticked.has(c.guest.id)}
                    onChange={() =>
                      setTicked((s) => {
                        const x = new Set(s);
                        if (x.has(c.guest.id)) x.delete(c.guest.id);
                        else x.add(c.guest.id);
                        return x;
                      })
                    }
                    className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#2563eb]"
                  />
                </td>
              );
              if (!c.people.length) {
                return (
                  <tr key={c.guest.id}>
                    {tick}
                    {companyCell}
                    <td colSpan={5} className="px-2 py-3 border-t text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)' }}>
                      Nobody named yet. Add a Prime POC on the Warm list, or use Find more people.
                    </td>
                  </tr>
                );
              }
              return c.people.map((p, i) => {
                const st = STATUS[p.status];
                const cell = 'px-2 py-3 border-t align-middle';
                return (
                  <tr key={`${c.guest.id}-${p.key}`}>
                    {i === 0 && tick}
                    {i === 0 && companyCell}
                    <td className={cell} style={{ borderColor: 'var(--border-subtle)' }}>
                      <span className="text-[12px] font-medium" style={{ color: p.role === 'saved' ? 'var(--text-secondary)' : BLUE }}>
                        {p.role === 'main' ? 'Main' : p.role === 'backup' ? `Backup ${p.rank}` : 'Saved'}
                      </span>
                    </td>
                    <td className={cell} style={{ borderColor: 'var(--border-subtle)' }}>
                      <b className="block font-semibold text-[var(--text-primary)] truncate">{p.name}</b>
                      <span className="block text-[12px] text-[var(--text-secondary)] truncate">{p.title}</span>
                    </td>
                    <td className={cell} style={{ borderColor: 'var(--border-subtle)' }}>
                      {p.email ? (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(p.email);
                            setMsg(`${p.email} is copied.`);
                          }}
                          title="Click to copy"
                          className="max-w-full truncate px-2 py-1 rounded-[6px] border text-[12px] font-mono cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                        >
                          {p.email}
                        </button>
                      ) : (
                        <span className="text-[12px] italic text-[var(--text-muted)]">no address</span>
                      )}
                    </td>
                    <td className={cell} style={{ borderColor: 'var(--border-subtle)' }}>
                      <span className="px-2 py-[2px] rounded-full text-[11.5px] font-medium whitespace-nowrap" style={{ backgroundColor: st.bg, color: st.fg }}>
                        {st.label}
                      </span>
                    </td>
                    <td className={cell} style={{ borderColor: 'var(--border-subtle)' }}>
                      {p.linkedin ? (
                        <a href={p.linkedin} target="_blank" rel="noopener noreferrer" style={{ color: '#0a66c2' }} title={`${p.name} on LinkedIn`}>
                          <LinkedInIcon className="w-4 h-4" />
                        </a>
                      ) : (
                        <span className="opacity-30 text-[var(--text-muted)]">
                          <LinkedInIcon className="w-4 h-4" />
                        </span>
                      )}
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>

      {findPeople && (
        <FindPeopleModal
          companies={findPeople.list.map((c) => c.guest)}
          fromSelection={findPeople.picked}
          contacts={{
            people: guests.filter((g) => (g.name || '').trim().toLowerCase() !== (g.company || '').trim().toLowerCase()),
            pocTargets: findTargets(findPeople.list),
            maxPerCompany: CONTACT_MAX_PER_COMPANY,
          }}
          onClose={() => {
            setFindPeople(null);
            setTicked(new Set());
          }}
          onRunDone={(people, updated) => {
            const byId = new Map(updated.map((u) => [u.id, u]));
            setGuests((prev) => {
              const have = new Set(prev.map((g) => g.id));
              return [...people.filter((p) => !have.has(p.id)), ...prev.map((g) => byId.get(g.id) || g)];
            });
          }}
        />
      )}
      {outbox && openSet && (
        <SendToOutboxModal
          contactSetId={openSet}
          defaultName={set?.name || 'Outbox'}
          companies={outbox.list}
          picked={outbox.picked}
          allShown={!outbox.picked && outbox.list.length === companies.length}
          onClose={() => {
            setOutbox(null);
            setTicked(new Set());
          }}
        />
      )}
      {finding && (
        <FindFoundersEmailsModal
          targets={finding}
          scope="selected"
          leftOut={{ noName: 0, added: 0 }}
          onClose={() => {
            setFinding(null);
            setTicked(new Set());
          }}
          onAdded={(person) => setGuests((prev) => [person, ...prev])}
        />
      )}
      {msg && (
        <div role="status" className="fixed bottom-5 right-5 z-[99990] max-w-sm rounded-[12px] border shadow-lg px-4 py-3 text-[12.5px] text-[var(--text-secondary)]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          {msg}
        </div>
      )}
    </div>
  );
}
