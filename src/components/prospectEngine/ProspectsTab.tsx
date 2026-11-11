'use client';

import React, { useEffect, useState } from 'react';
import { SFIcon, sfMagnifyingglass, sfXmark, sfArrowUpRight, sfChevronLeft, sfChevronRight } from '@/components/icons';
import { listProspectsAction, rescoreProspectsAction, type ProspectRow, type ProspectFilter } from '@/actions/prospectDiscovery';

const PAGE_SIZE = 25;

const FILTERS: { key: ProspectFilter; label: string }[] = [
  { key: 'all', label: 'All prospects' },
  { key: 'high', label: 'High priority' },
  { key: 'potential', label: 'Potential' },
  { key: 'needs_review', label: 'Needs review' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'already_in_crm', label: 'Already in CRM' },
  { key: 'recent', label: 'Last 7 days' },
];

const CATEGORY: Record<ProspectRow['category'], { label: string; color: string; bg: string }> = {
  high: { label: 'High priority', color: '#15803d', bg: 'rgba(22, 163, 74, 0.12)' },
  potential: { label: 'Potential', color: '#1d4ed8', bg: 'rgba(37, 99, 235, 0.10)' },
  review: { label: 'Manual review', color: '#b45309', bg: 'rgba(217, 119, 6, 0.12)' },
  rejected: { label: 'Rejected', color: '#b91c1c', bg: 'rgba(220, 38, 38, 0.10)' },
};

const STATUS: Record<ProspectRow['status'], string> = {
  qualified: 'Qualified',
  needs_review: 'Needs review',
  rejected: 'Rejected',
  already_in_crm: 'Already in CRM',
  converted: 'Moved to leads',
  error: 'Error',
};

const compact = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
function ago(iso: string | null) {
  if (!iso) return '—';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 30 ? `${d} days ago` : d < 365 ? `${Math.floor(d / 30)} mo ago` : `${Math.floor(d / 365)} yr ago`;
}
const host = (url: string | null) => {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function ScoreBadge({ p }: { p: ProspectRow }) {
  const c = CATEGORY[p.category];
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap" style={{ color: c.color, backgroundColor: c.bg }} title={c.label}>
      {p.score}
      <span className="font-semibold">{c.label}</span>
    </span>
  );
}

