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

  // Load the opened person's notes and emails once
  useEffect(() => {
    if (!openId || full[openId] || loadErr[openId]) return;
    let alive = true;
    getOutboxPeopleFullAction([openId])
      .then((r) => {
        if (!alive) return;
        if (r.success && r.people[0]) setFull((f) => ({ ...f, [openId]: r.people[0] }));
        else setLoadErr((e) => ({ ...e, [openId]: r.success ? 'This person was not found. Reload the page.' : r.error }));
      })
      .catch(() => alive && setLoadErr((e) => ({ ...e, [openId]: 'Could not load this person. Reload the page.' })));
    return () => {
      alive = false;
    };
  }, [openId, full, loadErr]);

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
    if (!r.success) return setMsg(r.error);
    patch(r.updated, yes ? 'approved' : 'written');
    if (yes) setMsg(`${r.updated.length} approved.${r.notReady ? ` ${r.notReady} skipped: their 5 emails aren't all written yet.` : ''}`);
    else setMsg(`${r.updated.length} no longer approved.`);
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
    if (openId && gone.has(openId)) setOpenId(null);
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
  const open = openId ? people.find((p) => p.id === openId) : null;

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

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3 items-start">
        {/* People */}
        <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-[var(--text-muted)]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <input
              type="checkbox"
              aria-label="Tick everyone shown"
              checked={rows.length > 0 && rows.every((p) => ticked.has(p.id))}
              onChange={(e) => setTicked(e.target.checked ? new Set(rows.map((p) => p.id)) : new Set())}
              className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#2563eb]"
            />
            <span>
              {rows.length} {rows.length === 1 ? 'person' : 'people'} · {groups.length} {groups.length === 1 ? 'company' : 'companies'} · Shift-click to tick a range
            </span>
          </div>
          {!rows.length && <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">{people.length ? 'Nobody matches.' : 'Nobody here yet. Send people from Contacts.'}</div>}
          {groups.map(([company, list]) => (
            <div key={company}>
              <div className="px-3 py-1.5 border-t text-[12.5px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
                <span className="truncate">{company}</span>
                <span className="font-normal text-[var(--text-muted)]">· {list.length}</span>
              </div>
              {list.map((p) => {
                const on = p.id === openId;
                return (
                  <div
                    key={p.id}
                    onClick={() => setOpenId(p.id)}
                    className="flex items-center gap-2.5 px-3 py-2 border-t cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: on ? 'rgba(37,99,235,0.07)' : undefined }}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Tick ${p.person}`}
                      checked={ticked.has(p.id)}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                      onChange={(e) => tick(p, (e.nativeEvent as MouseEvent).shiftKey)}
                      className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#2563eb] flex-none"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <b className="font-semibold text-[13px] text-[var(--text-primary)] truncate">{p.person}</b>
                        {p.is_prime_poc && <span className="text-[11px] font-medium" style={{ color: BLUE }}>Prime POC</span>}
                        {p.email_status === 'Risky' && (
                          <span className="text-[10.5px] px-1.5 rounded-full" style={{ backgroundColor: 'rgba(239,159,39,0.17)', color: '#854f0b' }} title="The company's domain accepts any address">
                            Risky
                          </span>
                        )}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                        {p.designation ? `${p.designation} · ` : ''}
                        {p.email}
                      </div>
                    </div>
                    <span className="px-2 py-[2px] rounded-full text-[11px] font-medium whitespace-nowrap flex-none" style={{ backgroundColor: CHIP[p.status].bg, color: CHIP[p.status].fg }}>
                      {statusLabel(p.status)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Sequence */}
        <div className="lg:sticky lg:top-3">
          {!open ? (
            <div className="rounded-[var(--radius-xl,16px)] border py-16 text-center text-[13px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              Click a person to see and edit their 5 emails.
            </div>
          ) : !full[open.id] ? (
            <div className="rounded-[var(--radius-xl,16px)] border py-16 text-center text-[13px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              {loadErr[open.id] || 'Loading…'}
            </div>
          ) : (
            <SequenceEditor
              key={open.id}
              person={full[open.id]}
              busy={!!busy}
              onSaved={(p) => {
                setFull((f) => ({ ...f, [p.id]: p }));
                patch([p.id], p.status);
              }}
              onApprove={(yes) => approve([open.id], yes)}
            />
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

/** One person's context (links, notes and mail angle) and their 5 subjects and emails. */
function SequenceEditor({
  person,
  busy,
  onSaved,
  onApprove,
}: {
  person: OutboxPersonFull;
  busy: boolean;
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

  const field = 'w-full rounded-[8px] border px-2.5 text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]';
  const link = (href: string, title: string, icon: React.ReactNode, color: string) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} style={{ color }}>
        {icon}
      </a>
    ) : null;

  return (
    <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
      <div className="px-4 py-3 border-b space-y-1.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
        <div className="flex items-center gap-2">
          <b className="text-[14px] text-[var(--text-primary)] truncate">{person.person}</b>
          <span className="text-[12px] text-[var(--text-secondary)] truncate">
            {person.designation}
            {person.designation && person.company ? ', ' : ''}
            {person.company}
          </span>
          <span className="grow" />
          {link(person.youtube, 'YouTube channel', <YouTubeIcon className="w-[16px] h-[16px]" />, '#ff0033')}
          {link(person.linkedin, `${person.person} on LinkedIn`, <LinkedInIcon className="w-[15px] h-[15px]" />, '#0a66c2')}
          {link(person.company_linkedin, 'Company LinkedIn', <LinkedInIcon className="w-[15px] h-[15px] opacity-60" />, '#0a66c2')}
          {link(person.website, person.website, <WebsiteIcon className="w-[15px] h-[15px]" />, '#1d5fa5')}
        </div>
        <div className="text-[12px] text-[var(--text-muted)] font-mono truncate">
          {person.email}
          {person.email_status === 'Risky' ? ' · risky' : ''}
        </div>
        {person.notes && (
          <div className="text-[12px] text-[var(--text-secondary)]">
            <div className={`whitespace-pre-wrap ${notesOpen ? '' : 'line-clamp-3'}`}>{person.notes}</div>
            <button type="button" onClick={() => setNotesOpen((o) => !o)} className="text-[11.5px] font-medium cursor-pointer hover:underline" style={{ color: BLUE }}>
              {notesOpen ? 'Show less' : 'Show all notes and mail angle'}
            </button>
          </div>
        )}
      </div>

      <div className="p-3 space-y-2.5">
        {STEPS.map((n, i) => {
          const info = STEP_INFO[i];
          const breakup = n === 5;
          return (
            <div key={n} className="rounded-[10px] border p-2.5 space-y-1.5" style={{ borderColor: breakup ? 'rgba(239,159,39,0.45)' : 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2 text-[12px]">
                <b className="text-[var(--text-primary)]">Email {n}</b>
                <span className="text-[var(--text-muted)]">
                  Day {info.day} · {info.label}
                </span>
              </div>
              <input
                value={subjects[i]}
                onChange={(e) => setSubjects((s) => s.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder={`Subject ${n}`}
                aria-label={`Subject ${n}`}
                className={`${field} h-8`}
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <textarea
                value={bodies[i]}
                onChange={(e) => setBodies((s) => s.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder={breakup ? 'Breakup email: seems the timing is not right…' : `Email ${n}`}
                aria-label={`Email ${n}`}
                rows={n === 1 ? 7 : 5}
                className={`${field} py-2 leading-relaxed`}
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2.5 border-t flex items-center gap-2 flex-wrap" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
        <span className="px-2 py-[2px] rounded-full text-[11px] font-medium" style={{ backgroundColor: CHIP[person.status].bg, color: CHIP[person.status].fg }}>
          {statusLabel(person.status)}
        </span>
        <span className="text-[11.5px] text-[var(--text-muted)] truncate">{missing.length ? `Missing: ${missing.join(', ')}` : 'All 5 emails written'}</span>
        <span className="grow" />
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
            <SFIcon icon={sfCheckmark} className="w-3 h-3" /> Approve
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
