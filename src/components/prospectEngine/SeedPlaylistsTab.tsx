'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  SFIcon,
  sfPlus,
  sfArrowClockwise,
  sfTrash,
  sfMagnifyingglass,
  sfArrowUpRight,
  sfChevronLeft,
  sfChevronRight,
} from '@/components/icons';
import {
  getSeedPlaylistsAction,
  addSeedPlaylistAction,
  refreshSeedPlaylistAction,
  setSeedPlaylistActiveAction,
  deleteSeedPlaylistAction,
  listSeedChannelsAction,
  type SeedPlaylist,
  type SeedChannelRow,
  type SeedChannelSort,
} from '@/actions/prospectEngine';
import type { YoutubeUsageToday } from '@/lib/prospectEngine/serverContext';

const PAGE_SIZE = 25;

const fmtNumber = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-US'));
const compact = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function relativeDays(iso: string | null): string {
  if (!iso) return '—';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} mo ago`;
  return `${Math.floor(days / 365)} yr ago`;
}

const hostOf = (url: string | null) => {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

type Notice = { tone: 'success' | 'error'; text: string } | null;

/**
 * Page loads retry once on "Unauthorized": right after a login session refresh, the very first request
 * can arrive without the new session.
 */
async function withAuthRetry<T extends { success: boolean; error?: string }>(load: () => Promise<T>): Promise<T> {
  const first = await load();
  if (first.success || first.error !== 'Unauthorized') return first;
  await new Promise((r) => setTimeout(r, 700));
  return load();
}

export default function SeedPlaylistsTab() {
  const [playlists, setPlaylists] = useState<SeedPlaylist[] | null>(null);
  const [usage, setUsage] = useState<YoutubeUsageToday | null>(null);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [libraryVersion, setLibraryVersion] = useState(0);

  const loadPlaylists = useCallback(async () => {
    const res = await getSeedPlaylistsAction();
    if (res.success) {
      setPlaylists(res.playlists);
      setUsage(res.usage);
      setLoadError(null);
    } else {
      setSetupNeeded(Boolean(res.setupNeeded));
      setLoadError(res.error);
      setPlaylists([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    withAuthRetry(() => getSeedPlaylistsAction()).then((res) => {
      if (!alive) return;
      if (res.success) {
        setPlaylists(res.playlists);
        setUsage(res.usage);
      } else {
        setSetupNeeded(Boolean(res.setupNeeded));
        setLoadError(res.error);
        setPlaylists([]);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const afterSync = async (res: Awaited<ReturnType<typeof addSeedPlaylistAction>>, verb: string) => {
    if (res.success) {
      const extra = res.unavailableVideos ? ` ${res.unavailableVideos} private or deleted videos were skipped.` : '';
      setNotice({
        tone: 'success',
        text: `${verb} "${res.playlist.title}": ${res.playlist.channel_count} channels (${res.newChannels} new). Used ${res.unitsUsed} YouTube units.${extra}`,
      });
      setLibraryVersion((v) => v + 1);
    } else {
      setNotice({ tone: 'error', text: res.error });
    }
    await loadPlaylists();
  };

  const add = async () => {
    if (!url.trim() || adding) return;
    setAdding(true);
    setNotice(null);
    const res = await addSeedPlaylistAction(url);
    setAdding(false);
    if (res.success) setUrl('');
    await afterSync(res, 'Added');
  };

  const refresh = async (p: SeedPlaylist) => {
    setBusyId(p.id);
    setNotice(null);
    const res = await refreshSeedPlaylistAction(p.id);
    setBusyId(null);
    await afterSync(res, 'Refreshed');
  };

  const toggleActive = async (p: SeedPlaylist) => {
    setPlaylists((prev) => prev?.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)) || null);
    const res = await setSeedPlaylistActiveAction(p.id, !p.is_active);
    if (!res.success) {
      setNotice({ tone: 'error', text: res.error });
      await loadPlaylists();
    }
  };

  const remove = async (p: SeedPlaylist) => {
    if (!window.confirm(`Delete "${p.title || 'this playlist'}"? Channels that are only in this playlist leave the seed library.`)) return;
    setBusyId(p.id);
    const res = await deleteSeedPlaylistAction(p.id);
    setBusyId(null);
    if (res.success) {
      setNotice({ tone: 'success', text: `Deleted "${p.title}". ${res.removedChannels} channels left the seed library.` });
      setLibraryVersion((v) => v + 1);
    } else {
      setNotice({ tone: 'error', text: res.error });
    }
    await loadPlaylists();
  };

  if (setupNeeded) {
    return (
      <div className="ui-card p-6 space-y-2" role="alert">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">One-time setup needed</h2>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Run <code className="px-1 rounded bg-[var(--bg-subtle)]">supabase/yt_prospect_engine_phase1.sql</code> in Supabase → SQL
          Editor, then reload this page.
        </p>
      </div>
    );
  }

  const usedPct = usage ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Add playlist + today's YouTube usage */}
      <div className="ui-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="flex-1 min-w-0 space-y-1.5">
            <label htmlFor="seed-url" className="text-xs font-semibold text-[var(--text-secondary)]">
              Add a seed playlist or video
            </label>
            <div className="flex gap-2">
              <input
                id="seed-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') add();
                }}
                placeholder="Playlist link or video link"
                className="h-8 flex-1 min-w-0 rounded-[var(--radius-md)] border px-2.5 text-xs bg-[var(--bg-app)] text-[var(--text-primary)]"
                style={{ borderColor: 'var(--border-subtle)' }}
                disabled={adding}
              />
              <button
                type="button"
                onClick={add}
                disabled={!url.trim() || adding}
                className="huly-btn size-sm amp-tone tone-sky flex items-center gap-1.5 px-3 flex-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <SFIcon icon={adding ? sfArrowClockwise : sfPlus} className={`w-3.5 h-3.5${adding ? ' animate-spin' : ''}`} />
                <span>{adding ? 'Importing…' : 'Add seed'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              A public or unlisted playlist, or a single video, of channels like the businesses you want to find. For a video, its
              channel becomes a seed.
            </p>
          </div>

          {usage && (
            <div className="lg:w-64 flex-none space-y-1" title="Units used today by the Prospect Engine. YouTube's day resets at midnight Pacific time.">
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-secondary)]">YouTube quota today</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {fmtNumber(usage.used)} / {fmtNumber(usage.limit)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div
                  className="h-full rounded-full transition-[width] duration-300 ease-out"
                  style={{ width: `${usedPct}%`, backgroundColor: usedPct > 85 ? '#dc2626' : 'var(--color-primary)' }}
                />
              </div>
              <p className="text-[10.5px] text-[var(--text-muted)]">{fmtNumber(usage.reserved)} kept free for Classify in YT Sorting.</p>
            </div>
          )}
        </div>

        {notice && (
          <p
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className="text-[11.5px] leading-relaxed px-3 py-2 rounded-[var(--radius-md)] border"
            style={
              notice.tone === 'error'
                ? { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#dc2626' }
                : { backgroundColor: 'rgba(25, 162, 0, 0.07)', borderColor: 'rgba(25, 162, 0, 0.3)', color: 'var(--color-primary)' }
            }
          >
            {notice.text}
          </p>
        )}
        {loadError && !setupNeeded && <p className="text-[11.5px] text-[#dc2626]">{loadError}</p>}
      </div>

      {/* Playlists */}
      <div className="ui-card overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-xs font-bold text-[var(--text-primary)]">
            Seeds <span className="font-medium text-[var(--text-muted)]">({playlists?.length ?? '…'})</span>
          </h2>
        </div>
        {playlists === null ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">Loading…</p>
        ) : playlists.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">No seed playlists yet. Paste a playlist link above to start.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[var(--text-muted)]">
                  <th className="px-4 py-2 font-semibold">Playlist</th>
                  <th className="px-3 py-2 font-semibold text-right">Videos</th>
                  <th className="px-3 py-2 font-semibold text-right">Channels</th>
                  <th className="px-3 py-2 font-semibold">Added</th>
                  <th className="px-3 py-2 font-semibold">Last synced</th>
                  <th className="px-3 py-2 font-semibold">Active</th>
                  <th className="px-4 py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {playlists.map((p) => {
                  const busy = busyId === p.id;
                  return (
                    <tr key={p.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-4 py-2.5 min-w-[220px]">
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--color-primary)] inline-flex items-center gap-1"
                        >
                          {p.title || p.playlist_id}
                          <SFIcon icon={sfArrowUpRight} className="w-2.5 h-2.5 opacity-60" />
                        </a>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {p.kind === 'video' ? 'Video' : 'Playlist'}
                          {p.owner_channel_title ? ` · by ${p.owner_channel_title}` : ''}
                        </div>
                        {p.last_error && <div className="text-[11px] text-[#dc2626] mt-0.5">{p.last_error}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{fmtNumber(p.video_count)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{fmtNumber(p.channel_count)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[var(--text-secondary)]">{fmtDate(p.created_at)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[var(--text-secondary)]">{relativeDays(p.last_synced_at)}</td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.is_active}
                          aria-label={`${p.is_active ? 'Deactivate' : 'Activate'} ${p.title || 'playlist'}`}
                          onClick={() => toggleActive(p)}
                          className="relative w-8 h-[18px] rounded-full transition-colors duration-150 cursor-pointer"
                          style={{ backgroundColor: p.is_active ? 'var(--color-primary)' : 'var(--border-subtle)' }}
                          title={p.is_active ? 'Used to guide discovery' : 'Ignored by discovery'}
                        >
                          <span
                            className="absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-transform duration-150 ease-out"
                            style={{ left: 2, transform: p.is_active ? 'translateX(14px)' : 'none' }}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => refresh(p)}
                            disabled={busy}
                            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
                            title="Refresh from YouTube"
                            aria-label={`Refresh ${p.title || 'playlist'}`}
                          >
                            <SFIcon icon={sfArrowClockwise} className={`w-3.5 h-3.5${busy ? ' animate-spin' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(p)}
                            disabled={busy}
                            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                            title="Delete playlist"
                            aria-label={`Delete ${p.title || 'playlist'}`}
                          >
                            <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SeedLibrary playlists={playlists || []} version={libraryVersion} />
    </div>
  );
}

