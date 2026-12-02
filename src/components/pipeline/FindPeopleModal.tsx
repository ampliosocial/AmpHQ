'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SFIcon,
  sfPersonBadgePlus,
  sfChevronDown,
  sfChevronUp,
  sfXmark,
  sfArrowClockwise,
  sfCheckmarkCircleFill,
  sfXmarkCircleFill,
  sfTrash,
  sfMagnifyingglass,
} from '@/components/icons';
import { Guest } from '@/types/crm';
import {
  startFindPeopleAction,
  pollOpporaTaskAction,
  collectRunLeadsAction,
  startFindEmailsAction,
  finishFindPeopleAction,
  getOpporaBalanceAction,
  listSavedPeopleFiltersAction,
  savePeopleFilterAction,
  deletePeopleFilterAction,
  findEmailByNameAction,
  addPersonWithEmailAction,
  type SavedPeopleFilter,
} from '@/actions/opporaPeople';
import { designationOf, type FounderTarget } from '@/lib/founders';
import {
  CONTACT_PEOPLE_FILTER,
  companyPeople,
  estimateContactRun,
  leadsWorthEmailing,
  slotsLeft,
  type CompanyPeople,
} from '@/lib/contacts/findPlan';
import { companyDomain, isCompanySearched, OPPORA_STATUS_KEY } from '@/lib/oppora/shared';
import {
  DEFAULT_PEOPLE_FILTER,
  DEPARTMENTS,
  EXPERIENCE_OPTIONS,
  MANAGEMENT_LEVELS,
  MAX_LEAD_LIMIT,
  estimatePeopleRun,
  type PeopleFilter,
} from '@/lib/oppora/people';

/** Fired after a run so the sidebar's Oppora credit count updates (listened to in OpporaCredits). */
const OPPORA_CREDITS_EVENT = 'amphq:oppora-credits';

const POLL_MS = 3000;
const POLL_LIMIT_MS = 20 * 60 * 1000;

type Step = 'prime' | 'prepare' | 'people' | 'emails' | 'save';
const STEP_LABELS: Record<Step, string> = {
  prime: 'Finding Prime POC emails by name',
  prepare: 'Adding companies to an Oppora list',
  people: 'Finding people',
  emails: 'Finding work emails',
  save: 'Adding people with valid emails to the People tab',
};

interface Props {
  companies: Guest[];
  /** True when the user picked these companies by hand; Find again then starts ticked. */
  fromSelection?: boolean;
  onClose: () => void;
  /** Called once when the run finishes, to update the table without a reload. */
  onRunDone: (people: Guest[], updatedCompanies: Guest[]) => void;
  /**
   * Contacts: the people the companies already have, their Prime POCs still without an email, and the most
   * people per company in all. Adds the "Prime POC first" option and the per-company cap.
   */
  contacts?: { people: Guest[]; pocTargets: FounderTarget[]; maxPerCompany: number };
}

const sameCompany = (p: Guest, c: Guest) =>
  (p.company || '').trim().toLowerCase() === (c.company || '').trim().toLowerCase() && (p.set_id || null) === (c.set_id || null);

const fmt = (n: number) => (Number.isFinite(n) ? n.toLocaleString('en-US') : 'Unlimited');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inputClass =
  'h-8 w-full min-w-0 rounded-[var(--radius-md)] border px-2.5 text-xs bg-[var(--bg-app)] text-[var(--text-primary)]';

