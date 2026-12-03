'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfArrowDownToLine, sfCheckmark, sfChevronLeft, sfDocument, sfMagnifyingglass, sfTrash, sfXmark } from '@/components/icons';
import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import YtSortingReviewButton from '@/components/warm/YtSortingReviewButton';
import { getOutboxPeopleFullAction, getOutboxSetFullAction, removeOutboxPeopleAction, saveOutboxEmailsAction, setOutboxApprovedAction } from '@/actions/outbox';
import { downloadXlsx, preloadXlsx } from '@/lib/export/xlsx';
import {
  OUTBOX_EXPORT_HEADINGS,
  OUTBOX_EXPORT_WIDTHS,
  STEP_INFO,
  STEPS,
  missingParts,
  outboxExportRows,
  parseOutboxPaste,
  statusLabel,
  type OutboxPerson,
  type OutboxPersonFull,
  type OutboxStatus,
} from '@/lib/outbox/shared';

const BLUE = '#2563eb';
const GREEN = '#15803d';
const CHIP: Record<OutboxStatus, { bg: string; fg: string }> = {
  new: { bg: 'rgba(239,159,39,0.15)', fg: '#854f0b' },
  written: { bg: 'rgba(37,99,235,0.1)', fg: '#1d4ed8' },
  approved: { bg: 'rgba(22,163,74,0.12)', fg: GREEN },
};
const VIEWS = [
  { k: 'all', label: 'All' },
  { k: 'new', label: 'Not written' },
  { k: 'written', label: 'Written' },
  { k: 'approved', label: 'Approved' },
] as const;

interface Props {
  set: { id: string; name: string; created_at: string };
  people: OutboxPerson[];
}