/* ── Seed channel library ──────────────────────────────────────────────────── */

function SeedLibrary({ playlists, version }: { playlists: SeedPlaylist[]; version: number }) {
  const [channels, setChannels] = useState<SeedChannelRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [playlistFilter, setPlaylistFilter] = useState('');
  const [sort, setSort] = useState<SeedChannelSort>('title');
  const [error, setError] = useState<string | null>(null);

  // Debounce typing in the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let alive = true;
    withAuthRetry(() =>
      listSeedChannelsAction({ page, pageSize: PAGE_SIZE, search: query, playlistRowId: playlistFilter || undefined, sort })
    ).then((res) => {
      if (!alive) return;
      if (res.success) {
        setChannels(res.channels);
        setTotal(res.total);
        setError(null);
      } else {
        setError(res.error);
        setChannels([]);
      }
    });
    return () => {
      alive = false;
    };
  }, [page, query, playlistFilter, sort, version]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selectClass =
    'h-8 rounded-[var(--radius-md)] border px-2 text-xs bg-[var(--bg-app)] text-[var(--text-primary)] cursor-pointer';

  return (
    <div className="ui-card overflow-hidden">
      <div className="px-4 py-3 border-b flex flex-wrap items-center gap-2 justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-xs font-bold text-[var(--text-primary)]">
          Seed library <span className="font-medium text-[var(--text-muted)]">({fmtNumber(total)} channels)</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-8 flex items-center px-2.5 border rounded-[var(--radius-md)] w-56" style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}>
            <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 text-[var(--text-muted)] mr-2 flex-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search channels or websites…"
              aria-label="Search seed channels"
              className="bg-transparent text-xs focus:outline-none w-full text-[var(--text-primary)]"
            />
          </div>
          <select
            value={playlistFilter}
            onChange={(e) => {
              setPlaylistFilter(e.target.value);
              setPage(1);
            }}
            className={selectClass}
            style={{ borderColor: 'var(--border-subtle)' }}
            aria-label="Filter by playlist"
          >
            <option value="">All playlists</option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title || p.playlist_id}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SeedChannelSort);
              setPage(1);
            }}
            className={selectClass}
            style={{ borderColor: 'var(--border-subtle)' }}
            aria-label="Sort channels"
          >
            <option value="title">Name A–Z</option>
            <option value="subscribers">Most subscribers</option>
            <option value="last_upload">Latest upload</option>
            <option value="imported">Recently imported</option>
          </select>
        </div>
      </div>

      {error ? (
        <p className="px-4 py-8 text-center text-xs text-[#dc2626]">{error}</p>
      ) : channels === null ? (
        <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">Loading…</p>
      ) : channels.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
          {query || playlistFilter ? 'No channels match.' : 'Channels from your seed playlists will appear here.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[var(--text-muted)]">
                <th className="px-4 py-2 font-semibold">Channel</th>
                <th className="px-3 py-2 font-semibold text-right">Subscribers</th>
                <th className="px-3 py-2 font-semibold text-right">Videos</th>
                <th className="px-3 py-2 font-semibold text-right">Views</th>
                <th className="px-3 py-2 font-semibold">Last upload</th>
                <th className="px-3 py-2 font-semibold" title="The country the channel owner set on YouTube. Not proof of where the business is.">
                  Country
                </th>
                <th className="px-3 py-2 font-semibold">Website</th>
                <th className="px-3 py-2 font-semibold">Playlists</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((c) => (
                <tr key={c.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="px-4 py-2 min-w-[220px]">
                    <a
                      href={`https://www.youtube.com/channel/${c.channel_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 min-w-0 group"
                    >
                      {c.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.thumbnail_url} alt="" width={24} height={24} loading="lazy" className="w-6 h-6 rounded-full flex-none object-cover" />
                      ) : (
                        <span className="w-6 h-6 rounded-full flex-none" style={{ backgroundColor: 'var(--bg-subtle)' }} />
                      )}
                      <span className="min-w-0">
                        <span className="block font-semibold text-[var(--text-primary)] group-hover:text-[var(--color-primary)] truncate max-w-[240px]" title={c.title || ''}>
                          {c.title || c.channel_id}
                        </span>
                        {c.custom_url && <span className="block text-[10.5px] text-[var(--text-muted)]">{c.custom_url}</span>}
                      </span>
                    </a>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.subscribers_hidden ? <span className="text-[var(--text-muted)]">Hidden</span> : compact(c.subscriber_count)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtNumber(c.video_count)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{compact(c.view_count)}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-[var(--text-secondary)]" title={c.last_upload_at ? fmtDate(c.last_upload_at) : undefined}>
                    {relativeDays(c.last_upload_at)}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-secondary)]">{c.declared_country || <span className="text-[var(--text-muted)]">Unknown</span>}</td>
                  <td className="px-3 py-2">
                    {c.website ? (
                      <a href={c.website} target="_blank" rel="noreferrer" className="text-[var(--text-secondary)] hover:text-[var(--color-primary)] underline-offset-2 hover:underline">
                        {hostOf(c.website)}
                      </a>
                    ) : (
                      <span className="text-[var(--text-muted)]">Not found</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-secondary)] max-w-[200px] truncate" title={c.playlists.join(', ')}>
                    {c.playlists.join(', ') || '—'}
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
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {fmtNumber(total)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <SFIcon icon={sfChevronLeft} className="w-3 h-3" />
            </button>
            <span className="tabular-nums">
              {page} / {pages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages}
              className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <SFIcon icon={sfChevronRight} className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