export default function FindPeopleModal({ companies, fromSelection = false, onClose, onRunDone, contacts }: Props) {
  const [phase, setPhase] = useState<'filter' | 'running' | 'done'>('filter');
  const [isMinimized, setIsMinimized] = useState(false);
  const [filter, setFilter] = useState<PeopleFilter>(contacts ? CONTACT_PEOPLE_FILTER : DEFAULT_PEOPLE_FILTER);
  const maxPer = contacts?.maxPerCompany || 0;
  const leadMax = contacts ? Math.max(1, maxPer - 1) : MAX_LEAD_LIMIT;
  const pocTargets = useMemo(() => contacts?.pocTargets || [], [contacts]);
  const [primeFirst, setPrimeFirst] = useState(pocTargets.length > 0);
  const [risky, setRisky] = useState<{ key: string; companyId: string; name: string; title: string; email: string; kept?: boolean }[]>([]);
  const [balance, setBalance] = useState<number | null | undefined>(undefined);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const [saved, setSaved] = useState<SavedPeopleFilter[]>([]);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const [saveName, setSaveName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [steps, setSteps] = useState<{ step: Step; state: 'active' | 'done'; detail?: string }[]>([]);
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    peopleAdded: number;
    perCompany: { id: string; company: string; status: string; names: string[] }[];
    creditsUsed: number | null;
    creditsRemaining: number | null;
  } | null>(null);
  const cancelledRef = useRef(false);

  // Companies searched before are the user's call: ticked by default only for a hand-picked selection.
  const [findAgain, setFindAgain] = useState(fromSelection);
  const searchedBefore = useMemo(
    () => companies.filter((c) => companyDomain(c.website) && isCompanySearched(c.raw_data)),
    [companies]
  );
  /** Contacts: what each company already has (count and names). */
  const haveOf = (c: Guest, people: Guest[]): CompanyPeople => companyPeople(people.filter((p) => sameCompany(p, c)));
  const contactEstimate = useMemo(
    () =>
      contacts
        ? estimateContactRun(
            companies.map((c) => ({
              website: c.website,
              searched: isCompanySearched(c.raw_data),
              people: contacts.people.filter((p) => sameCompany(p, c)).length,
              pocsToFind: pocTargets.filter((t) => t.companyId === c.id).length,
            })),
            { leadLimit: filter.leadLimit, max: maxPer, primeFirst, findAgain }
          )
        : null,
    [contacts, companies, pocTargets, filter.leadLimit, maxPer, primeFirst, findAgain]
  );
  const estimate = useMemo(
    () =>
      contactEstimate ||
      estimatePeopleRun(
        companies.map((c) => ({ website: c.website, searched: isCompanySearched(c.raw_data) })),
        filter.leadLimit,
        { findAgain }
      ),
    [contactEstimate, companies, filter.leadLimit, findAgain]
  );
  const searchable = (c: Guest, people: Guest[]) =>
    Boolean(companyDomain(c.website)) && (findAgain || !isCompanySearched(c.raw_data)) && (!contacts || slotsLeft(haveOf(c, people).count, maxPer) > 0);
  const pocCredits = contactEstimate?.pocs || 0;
  const maxCredits = estimate.maxPeopleCredits + estimate.maxEmailCredits + pocCredits;
  const canStart =
    (estimate.toSearch > 0 || pocCredits > 0) &&
    filter.managementLevels.length > 0 &&
    filter.departments.length > 0 &&
    balance !== undefined &&
    !balanceError;

  useEffect(() => {
    let alive = true;
    // Reset on every mount: React runs mount → cleanup → mount in development, and a stale
    // "cancelled" flag would make every wait for Oppora return at once.
    cancelledRef.current = false;
    getOpporaBalanceAction().then((res) => {
      if (!alive) return;
      if (res.success) setBalance(res.remaining);
      else setBalanceError(res.error);
    });
    listSavedPeopleFiltersAction().then((res) => {
      if (!alive) return;
      if (res.success) setSaved(res.filters);
      else setSavedNote(res.error);
    });
    return () => {
      alive = false;
      cancelledRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (isMinimized) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, [isMinimized]);

  /* ── Saved filters ── */

  const applySaved = (id: string) => {
    setSelectedSavedId(id);
    const f = saved.find((s) => s.id === id);
    if (f) {
      setFilter({ ...DEFAULT_PEOPLE_FILTER, ...f.filters });
      setSaveName(f.name);
    }
  };

  const saveCurrent = async () => {
    if (!saveName.trim()) return;
    setIsSaving(true);
    const res = await savePeopleFilterAction(saveName, filter);
    setIsSaving(false);
    if (!res.success) {
      setSavedNote(res.error);
      return;
    }
    setSaved((prev) => [res.filter, ...prev.filter((s) => s.id !== res.filter.id)]);
    setSelectedSavedId(res.filter.id);
    setSavedNote(`Saved "${res.filter.name}".`);
  };

  const deleteSelected = async () => {
    if (!selectedSavedId) return;
    const res = await deletePeopleFilterAction(selectedSavedId);
    if (!res.success) {
      setSavedNote(res.error);
      return;
    }
    setSaved((prev) => prev.filter((s) => s.id !== selectedSavedId));
    setSelectedSavedId('');
    setSavedNote('Filter deleted.');
  };

  /* ── Run ── */

  const mark = (step: Step, detail?: string) =>
    setSteps((prev) => [
      ...prev.map((s) => (s.state === 'active' ? { ...s, state: 'done' as const } : s)),
      { step, state: 'active', detail },
    ]);
  const note = (detail: string) => setSteps((prev) => prev.map((s) => (s.state === 'active' ? { ...s, detail } : s)));

  const waitForTask = async (taskId: number) => {
    const startedAt = Date.now();
    while (!cancelledRef.current) {
      const res = await pollOpporaTaskAction(taskId);
      if (!res.success) throw new Error(res.error);
      if (res.failed) throw new Error(res.summary || 'Oppora could not finish this step.');
      if (res.done) return;
      note(`${res.progress}%${res.summary ? ` · ${res.summary}` : ''}`);
      if (Date.now() - startedAt > POLL_LIMIT_MS) throw new Error('Oppora is taking too long. Check the list in Oppora.');
      await sleep(POLL_MS);
    }
  };

  /** Contacts: each Prime POC's email by name. Stops on a credit error or three failures in a row. */
  const findPrimePocs = async (): Promise<{ added: Guest[]; names: Map<string, string[]> }> => {
    const added: Guest[] = [];
    const names = new Map<string, string[]>();
    const people = [...(contacts?.people || [])];
    let fails = 0;
    let found = 0;
    const list = pocTargets.filter((t) => t.domain);
    for (let i = 0; i < list.length && !cancelledRef.current; i++) {
      const t = list[i];
      const company = companies.find((c) => c.id === t.companyId);
      if (!company || slotsLeft(haveOf(company, people).count, maxPer) === 0) continue;
      note(`${i + 1} of ${list.length} · ${t.person.name} (${t.company})`);
      const res = await findEmailByNameAction({ companyId: t.companyId, firstName: t.person.first, lastName: t.person.last, title: designationOf(t.person.title), domain: t.domain }).catch(
        () => ({ success: false as const, error: 'Lost the connection to the server.' })
      );
      if (!res.success) {
        if (/credit/i.test(res.error)) throw new Error(res.error);
        if (++fails >= 3) throw new Error(`Stopped after 3 errors in a row: ${res.error}`);
        continue;
      }
      fails = 0;
      if (res.creditsRemaining !== null) window.dispatchEvent(new CustomEvent(OPPORA_CREDITS_EVENT, { detail: res.creditsRemaining }));
      if (res.outcome === 'added' && res.person) {
        found++;
        added.push(res.person);
        people.push(res.person);
        names.set(t.companyId, [...(names.get(t.companyId) || []), `${t.person.name} (Prime POC)`]);
      } else if (res.outcome === 'risky' && res.email) {
        const email = res.email;
        setRisky((r) => [...r, { key: t.key, companyId: t.companyId, name: t.person.name, title: designationOf(t.person.title), email }]);
      }
    }
    note(`${found} of ${list.length} found`);
    return { added, names };
  };

  const run = async () => {
    setPhase('running');
    setRunError(null);
    let pocAdded: Guest[] = [];
    let pocNames = new Map<string, string[]>();
    try {
      if (contacts && primeFirst && pocTargets.length) {
        mark('prime');
        ({ added: pocAdded, names: pocNames } = await findPrimePocs());
      }
      const peopleNow = [...(contacts?.people || []), ...pocAdded];
      const searchNow = companies.filter((c) => searchable(c, peopleNow));
      if (!searchNow.length) {
        setSteps((prev) => prev.map((s) => ({ ...s, state: 'done' as const })));
        if (pocAdded.length) onRunDone(pocAdded, []);
        const bal = await getOpporaBalanceAction();
        setResult({
          peopleAdded: pocAdded.length,
          perCompany: companies.filter((c) => pocNames.has(c.id)).map((c) => ({ id: c.id, company: c.company, status: '', names: pocNames.get(c.id) || [] })),
          creditsUsed: null,
          creditsRemaining: bal.success ? bal.remaining : null,
        });
        setPhase('done');
        return;
      }
      mark('prepare');
      const started = await startFindPeopleAction(
        searchNow.map((c) => c.id),
        filter,
        { findAgain, ...(contacts ? { maxPerCompany: maxPer } : {}) }
      );
      if (!started.success) throw new Error(started.error);
      const { run: peopleRun } = started;

      mark('people', `Up to ${filter.leadLimit} per company`);
      if (started.taskId && !started.done) await waitForTask(started.taskId);
      const collected = await collectRunLeadsAction(peopleRun);
      if (!collected.success) throw new Error(collected.error);
      let leads = collected.leads;
      note(`${leads.length} found`);
      if (contacts) {
        // Skip email lookups for someone the company already has, or past its free places.
        const have = new Map(searchNow.map((c) => [c.id, haveOf(c, peopleNow)]));
        const worth = leadsWorthEmailing(leads, have, maxPer);
        if (worth.length < leads.length) note(`${leads.length} found · ${leads.length - worth.length} already there or over ${maxPer} per company`);
        leads = worth;
      }

      mark('emails');
      const emails = await startFindEmailsAction(peopleRun, leads);
      if (!emails.success) throw new Error(emails.error);
      if (emails.queued === 0) note(leads.length ? 'Oppora already had their emails' : 'Nobody to look up');
      if (emails.taskId) await waitForTask(emails.taskId);

      mark('save');
      const fin = await finishFindPeopleAction(peopleRun);
      if (!fin.success) throw new Error(fin.error);
      setSteps((prev) => prev.map((s) => ({ ...s, state: 'done' as const })));

      onRunDone([...pocAdded, ...fin.people], fin.updatedCompanies);
      if (fin.creditsRemaining !== null) {
        window.dispatchEvent(new CustomEvent(OPPORA_CREDITS_EVENT, { detail: fin.creditsRemaining }));
      }
      const runIds = new Set(peopleRun.companies.map((c) => c.id));
      setResult({
        peopleAdded: pocAdded.length + fin.people.length,
        perCompany: [
          ...peopleRun.companies.map((c) => ({
            id: c.id,
            company: c.company,
            status: fin.perCompany[c.id]?.status || '',
            names: [...(pocNames.get(c.id) || []), ...(fin.perCompany[c.id]?.names || [])],
          })),
          ...companies.filter((c) => pocNames.has(c.id) && !runIds.has(c.id)).map((c) => ({ id: c.id, company: c.company, status: '', names: pocNames.get(c.id) || [] })),
        ],
        creditsUsed: fin.creditsUsed,
        creditsRemaining: fin.creditsRemaining,
      });
      setPhase('done');
    } catch (err) {
      setRunError((err as Error).message);
      if (pocAdded.length) onRunDone(pocAdded, []);
      setPhase('done');
      getOpporaBalanceAction().then((res) => {
        if (res.success && res.remaining !== null) {
          window.dispatchEvent(new CustomEvent(OPPORA_CREDITS_EVENT, { detail: res.remaining }));
        }
      });
    }
  };

  const isRunning = phase === 'running';
  const title =
    phase === 'filter' ? 'Find People' : isRunning ? 'Finding people' : runError ? 'Search stopped' : 'Search complete';
  const subtitle =
    phase === 'filter'
      ? 'Standard search only. Only people with valid work emails are added.'
      : isRunning
        ? STEP_LABELS[steps[steps.length - 1]?.step || 'prepare']
        : runError
          ? 'Nothing more will be spent. People found so far stay in the Oppora list.'
          : `${fmt(result?.peopleAdded || 0)} people added to the People tab`;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-5 right-5 z-[99999] w-80 rounded-[var(--radius-lg)] border overflow-hidden animate-morph-toast pointer-events-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="p-3 flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate text-[var(--color-table-title)]">{title}</div>
            <p className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">{subtitle}</p>
          </div>
          <IconButton label="Expand" onClick={() => setIsMinimized(false)}>
            <SFIcon icon={sfChevronUp} className="w-3.5 h-3.5" />
          </IconButton>
        </div>
      </div>
    );
  }

  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fp-title"
        className="amp-modal w-full max-w-3xl rounded-[var(--radius-xl)] border shadow-2xl flex flex-col max-h-[94vh] animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3 rounded-t-[var(--radius-xl)]"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
              style={{ backgroundColor: 'rgba(25, 162, 0, 0.12)', color: 'var(--color-primary)' }}
            >
              <SFIcon icon={sfPersonBadgePlus} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="fp-title" className="text-sm font-bold text-[var(--color-table-title)]">
                {title}
              </h3>
              <p className="text-xs text-[var(--text-muted)] truncate">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isRunning && (
              <IconButton label="Minimize" onClick={() => setIsMinimized(true)}>
                <SFIcon icon={sfChevronDown} className="w-4 h-4" />
              </IconButton>
            )}
            {!isRunning && (
              <IconButton label="Close" onClick={onClose}>
                <SFIcon icon={sfXmark} className="w-4 h-4" />
              </IconButton>
            )}
          </div>
        </div>

        {/* Body: the filter view fits on one screen; progress and results may scroll. */}
        <div className={`p-5 flex-1 min-h-0 ${phase === 'filter' ? '' : 'overflow-y-auto space-y-4'}`}>
          {phase === 'filter' && (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_250px] gap-5">
              {/* Filters */}
              <div className="space-y-3.5 min-w-0">
                {contacts && (
                  <label
                    className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border px-3 py-2.5 cursor-pointer"
                    style={{
                      borderColor: primeFirst ? 'var(--color-primary)' : 'var(--border-subtle)',
                      backgroundColor: primeFirst ? 'rgba(37, 99, 235, 0.06)' : 'var(--bg-app)',
                      opacity: pocTargets.length ? 1 : 0.6,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={primeFirst}
                      disabled={!pocTargets.length}
                      onChange={(e) => setPrimeFirst(e.target.checked)}
                      className="custom-checkbox mt-0.5 flex-none"
                    />
                    <span className="min-w-0 text-[11.5px] leading-relaxed">
                      <span className="block font-semibold text-[var(--text-primary)]">
                        Find the Prime POC first{pocTargets.length ? ` (${pocTargets.length} named, no email yet)` : ''}
                      </span>
                      <span className="block text-[var(--text-muted)]">
                        {pocTargets.length
                          ? `Looks up each Prime POC's email by name, then finds up to ${filter.leadLimit} more decision makers per company. At most ${maxPer} people per company in all.`
                          : `No Prime POC is waiting for an email. Finds up to ${filter.leadLimit} decision makers per company, at most ${maxPer} in all.`}
                      </span>
                    </span>
                  </label>
                )}
                <Section title="Saved filters">
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedSavedId}
                      onChange={(e) => applySaved(e.target.value)}
                      className={inputClass}
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label="Load a saved filter"
                    >
                      <option value="">{saved.length ? 'Load a saved filter…' : 'No saved filters yet'}</option>
                      {saved.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                          {f.creator_name ? ` · ${f.creator_name}` : ''}
                        </option>
                      ))}
                    </select>
                    {selectedSavedId && (
                      <IconButton label="Delete this saved filter" onClick={deleteSelected}>
                        <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                      </IconButton>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveCurrent();
                      }}
                      placeholder="Name this filter to save it"
                      maxLength={80}
                      className={inputClass}
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label="Filter name"
                    />
                    <SecondaryButton onClick={saveCurrent} disabled={!saveName.trim() || isSaving}>
                      {isSaving ? 'Saving…' : 'Save'}
                    </SecondaryButton>
                  </div>
                  {savedNote && <p className="text-[11px] text-[var(--text-muted)]">{savedNote}</p>}
                </Section>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Section title="Management levels">
                    <MultiSelect
                      label="Management levels"
                      options={MANAGEMENT_LEVELS}
                      selected={filter.managementLevels}
                      onChange={(managementLevels) => setFilter((f) => ({ ...f, managementLevels }))}
                      placeholder="Select management levels"
                    />
                  </Section>
                  <Section title="Departments">
                    <MultiSelect
                      label="Departments"
                      options={DEPARTMENTS}
                      selected={filter.departments}
                      onChange={(departments) => setFilter((f) => ({ ...f, departments }))}
                      placeholder="Select departments"
                      allLabel="All departments"
                    />
                  </Section>
                </div>

                <Section title="Job titles" hint="Optional. Keeps out titles you don't want. Press Enter to add.">
                  <TagInput
                    values={filter.titles}
                    onChange={(titles) => setFilter((f) => ({ ...f, titles }))}
                    placeholder="e.g. Founder, CEO, President, CMO"
                  />
                </Section>

                <div className="grid grid-cols-2 gap-3">
                  <Section title={contacts ? `Other people per company (max ${leadMax})` : 'People per company'}>
                    <input
                      type="number"
                      min={1}
                      max={leadMax}
                      value={filter.leadLimit}
                      onChange={(e) =>
                        setFilter((f) => ({
                          ...f,
                          leadLimit: Math.min(leadMax, Math.max(1, Number(e.target.value) || 1)),
                        }))
                      }
                      className={`${inputClass} tabular-nums`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label="People per company"
                    />
                  </Section>
                  <Section title="Experience">
                    <select
                      value={filter.experience}
                      onChange={(e) => setFilter((f) => ({ ...f, experience: e.target.value }))}
                      className={inputClass}
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label="Experience"
                    >
                      <option value="">Any experience</option>
                      {EXPERIENCE_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </Section>
                </div>
              </div>

              {/* Cost */}
              <div className="space-y-3">
                <div
                  className="rounded-[var(--radius-lg)] border text-xs overflow-hidden"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
                >
                  <div className="px-3.5 pt-3 pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">Most this can cost</div>
                    <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                      {fmt(maxCredits)} <span className="text-xs font-semibold text-[var(--text-muted)]">credits</span>
                    </div>
                  </div>
                  {contacts && primeFirst && <Row label="Prime POC emails (when found)" value={`≤ ${fmt(pocCredits)}`} />}
                  <Row label="Companies" value={fmt(estimate.toSearch)} />
                  <Row label={`People (≤ ${filter.leadLimit} each)`} value={`≤ ${fmt(estimate.maxPeopleCredits)}`} />
                  <Row label="Emails (when found)" value={`≤ ${fmt(estimate.maxEmailCredits)}`} />
                  <Row label="Credits left" value={balance === undefined ? '…' : balance === null ? '—' : fmt(balance)} />
                  <Row
                    label="After, at least"
                    strong
                    value={typeof balance === 'number' ? fmt(Math.max(0, balance - maxCredits)) : '—'}
                  />
                </div>
                {searchedBefore.length > 0 && (
                  <label
                    className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border px-3 py-2.5 cursor-pointer"
                    style={{
                      borderColor: findAgain ? 'var(--color-primary)' : 'var(--border-subtle)',
                      backgroundColor: findAgain ? 'rgba(25, 162, 0, 0.06)' : 'var(--bg-app)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={findAgain}
                      onChange={(e) => setFindAgain(e.target.checked)}
                      className="custom-checkbox mt-0.5 flex-none"
                    />
                    <span className="min-w-0 text-[11.5px] leading-relaxed">
                      <span className="block font-semibold text-[var(--text-primary)]">
                        Find again for {searchedBefore.length} already searched
                      </span>
                      <span className="block text-[var(--text-muted)] truncate" title={searchedBefore.map((c) => `${c.company}: ${c.raw_data?.[OPPORA_STATUS_KEY] || ''}`).join('\n')}>
                        {searchedBefore
                          .slice(0, 2)
                          .map((c) => `${c.company} (${c.raw_data?.[OPPORA_STATUS_KEY] || 'searched'})`)
                          .join(', ')}
                        {searchedBefore.length > 2 ? ` +${searchedBefore.length - 2} more` : ''}
                      </span>
                      <span className="block text-[var(--text-muted)]">
                        {findAgain ? 'They will be searched again.' : 'They will be skipped.'}
                      </span>
                    </span>
                  </label>
                )}
                {contactEstimate && contactEstimate.full > 0 && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {contactEstimate.full} already {contactEstimate.full === 1 ? 'has' : 'have'} {maxPer} people and {contactEstimate.full === 1 ? 'is' : 'are'} skipped.
                  </p>
                )}
                {estimate.noWebsite > 0 && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {estimate.noWebsite} without a website can&apos;t be searched.
                  </p>
                )}
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  1 credit per person found, 1 per email found. Companies with nobody matching cost nothing.
                </p>
                {balanceError && <Notice tone="danger">{balanceError}</Notice>}
                {typeof balance === 'number' && maxCredits > balance && (
                  <Notice tone="warning">This could use more credits than you have left.</Notice>
                )}
                {filter.managementLevels.length === 0 && <Notice tone="warning">Pick a management level.</Notice>}
                {filter.departments.length === 0 && <Notice tone="warning">Pick a department.</Notice>}
              </div>
            </div>
          )}

          {phase !== 'filter' && (
            <>
              <ol className="space-y-2">
                {steps.map((s) => (
                  <li key={s.step} className="flex items-start gap-2.5 text-xs">
                    {s.state === 'active' && !runError ? (
                      <SFIcon icon={sfArrowClockwise} className="w-3.5 h-3.5 mt-px animate-spin text-green-500 flex-none" />
                    ) : s.state === 'active' && runError ? (
                      <SFIcon icon={sfXmarkCircleFill} className="w-3.5 h-3.5 mt-px text-red-500 flex-none" />
                    ) : (
                      <SFIcon icon={sfCheckmarkCircleFill} className="w-3.5 h-3.5 mt-px text-emerald-500 flex-none" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)]">{STEP_LABELS[s.step]}</div>
                      {s.detail && <div className="text-[11px] text-[var(--text-muted)]">{s.detail}</div>}
                    </div>
                  </li>
                ))}
              </ol>

              {isRunning && (
                <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                  Oppora works through the whole batch at once; larger batches take a few minutes. You can minimize
                  this window and keep working.
                </p>
              )}

              {runError && <Notice tone="danger">{runError}</Notice>}

              {risky.length > 0 && (
                <div className="rounded-[var(--radius-md)] border p-2.5 text-xs space-y-1.5" style={{ borderColor: 'rgba(239,159,39,0.4)', backgroundColor: 'rgba(239,159,39,0.06)' }}>
                  <div className="font-semibold text-[var(--text-primary)]">Risky Prime POC emails, not added (the domain accepts every address)</div>
                  {risky.map((x) => (
                    <div key={x.key} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        {x.name} · <span className="font-mono">{x.email}</span>
                      </span>
                      {x.kept ? (
                        <span className="text-[11px] text-emerald-600 flex-none">Kept</span>
                      ) : (
                        <button
                          type="button"
                          className="text-[11px] font-semibold text-[var(--color-primary)] hover:underline cursor-pointer flex-none"
                          onClick={async () => {
                            const r = await addPersonWithEmailAction({ companyId: x.companyId, name: x.name, title: x.title, email: x.email });
                            if (r.success) {
                              setRisky((list) => list.map((y) => (y.key === x.key ? { ...y, kept: true } : y)));
                              onRunDone([r.person], []);
                            }
                          }}
                        >
                          Keep
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {result && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <Stat label="People added" value={fmt(result.peopleAdded)} tone="primary" />
                    <Stat label="Credits used" value={result.creditsUsed === null ? '—' : fmt(result.creditsUsed)} />
                    <Stat label="Credits left" value={result.creditsRemaining === null ? '—' : fmt(result.creditsRemaining)} />
                  </div>
                  <ul
                    className="max-h-56 overflow-y-auto space-y-0.5 rounded-[var(--radius-md)] border p-1.5 text-xs"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}
                  >
                    {result.perCompany.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-2 py-1.5">
                        <span className="font-semibold truncate">{c.company}</span>
                        <span className="text-[10.5px] text-[var(--text-muted)] truncate max-w-[60%] text-right">
                          {c.names.length ? c.names.join(', ') : c.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2.5 rounded-b-[var(--radius-xl)]"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
        >
          {phase === 'filter' && (
            <>
              <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
              <PrimaryButton onClick={run} disabled={!canStart}>
                {estimate.toSearch === 0 && pocCredits === 0
                  ? 'Nothing to search'
                  : estimate.toSearch === 0
                    ? `Find ${fmt(pocCredits)} Prime POC email${pocCredits === 1 ? '' : 's'}`
                    : `Find people at ${fmt(estimate.toSearch)} ${estimate.toSearch === 1 ? 'company' : 'companies'}`}
              </PrimaryButton>
            </>
          )}
          {phase === 'done' && <PrimaryButton onClick={onClose}>Done</PrimaryButton>}
        </div>
      </div>
    </div>
  );
}

/* ── Small building blocks ─────────────────────────────────────────────────── */

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 min-w-0">
      <h4 className="text-xs font-bold text-[var(--text-secondary)]">{title}</h4>
      {hint && <p className="text-[11px] text-[var(--text-muted)] -mt-1">{hint}</p>}
      {children}
    </div>
  );
}

/** Dropdown with search and checkboxes, like Oppora's own filter. */
function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder,
  allLabel,
}: {
  label: string;
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  allLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const shown = options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()));
  const all = selected.length === options.length;
  const summary =
    selected.length === 0
      ? placeholder
      : all && allLabel
        ? allLabel
        : selected.length <= 2
          ? selected.join(', ')
          : `${selected.slice(0, 2).join(', ')} +${selected.length - 2}`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected.length ? summary : 'none selected'}`}
        onClick={() => {
          setOpen((o) => !o);
          setQuery('');
        }}
        className="h-8 w-full rounded-[var(--radius-md)] border px-2.5 text-xs flex items-center justify-between gap-2 bg-[var(--bg-app)] cursor-pointer"
        style={{ borderColor: open ? 'var(--color-primary)' : 'var(--border-subtle)' }}
      >
        <span className={`truncate ${selected.length ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
          {summary}
        </span>
        <SFIcon icon={sfChevronDown} className="w-3 h-3 flex-none text-[var(--text-muted)]" />
      </button>
      {open && (
        <div
          className="fp-pop absolute left-0 right-0 top-[calc(100%+4px)] z-20 rounded-[var(--radius-md)] border shadow-lg overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1.5 px-2.5 h-8 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <SFIcon icon={sfMagnifyingglass} className="w-3 h-3 text-[var(--text-muted)] flex-none" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="flex-1 min-w-0 bg-transparent text-xs outline-none text-[var(--text-primary)]"
              aria-label={`Search ${label.toLowerCase()}`}
            />
            <button
              type="button"
              onClick={() => onChange(all ? [] : [...options])}
              className="text-[11px] font-semibold text-[var(--color-primary)] hover:underline cursor-pointer flex-none"
            >
              {all ? 'Clear' : 'All'}
            </button>
          </div>
          <ul role="listbox" aria-multiselectable="true" aria-label={label} className="max-h-56 overflow-y-auto py-1">
            {shown.map((o) => {
              const on = selected.includes(o);
              return (
                <li key={o} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => onChange(on ? selected.filter((x) => x !== o) : [...selected, o])}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center flex-none"
                      style={{
                        backgroundColor: on ? 'var(--color-primary)' : 'transparent',
                        borderColor: on ? 'var(--color-primary)' : 'var(--text-muted)',
                        color: 'var(--color-button-text)',
                      }}
                    >
                      {on && (
                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" aria-hidden="true">
                          <path
                            d="M2.5 6.2 5 8.5l4.5-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    {o}
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-2.5 py-2 text-xs text-[var(--text-muted)]">No matches</li>}
          </ul>
        </div>
      )}
      <style>{`.fp-pop { transform-origin: top; animation: fp-pop 150ms cubic-bezier(0.23, 1, 0.32, 1); }
@keyframes fp-pop { from { opacity: 0; transform: scale(0.97) translateY(-2px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .fp-pop { animation: none; } }`}</style>
    </div>
  );
}

function TagInput({
  values,
  onChange,
  placeholder,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .filter((p) => !values.some((v) => v.toLowerCase() === p.toLowerCase()));
    if (parts.length) onChange([...values, ...parts]);
    setDraft('');
  };
  return (
    <div
      className="min-h-8 max-h-[60px] overflow-y-auto w-full rounded-[var(--radius-md)] border px-1.5 py-1 flex flex-wrap items-center gap-1 bg-[var(--bg-app)]"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {values.map((v) => (
        <span
          key={v}
          className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full text-[11px] font-semibold"
          style={{ backgroundColor: 'rgba(25, 162, 0, 0.12)', color: 'var(--color-primary)' }}
        >
          {v}
          <button
            type="button"
            onClick={() => onChange(values.filter((x) => x !== v))}
            className="p-0.5 rounded-full hover:bg-black/10 cursor-pointer"
            aria-label={`Remove ${v}`}
          >
            <SFIcon icon={sfXmark} className="w-2.5 h-2.5" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          } else if (e.key === 'Backspace' && !draft && values.length) {
            onChange(values.slice(0, -1));
          }
        }}
        onBlur={add}
        placeholder={values.length ? '' : placeholder}
        aria-label="Job titles"
        className="flex-1 min-w-[120px] h-6 bg-transparent text-xs outline-none px-1 text-[var(--text-primary)]"
      />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-3.5 py-2 border-b last:border-b-0"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span
        className={`tabular-nums text-right ${strong ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
      >
        {value}
      </span>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'primary' }) {
  return (
    <div
      className="p-2.5 rounded-[var(--radius-md)] border text-center"
      style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="text-[11px] text-[var(--text-muted)] font-semibold">{label}</div>
      <div
        className="text-lg font-bold tabular-nums"
        style={{ color: tone === 'primary' ? 'var(--color-primary)' : 'var(--text-primary)' }}
      >
        {value}
      </div>
    </div>
  );
}

function Notice({ tone, children }: { tone: 'warning' | 'danger'; children: React.ReactNode }) {
  const c = tone === 'danger' ? '239, 68, 68' : '245, 158, 11';
  return (
    <p
      role="alert"
      className="text-[11.5px] leading-relaxed px-3 py-2 rounded-[var(--radius-md)] border"
      style={{ backgroundColor: `rgba(${c}, 0.08)`, borderColor: `rgba(${c}, 0.3)`, color: `rgb(${c})` }}
    >
      {children}
    </p>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer flex-none"
    >
      {children}
    </button>
  );
}

function SecondaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 px-3.5 h-8 text-xs font-semibold rounded-[var(--radius-md)] border text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer flex-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {children}
    </button>
  );
}

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="px-5 h-8 text-xs font-semibold rounded-[var(--radius-md)] shadow-sm transition-[opacity,transform] duration-150 ease-out hover:opacity-90 active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
      style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
    >
      {children}
    </button>
  );
}