export default function ProspectsTab() {
  const [filter, setFilter] = useState<ProspectFilter>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ProspectRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<ProspectRow | null>(null);
  const [rescoring, setRescoring] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const rescore = async () => {
    setRescoring(true);
    setNote(null);
    const res = await rescoreProspectsAction();
    setRescoring(false);
    setNote(res.success ? `Re-scored ${res.rescored} prospects with the current rules (${res.changed} changed).` : res.error);
    setVersion((v) => v + 1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let alive = true;
    listProspectsAction({ filter, search: query, page, pageSize: PAGE_SIZE }).then((res) => {
      if (!alive) return;
      if (res.success) {
        setRows(res.prospects);
        setTotal(res.total);
        setError(null);
      } else {
        setError(res.error);
        setRows([]);
      }
    });
    return () => {
      alive = false;
    };
  }, [filter, query, page, version]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-3">
      <div className="ui-card p-3 flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Prospect filters">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
              className="px-2.5 py-1 rounded-full border text-[11.5px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: filter === f.key ? 'rgba(25, 162, 0, 0.12)' : 'var(--bg-app)',
                borderColor: filter === f.key ? 'var(--color-primary)' : 'var(--border-subtle)',
                color: filter === f.key ? 'var(--color-primary)' : 'var(--text-secondary)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={rescore}
          disabled={rescoring}
          className="huly-btn size-sm flex items-center gap-1.5 px-3 cursor-pointer disabled:opacity-50"
          title="Apply the current scoring rules and seeds to every prospect (no YouTube cost)"
        >
          {rescoring ? 'Re-scoring…' : 'Re-score all'}
        </button>
                <div className="h-8 flex items-center px-2.5 border rounded-[var(--radius-md)] w-60" style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}>
          <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 text-[var(--text-muted)] mr-2 flex-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, founder, industry…"
            aria-label="Search prospects"
            className="bg-transparent text-xs focus:outline-none w-full text-[var(--text-primary)]"
          />
        </div>
        </div>
      </div>
      {note && (
        <p role="status" className="text-[11.5px] text-[var(--text-secondary)] px-1">
          {note}
        </p>
      )}

      <div className="ui-card overflow-hidden">
        {error ? (
          <p className="px-4 py-8 text-center text-xs text-[#dc2626]">{error}</p>
        ) : rows === null ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            {filter === 'all' && !query ? 'No prospects yet. Run discovery on the Discovery tab.' : 'No prospects match.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[var(--text-muted)]">
                  <th className="px-4 py-2 font-semibold">Company / channel</th>
                  <th className="px-3 py-2 font-semibold">ICP score</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Founder</th>
                  <th className="px-3 py-2 font-semibold">Industry</th>
                  <th className="px-3 py-2 font-semibold text-right">Subscribers</th>
                  <th className="px-3 py-2 font-semibold text-right">Videos</th>
                  <th className="px-3 py-2 font-semibold">Last upload</th>
                  <th className="px-3 py-2 font-semibold">Country</th>
                  <th className="px-3 py-2 font-semibold">Website</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr
                    key={p.id}
                    className="border-t cursor-pointer hover:bg-[var(--bg-surface-hover)] transition-colors"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    onClick={() => setOpen(p)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setOpen(p);
                    }}
                    aria-label={`Open details for ${p.company_name || p.channel.title}`}
                  >
                    <td className="px-4 py-2 min-w-[220px]">
                      <div className="flex items-center gap-2 min-w-0">
                        {p.channel.thumbnail_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.channel.thumbnail_url} alt="" width={24} height={24} loading="lazy" className="w-6 h-6 rounded-full flex-none object-cover" />
                        ) : (
                          <span className="w-6 h-6 rounded-full flex-none" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                        )}
                        <span className="min-w-0">
                          <span className="block font-semibold text-[var(--text-primary)] line-clamp-2 break-words max-w-[240px]">{p.company_name || p.channel.title}</span>
                          {p.channel.custom_url && <span className="block text-[10.5px] text-[var(--text-muted)]">{p.channel.custom_url}</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <ScoreBadge p={p} />
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-[var(--text-secondary)]">{STATUS[p.status]}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      {p.founder_name ? (
                        <span title={p.founder_evidence || undefined}>
                          {p.founder_name}
                          <span className="block text-[10.5px] text-[var(--text-muted)]">
                            {p.founder_title} · {p.founder_status}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Not found</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)] whitespace-nowrap">{p.industry || '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.channel.subscribers_hidden ? <span className="text-[var(--text-muted)]">Hidden</span> : compact(p.channel.subscriber_count)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{compact(p.channel.video_count)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-[var(--text-secondary)]">{ago(p.channel.last_upload_at)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-[var(--text-secondary)]">
                      {p.country ? `${p.country} (${p.country_status?.toLowerCase()})` : <span className="text-[var(--text-muted)]">Unknown</span>}
                    </td>
                    <td className="px-3 py-2">
                      {p.company_website ? (
                        <a href={p.company_website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-[var(--text-secondary)] hover:text-[var(--color-primary)] hover:underline underline-offset-2">
                          {host(p.company_website)}
                        </a>
                      ) : (
                        <span className="text-[var(--text-muted)]">Not found</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE_SIZE && (
          <div className="px-4 py-2.5 border-t flex items-center justify-between text-[11px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="tabular-nums">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40" aria-label="Previous page">
                <SFIcon icon={sfChevronLeft} className="w-3 h-3" />
              </button>
              <span className="tabular-nums">
                {page} / {pages}
              </span>
              <button type="button" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages} className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40" aria-label="Next page">
                <SFIcon icon={sfChevronRight} className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {open && <ProspectDetails p={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3 text-xs">
      <span className="w-28 flex-none text-[var(--text-muted)]">{label}</span>
      <span className="min-w-0 text-[var(--text-primary)] break-words">{value}</span>
    </div>
  );
}

function ProspectDetails({ p, onClose }: { p: ProspectRow; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = original;
    };
  }, [onClose]);

  const channelUrl = `https://www.youtube.com/channel/${p.channel.channel_id}`;
  return (
    <div className="fixed inset-0 z-[9999] flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="prospect-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full overflow-y-auto border-l p-5 space-y-5 shadow-2xl"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="prospect-title" className="text-base font-bold text-[var(--text-primary)] break-words">
              {p.company_name || p.channel.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ScoreBadge p={p} />
              <span className="text-[11.5px] text-[var(--text-secondary)]">{STATUS[p.status]}</span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer" aria-label="Close">
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>

        {p.crm_match && (
          <p className="text-[11.5px] px-3 py-2 rounded-[var(--radius-md)] border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
            Already in your CRM as <strong>{p.crm_match.company}</strong> ({p.crm_match.where}), matched by {p.crm_match.matchedBy.toLowerCase()}.
          </p>
        )}

        <Section title="ICP score breakdown">
          <ul className="space-y-2.5">
            {p.breakdown.map((c) => (
              <li key={c.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">{c.label}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {c.score} / {c.max}
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <div className="h-full rounded-full" style={{ width: `${c.max ? (c.score / c.max) * 100 : 0}%`, backgroundColor: 'var(--color-primary)' }} />
                </div>
                {c.evidence.length > 0 && (
                  <ul className="text-[11px] text-[var(--text-muted)] list-disc list-inside">
                    {c.evidence.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Section>

        {p.rejection_reasons.length > 0 && (
          <Section title="Why it was rejected">
            <ul className="text-xs text-[#b91c1c] list-disc list-inside space-y-0.5">
              {p.rejection_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Company">
          <Field label="Name" value={p.company_name || '—'} />
          <Field
            label="Website"
            value={
              p.company_website ? (
                <a href={p.company_website} target="_blank" rel="noreferrer" className="hover:underline underline-offset-2">
                  {host(p.company_website)}
                </a>
              ) : (
                'Not found'
              )
            }
          />
          <Field label="Industry" value={p.industry || 'Unknown'} />
          <Field label="Location" value={p.country ? `${p.country} (${p.country_status})` : 'Unknown'} />
          <Field label="Verification" value={p.company_status || '—'} />
        </Section>

        <Section title="Founder or decision-maker">
          <Field label="Name" value={p.founder_name || 'Not found'} />
          <Field label="Title" value={p.founder_title || '—'} />
          <Field label="Verification" value={p.founder_status || 'Not Found'} />
          {p.founder_evidence && <Field label="Evidence" value={p.founder_evidence} />}
          {!p.founder_name && (
            <p className="text-[11px] text-[var(--text-muted)]">After moving this company to the Lead Pipeline, Find People can find its decision makers.</p>
          )}
        </Section>

        <Section title="Production opportunity">
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{p.production_opportunity}</p>
        </Section>

        <Section title="YouTube">
          <Field
            label="Channel"
            value={
              <a href={channelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline underline-offset-2">
                {p.channel.title} <SFIcon icon={sfArrowUpRight} className="w-2.5 h-2.5" />
              </a>
            }
          />
          <Field label="Subscribers" value={p.channel.subscribers_hidden ? 'Hidden' : compact(p.channel.subscriber_count)} />
          <Field label="Videos" value={compact(p.channel.video_count)} />
          <Field label="Views" value={compact(p.channel.view_count)} />
          <Field label="Last upload" value={`${ago(p.channel.last_upload_at)} (${fmtDate(p.channel.last_upload_at)})`} />
          {p.channel.recent_videos.length > 0 && (
            <ul className="text-[11.5px] text-[var(--text-secondary)] space-y-0.5 pt-1">
              {p.channel.recent_videos.map((v) => (
                <li key={v.id} className="truncate">
                  <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" className="hover:underline underline-offset-2">
                    {v.title}
                  </a>{' '}
                  <span className="text-[var(--text-muted)]">· {fmtDate(v.published_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {p.missing.length > 0 && (
          <Section title="Missing information">
            <p className="text-xs text-[var(--text-secondary)]">{p.missing.join(', ')}</p>
          </Section>
        )}

        <Section title="History">
          <Field label="Discovered" value={fmtDate(p.first_discovered_at)} />
          <Field label="Found by search" value={p.discovered_via || '—'} />
        </Section>
      </aside>
    </div>
  );
}