/** One Outbox set: people grouped by company on the left, the opened person's 5-email sequence on the right. */
export default function OutboxView({ set, people: initial }: Props) {
  const [people, setPeople] = useState(initial);
  const [view, setView] = useState<(typeof VIEWS)[number]['k']>('all');
  const [q, setQ] = useState('');
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const lastTick = useRef<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(initial[0]?.id || null);
  const [full, setFull] = useState<Record<string, OutboxPersonFull>>({});
  const [loadErr, setLoadErr] = useState<Record<string, string>>({});
  /** True while the open person has unsaved edits (asked before switching away). */
  const dirtyRef = useRef(false);
  useEffect(preloadXlsx, []);
  const [paste, setPaste] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 4500);
    return () => clearTimeout(t);
  }, [msg]);

  const count = (k: string) => (k === 'all' ? people.length : people.filter((p) => p.status === k).length);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter(
      (p) => (view === 'all' || p.status === view) && (!s || `${p.company} ${p.person} ${p.email} ${p.designation}`.toLowerCase().includes(s))
    );
  }, [people, view, q]);
  const groups = useMemo(() => {
    const m = new Map<string, OutboxPerson[]>();
    for (const p of rows) {
      const k = p.company || p.email;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(p);
    }
    return [...m.entries()];
  }, [rows]);
  const flat = groups.flatMap(([, list]) => list);
  const scope = ticked.size ? people.filter((p) => ticked.has(p.id)) : rows;

  const open = openId ? people.find((p) => p.id === openId) || null : null;
  const openKey = open ? open.company || open.email : '';
  const companyPeople = useMemo(() => people.filter((p) => (p.company || p.email) === openKey), [people, openKey]);

  // Load the open company's people (notes and emails) in one go, so switching between them is instant
  useEffect(() => {
    const need = companyPeople.filter((p) => !full[p.id] && !loadErr[p.id]).map((p) => p.id);
    if (!need.length) return;
    let alive = true;
    const failAll = (m: string) => setLoadErr((e) => ({ ...e, ...Object.fromEntries(need.map((id) => [id, m])) }));
    getOutboxPeopleFullAction(need)
      .then((r) => {
        if (!alive) return;
        if (!r.success) return failAll(r.error);
        setFull((f) => ({ ...f, ...Object.fromEntries(r.people.map((x) => [x.id, x])) }));
        const got = new Set(r.people.map((x) => x.id));
        const lost = need.filter((id) => !got.has(id));
        if (lost.length) setLoadErr((e) => ({ ...e, ...Object.fromEntries(lost.map((id) => [id, 'This person was not found. Reload the page.'])) }));
      })
      .catch(() => alive && failAll('Could not load. Reload the page.'));
    return () => {
      alive = false;
    };
  }, [companyPeople, full, loadErr]);

  /** Open a person, asking first if the open one has unsaved edits. */
  const go = (id: string | null) => {
    if (!id || id === openId) return;
    if (dirtyRef.current && !window.confirm('Your edits to this person are not saved. Leave them?')) return;
    dirtyRef.current = false;
    setOpenId(id);
  };
  const step = (dir: 1 | -1) => {
    const i = flat.findIndex((x) => x.id === openId);
    const next = flat[i < 0 ? 0 : i + dir];
    if (next) go(next.id);
  };

  // Arrow up/down (or J/K) move between people when you are not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const patch = (ids: string[], status: OutboxStatus) => {
    const set = new Set(ids);
    setPeople((prev) => prev.map((p) => (set.has(p.id) ? { ...p, status } : p)));
    setFull((f) => Object.fromEntries(Object.entries(f).map(([id, p]) => [id, set.has(id) ? { ...p, status } : p])));
  };

  const tick = (p: OutboxPerson, shift: boolean) => {
    const on = !ticked.has(p.id);
    const from = lastTick.current ? flat.findIndex((x) => x.id === lastTick.current) : -1;
    const to = flat.findIndex((x) => x.id === p.id);
    const ids = shift && from >= 0 && to >= 0 ? flat.slice(Math.min(from, to), Math.max(from, to) + 1).map((x) => x.id) : [p.id];
    setTicked((s) => {
      const x = new Set(s);
      ids.forEach((id) => (on ? x.add(id) : x.delete(id)));
      return x;
    });
    lastTick.current = p.id;
  };

  const approve = async (ids: string[], yes: boolean) => {
    setBusy('approve');
    const r = await setOutboxApprovedAction(ids, yes);
    setBusy('');
    if (!r.success) {
      setMsg(r.error);
      return false;
    }
    patch(r.updated, yes ? 'approved' : 'written');
    if (ids.length > 1 || r.notReady) {
      if (yes) setMsg(`${r.updated.length} approved.${r.notReady ? ` ${r.notReady} skipped: their 5 emails aren't all written yet.` : ''}`);
      else setMsg(`${r.updated.length} no longer approved.`);
    }
    return r.updated.length > 0;
  };

  const removeTicked = async () => {
    const ids = [...ticked];
    if (!window.confirm(`Remove ${ids.length} ${ids.length === 1 ? 'person' : 'people'} from this Outbox set, with any emails written for them? You can send them from Contacts again.`)) return;
    setBusy('remove');
    const r = await removeOutboxPeopleAction(ids);
    setBusy('');
    if (!r.success) return setMsg(r.error);
    const gone = new Set(ids);
    setPeople((prev) => prev.filter((p) => !gone.has(p.id)));
    setTicked(new Set());
    if (openId && gone.has(openId)) {
      dirtyRef.current = false;
      setOpenId(null);
    }
  };

  const exportXlsx = async () => {
    if (!scope.length) return;
    setBusy('export');
    try {
      // The whole set: read it by set (fewer, shorter requests); otherwise just the people shown or ticked
      const whole = !ticked.size && scope.length === people.length;
      const r = whole ? await getOutboxSetFullAction(set.id) : await getOutboxPeopleFullAction(scope.map((p) => p.id));
      if (!r.success) return setMsg(r.error);
      await downloadXlsx(`outbox-${set.name}${ticked.size ? '-ticked' : view !== 'all' ? `-${view}` : ''}`, 'Outbox', OUTBOX_EXPORT_HEADINGS, outboxExportRows(r.people), OUTBOX_EXPORT_WIDTHS);
    } catch {
      setMsg('The export did not work. Try again.');
    } finally {
      setBusy('');
    }
  };

  const notWritten = count('new');
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const prompt =
    `write the 5-email outreach sequence for the AmpHQ Outbox set "${set.name}" (set id ${set.id}), ` +
    `${notWritten} ${notWritten === 1 ? 'person' : 'people'} not written yet. AmpHQ is open at ${origin}/radar/outbox/${set.id}.`;
  /** A company's progress in a few words for the sidebar. */
  const summary = (list: OutboxPerson[]) => {
    const n = (k: OutboxStatus) => list.filter((p) => p.status === k).length;
    if (n('approved') === list.length) return { text: 'All approved', color: GREEN };
    if (n('written')) return { text: `${n('written')} to review`, color: BLUE };
    if (n('new') === list.length) return { text: 'Not written', color: '#b45309' };
    return { text: `${n('new')} not written`, color: '#b45309' };
  };
  const tickCompany = (list: OutboxPerson[], on: boolean) =>
    setTicked((s) => {
      const x = new Set(s);
      list.forEach((p) => (on ? x.add(p.id) : x.delete(p.id)));
      return x;
    });

  return (
    <div className="w-full min-w-0 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Link href="/radar/outbox" prefetch={false} className="w-8 h-8 grid place-items-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]" aria-label="Back to Outbox">
          <SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" />
        </Link>
        <Link href="/radar/outbox" prefetch={false} className="text-[13px] text-[var(--text-secondary)] hover:underline">
          Outbox
        </Link>
        <span className="text-[var(--text-muted)]">/</span>
        <h1 className="text-[16px] font-bold text-[var(--text-primary)] truncate max-w-[40vw]">{set.name}</h1>
        <div className="grow" />
        <YtSortingReviewButton
          listName={set.name}
          listId={set.id}
          path={`/radar/outbox/${set.id}`}
          tiers={[]}
          unrated={notWritten}
          label="Write emails with Claude"
          promptText={prompt}
          note="Claude writes each person's 5 emails and saves them here."
        />
        <button
          type="button"
          onClick={() => setPaste(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] font-medium cursor-pointer hover:brightness-[0.98]"
          style={{ backgroundColor: 'rgba(124,92,219,0.1)', borderColor: 'rgba(124,92,219,0.35)', color: '#5b3fc4' }}
        >
          <SFIcon icon={sfDocument} className="w-3.5 h-3.5" /> Paste emails
        </button>
        <button
          type="button"
          disabled={!scope.length || busy === 'export'}
          onClick={exportXlsx}
          title={ticked.size ? 'Export the ticked people' : 'Export the people shown (pick Approved to export only those)'}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] text-[13px] font-medium text-white cursor-pointer hover:brightness-95 disabled:opacity-60"
          style={{ backgroundColor: BLUE }}
        >
          <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" /> {busy === 'export' ? 'Exporting…' : `Export ${scope.length}`}
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {VIEWS.map((v) => {
          const on = view === v.k;
          return (
            <button
              key={v.k}
              type="button"
              onClick={() => setView(v.k)}
              className="h-8 px-3 rounded-[10px] border text-[12.5px] cursor-pointer"
              style={on ? { borderColor: BLUE, color: BLUE, backgroundColor: 'rgba(37,99,235,0.06)' } : { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {v.label} <b className="ml-1 font-semibold tabular-nums">{count(v.k)}</b>
            </button>
          );
        })}
        <label className="relative ml-1">
          <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company, person, email"
            aria-label="Search"
            className="h-8 w-60 pl-8 pr-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </label>
        {ticked.size > 0 && (
          <span className="inline-flex items-center gap-1.5 ml-auto text-[12.5px]">
            <span className="text-[var(--text-muted)]">{ticked.size} ticked</span>
            <button type="button" disabled={!!busy} onClick={() => approve([...ticked], true)} className="h-7 px-2.5 rounded-[7px] text-white cursor-pointer" style={{ backgroundColor: GREEN }}>
              Approve
            </button>
            <button type="button" disabled={!!busy} onClick={() => approve([...ticked], false)} className="h-7 px-2.5 rounded-[7px] cursor-pointer" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              Unapprove
            </button>
            <button type="button" disabled={!!busy} onClick={removeTicked} className="h-7 px-2.5 rounded-[7px] cursor-pointer inline-flex items-center gap-1" style={{ color: '#b91c1c', backgroundColor: 'rgba(220,38,38,0.06)' }}>
              <SFIcon icon={sfTrash} className="w-3 h-3" /> Remove
            </button>
            <button type="button" onClick={() => setTicked(new Set())} className="h-7 px-2 rounded-[7px] cursor-pointer text-[var(--text-secondary)]">
              Clear
            </button>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-3 items-start">
        {/* Companies */}
        <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden lg:sticky lg:top-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-[var(--text-muted)]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <input
              type="checkbox"
              aria-label="Tick everyone shown"
              checked={rows.length > 0 && rows.every((p) => ticked.has(p.id))}
              onChange={(e) => setTicked(e.target.checked ? new Set(rows.map((p) => p.id)) : new Set())}
              className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#2563eb]"
            />
            <span>
              {groups.length} {groups.length === 1 ? 'company' : 'companies'} · {rows.length} {rows.length === 1 ? 'person' : 'people'}
            </span>
          </div>
          <div className="lg:max-h-[calc(100vh-190px)] overflow-y-auto">
            {!rows.length && <div className="py-10 px-3 text-center text-[13px] text-[var(--text-muted)]">{people.length ? 'Nobody matches.' : 'Nobody here yet. Send people from Contacts.'}</div>}
            {groups.map(([company, list]) => {
              const on = company === openKey;
              const sm = summary(list);
              const allTicked = list.every((p) => ticked.has(p.id));
              return (
                <div
                  key={company}
                  onClick={() => go(list[0].id)}
                  className="flex items-start gap-2 px-3 py-2 border-t cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: on ? 'rgba(37,99,235,0.08)' : undefined, boxShadow: on ? `inset 3px 0 0 ${BLUE}` : undefined }}
                >
                  <input
                    type="checkbox"
                    aria-label={`Tick ${company}`}
                    checked={allTicked}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                    onChange={(e) => {
                      if ((e.nativeEvent as MouseEvent).shiftKey && lastTick.current) tick(list[0], true);
                      else {
                        tickCompany(list, !allTicked);
                        lastTick.current = list[0].id;
                      }
                    }}
                    className="w-[15px] h-[15px] mt-[2px] cursor-pointer accent-[#2563eb] flex-none"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{company}</div>
                    <div className="text-[11.5px] truncate">
                      <span className="text-[var(--text-muted)]">
                        {list.length} {list.length === 1 ? 'person' : 'people'} ·{' '}
                      </span>
                      <span style={{ color: sm.color }}>{sm.text}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* The open company: its people as tabs, notes, then the 5 emails side by side */}
        <div className="min-w-0">
          {!open ? (
            <div className="rounded-[var(--radius-xl,16px)] border py-16 text-center text-[13px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              Pick a company on the left to see its people and their 5 emails.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-[var(--radius-xl,16px)] border px-3 py-2.5 flex items-center gap-2 flex-wrap" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <b className="text-[15px] text-[var(--text-primary)] truncate max-w-[40%]">{open.company || open.email}</b>
                <CompanyLinks p={open} />
                <span className="grow" />
                {companyPeople.map((p) => {
                  const on = p.id === open.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go(p.id)}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[9px] border text-[12.5px] cursor-pointer max-w-full"
                      style={on ? { borderColor: BLUE, backgroundColor: 'rgba(37,99,235,0.07)' } : { borderColor: 'var(--border-subtle)' }}
                      title={p.email}
                    >
                      <b className="font-semibold text-[var(--text-primary)] truncate">{p.person}</b>
                      {p.designation && <span className="text-[var(--text-muted)] truncate max-w-[140px]">{p.designation}</span>}
                      {p.is_prime_poc && <span className="text-[10.5px] font-medium" style={{ color: BLUE }}>POC</span>}
                      <span className="px-1.5 rounded-full text-[10.5px] font-medium whitespace-nowrap" style={{ backgroundColor: CHIP[p.status].bg, color: CHIP[p.status].fg }}>
                        {statusLabel(p.status)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!full[open.id] ? (
                <div className="rounded-[var(--radius-xl,16px)] border py-16 text-center text-[13px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                  {loadErr[open.id] || 'Loading…'}
                </div>
              ) : (
                <SequenceEditor
                  key={open.id}
                  person={full[open.id]}
                  busy={!!busy}
                  onDirty={(d) => (dirtyRef.current = d)}
                  onSaved={(p) => {
                    setFull((f) => ({ ...f, [p.id]: p }));
                    patch([p.id], p.status);
                  }}
                  onApprove={async (yes) => {
                    const ok = await approve([open.id], yes);
                    if (ok && yes) step(1);
                  }}
                  hasNext={flat.findIndex((x) => x.id === open.id) < flat.length - 1}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {paste && (
        <PasteEmailsModal
          people={people}
          onClose={() => setPaste(false)}
          onSaved={(updates) => {
            for (const [id, status] of updates) patch([id], status);
            setFull((f) => Object.fromEntries(Object.entries(f).filter(([id]) => !updates.has(id))));
          }}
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

/** The company's YouTube, LinkedIn and website, as small icons. */
function CompanyLinks({ p }: { p: OutboxPerson }) {
  const link = (href: string, title: string, icon: React.ReactNode, color: string) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} style={{ color }} onClick={(e) => e.stopPropagation()}>
        {icon}
      </a>
    ) : null;
  return (
    <span className="inline-flex items-center gap-2">
      {link(p.youtube, 'YouTube channel', <YouTubeIcon className="w-[16px] h-[16px]" />, '#ff0033')}
      {link(p.company_linkedin, 'Company LinkedIn', <LinkedInIcon className="w-[15px] h-[15px]" />, '#0a66c2')}
      {link(p.website, p.website, <WebsiteIcon className="w-[15px] h-[15px]" />, '#1d5fa5')}
    </span>
  );
}

/** One person's notes line and their 5 emails side by side, each edited in place. */
function SequenceEditor({
  person,
  busy,
  hasNext,
  onDirty,
  onSaved,
  onApprove,
}: {
  person: OutboxPersonFull;
  busy: boolean;
  hasNext: boolean;
  onDirty: (dirty: boolean) => void;
  onSaved: (p: OutboxPersonFull) => void;
  onApprove: (yes: boolean) => void;
}) {
  const [subjects, setSubjects] = useState(person.subjects);
  const [bodies, setBodies] = useState(person.bodies);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [notesOpen, setNotesOpen] = useState(false);
  const dirty = subjects.some((s, i) => s !== person.subjects[i]) || bodies.some((b, i) => b !== person.bodies[i]);
  const missing = missingParts(subjects, bodies);

  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);

  const save = async () => {
    setSaving(true);
    setErr('');
    const r = await saveOutboxEmailsAction([{ id: person.id, subjects, bodies }], { redo: true });
    setSaving(false);
    if (!r.success) return setErr(r.error);
    const res = r.results[0];
    if (!res?.ok) return setErr(res?.error || 'Not saved.');
    onSaved({ ...person, subjects: subjects.map((s) => s.trim()), bodies: bodies.map((b) => b.trim()), status: res.status || person.status });
  };

  // Ctrl+S (Cmd+S) saves while typing
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (dirty && !saving) save();
    }
  };

  const plain = 'w-full bg-transparent text-[var(--text-primary)] rounded-[6px] px-1.5 -mx-1.5 outline-none focus:bg-[var(--bg-app)] focus:ring-1 focus:ring-[#2563eb]/40 resize-none';

  return (
    <div className="space-y-2.5 @container" onKeyDown={onKeyDown}>
      <div className="rounded-[12px] border px-3 py-2 text-[12px] text-[var(--text-secondary)]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="font-mono text-[11.5px] text-[var(--text-muted)]">
            {person.email}
            {person.email_status === 'Risky' ? ' · risky' : ''}
          </span>
          {person.linkedin && (
            <a href={person.linkedin} target="_blank" rel="noopener noreferrer" title={`${person.person} on LinkedIn`} style={{ color: '#0a66c2' }}>
              <LinkedInIcon className="w-[14px] h-[14px]" />
            </a>
          )}
        </div>
        {person.notes ? (
          <>
            <div className={`whitespace-pre-wrap ${notesOpen ? '' : 'line-clamp-2'}`}>{person.notes}</div>
            <button type="button" onClick={() => setNotesOpen((o) => !o)} className="text-[11.5px] font-medium cursor-pointer hover:underline" style={{ color: BLUE }}>
              {notesOpen ? 'Show less' : 'Show all notes'}
            </button>
          </>
        ) : (
          <div className="text-[var(--text-muted)]">No notes for this company.</div>
        )}
      </div>

      <div className="grid grid-cols-1 @xl:grid-cols-3 @4xl:grid-cols-5 gap-2.5 items-stretch">
        {STEPS.map((n, i) => {
          const info = STEP_INFO[i];
          const empty = !subjects[i].trim() || !bodies[i].trim();
          return (
            <div
              key={n}
              className="rounded-[12px] border p-2.5 flex flex-col min-w-0"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: empty ? 'rgba(239,159,39,0.6)' : 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-1.5 text-[11.5px] mb-1">
                <b className="text-[var(--text-primary)]">Email {n}</b>
                <span className="text-[var(--text-muted)]">
                  Day {info.day}
                  {n === 5 ? ' · Breakup' : ''}
                </span>
                {empty && (
                  <span className="ml-auto font-medium" style={{ color: '#b45309' }}>
                    Missing
                  </span>
                )}
              </div>
              <textarea
                value={subjects[i]}
                onChange={(e) => setSubjects((s) => s.map((v, j) => (j === i ? e.target.value.replace(/\n/g, ' ') : v)))}
                placeholder="Subject"
                aria-label={`Subject ${n}`}
                rows={1}
                className={`${plain} text-[13px] font-semibold leading-snug py-1 [field-sizing:content]`}
              />
              <div className="border-t my-1.5" style={{ borderColor: 'var(--border-subtle)' }} />
              <textarea
                value={bodies[i]}
                onChange={(e) => setBodies((s) => s.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder={n === 5 ? 'Breakup email' : `Email ${n}`}
                aria-label={`Email ${n}`}
                className={`${plain} text-[12.5px] leading-relaxed py-1 flex-1 min-h-[220px] [field-sizing:content]`}
              />
            </div>
          );
        })}
      </div>

      <div className="rounded-[12px] border px-3 py-2 flex items-center gap-2 flex-wrap" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <span className="px-2 py-[2px] rounded-full text-[11px] font-medium" style={{ backgroundColor: CHIP[person.status].bg, color: CHIP[person.status].fg }}>
          {statusLabel(person.status)}
        </span>
        <span className="text-[11.5px] text-[var(--text-muted)] truncate">{missing.length ? `Missing: ${missing.join(', ')}` : 'All 5 emails written'}</span>
        <span className="grow" />
        <span className="text-[11px] text-[var(--text-muted)] hidden md:inline">Click an email to edit · Ctrl+S saves · ↑ ↓ next person</span>
        {err && <span className="text-[12px] text-[#b91c1c]">{err}</span>}
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={save}
          className="h-8 px-3 rounded-[8px] border text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        {person.status === 'approved' ? (
          <button type="button" disabled={busy || dirty} onClick={() => onApprove(false)} className="h-8 px-3 rounded-[8px] text-[12.5px] cursor-pointer disabled:opacity-50" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            Unapprove
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || dirty || missing.length > 0 || person.status !== 'written'}
            onClick={() => onApprove(true)}
            title={dirty ? 'Save first' : person.status !== 'written' ? 'Write all 5 emails first' : 'Approve for export'}
            className="h-8 px-3 rounded-[8px] text-[12.5px] font-medium text-white cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
            style={{ backgroundColor: GREEN }}
          >
            <SFIcon icon={sfCheckmark} className="w-3 h-3" /> {hasNext ? 'Approve and next' : 'Approve'}
          </button>
        )}
      </div>
    </div>
  );
}

/** Paste emails from a sheet in the export's columns (Email, Subject 1, Email 1 … Subject 5, Email 5). */
function PasteEmailsModal({
  people,
  onClose,
  onSaved,
}: {
  people: OutboxPerson[];
  onClose: () => void;
  onSaved: (updates: Map<string, OutboxStatus>) => void;
}) {
  const [text, setText] = useState('');
  const [redo, setRedo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const byEmail = useMemo(() => new Map(people.map((p) => [p.email.toLowerCase(), p])), [people]);
  const parsed = useMemo(() => parseOutboxPaste(text), [text]);
  const matched = parsed.filter((r) => byEmail.has(r.email));
  const approvedHit = matched.filter((r) => byEmail.get(r.email)!.status === 'approved').length;

  const save = async () => {
    setBusy(true);
    setNote('');
    const updates = new Map<string, OutboxStatus>();
    let saved = 0;
    let skipped = 0;
    const items = matched.map((r) => ({
      id: byEmail.get(r.email)!.id,
      // Empty cells leave what is there
      subjects: r.subjects.map((s) => s || (undefined as unknown as string)),
      bodies: r.bodies.map((b) => b || (undefined as unknown as string)),
    }));
    for (let i = 0; i < items.length; i += 100) {
      const res = await saveOutboxEmailsAction(items.slice(i, i + 100), { redo });
      if (!res.success) {
        setBusy(false);
        return setNote(res.error);
      }
      saved += res.saved;
      for (const x of res.results) {
        if (x.ok && x.status) updates.set(x.id, x.status);
        else skipped++;
      }
    }
    setBusy(false);
    onSaved(updates);
    setNote(`Saved ${saved}.${skipped ? ` ${skipped} not changed (approved already, or not found).` : ''}`);
    if (!skipped) onClose();
  };

  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Paste emails" onClick={(e) => e.stopPropagation()} className="amp-modal w-full max-w-2xl rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <h3 className="text-sm font-bold text-[var(--color-table-title)]">Paste emails</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-[12.5px] text-[var(--text-secondary)]">
          <p>
            Paste rows from a sheet with a header row: <b>Email</b> (the address), then <b>Subject 1</b>, <b>Email 1</b> … <b>Subject 5</b>, <b>Email 5</b>. The Export file has these columns, so you can fill it in and paste it back. People are matched by email address.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={'Email\tSubject 1\tEmail 1\tSubject 2\tEmail 2 …'}
            className="w-full rounded-[10px] border p-3 text-[12px] font-mono bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          {text.trim() && (
            <p>
              {parsed.length} rows read, <b className="text-[var(--text-primary)]">{matched.length} match people here</b>
              {parsed.length > matched.length ? `, ${parsed.length - matched.length} unknown addresses skipped` : ''}.
            </p>
          )}
          {approvedHit > 0 && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={redo} onChange={(e) => setRedo(e.target.checked)} className="accent-[#2563eb]" />
              Also replace the emails of {approvedHit} approved {approvedHit === 1 ? 'person' : 'people'}
            </label>
          )}
          {note && <p className="text-[#b45309]">{note}</p>}
        </div>
        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Cancel
          </button>
          <button type="button" disabled={busy || !matched.length} onClick={save} className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ backgroundColor: BLUE }}>
            {busy ? 'Saving…' : `Save ${matched.length}`}
          </button>
        </div>
      </div>
    </div>
  );
}
