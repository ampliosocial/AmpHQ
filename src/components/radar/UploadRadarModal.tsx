'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SFIcon, sfTrayAndArrowUp, sfXmark } from '@/components/icons';
import { parseRadarRows } from '@/lib/radar/parse';
import { RADAR_LANES, RADAR_MAX_ROWS, type RadarInput, type RadarLane } from '@/lib/radar/shared';
import { importRadarAction } from '@/actions/radar';

const BATCH = 100;
const GREEN = '#1d9e75';

interface Props {
  defaultLane: RadarLane;
  onClose: () => void;
  /** Saved: the list it went into. */
  onDone: (lane: RadarLane, summary: string) => void;
}

/** Upload the Excel exported from Feelz Bot's YouTube Radar. It is read in the browser, then saved in batches. */
export default function UploadRadarModal({ defaultLane, onClose, onDone }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [channels, setChannels] = useState<RadarInput[] | null>(null);
  const [lane, setLane] = useState<RadarLane>(defaultLane);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(0);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  const read = async (file: File | undefined) => {
    setErr('');
    setChannels(null);
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      setErr('Choose the .xlsx file exported from Feelz Bot (Radar, Export, Excel).');
      return;
    }
    setFileName(file.name);
    try {
      const { readSheet } = await import('read-excel-file/browser');
      const rows = (await readSheet(file)) as unknown[][];
      const parsed = parseRadarRows(rows);
      if (!parsed.recognised) {
        setErr("This sheet isn't a Feelz Bot Radar export: it needs the Channel name and Channel link columns.");
        return;
      }
      if (!parsed.channels.length) {
        setErr('No channels with a YouTube link were found in this file.');
        return;
      }
      if (parsed.channels.length > RADAR_MAX_ROWS) {
        setErr(`This file has ${parsed.channels.length.toLocaleString()} channels. Upload at most ${RADAR_MAX_ROWS.toLocaleString()} at a time.`);
        return;
      }
      setChannels(parsed.channels);
      // Feelz Bot names the sheet after its list, e.g. "Needs review"
      const fromName = RADAR_LANES.find(([, label]) => file.name.toLowerCase().includes(label.toLowerCase().replace(' ', '-')));
      if (fromName) setLane(fromName[0]);
    } catch {
      setErr("This file couldn't be read. Export it again from Feelz Bot as Excel.");
    }
  };

  const save = async () => {
    if (!channels) return;
    setSaving(true);
    setErr('');
    let added = 0;
    let updated = 0;
    try {
      for (let i = 0; i < channels.length; i += BATCH) {
        const res = await importRadarAction(channels.slice(i, i + BATCH), lane);
        if (!res.success) throw new Error(res.error);
        added += res.added;
        updated += res.updated;
        setDone(Math.min(channels.length, i + BATCH));
      }
      const label = RADAR_LANES.find(([k]) => k === lane)?.[1] || lane;
      onDone(lane, `${added.toLocaleString()} new, ${updated.toLocaleString()} updated in ${label}.`);
    } catch (e) {
      setErr((e as Error).message || 'Upload stopped. Try again: channels already saved are not doubled.');
      setSaving(false);
    }
  };

  const tiers = channels
    ? (['A', 'B', 'C'] as const).map((t) => `${channels.filter((c) => c.tier === t).length} ${t}`).join(' · ')
    : '';

  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={() => !saving && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="radar-upload-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <div>
            <h3 id="radar-upload-title" className="text-sm font-bold text-[var(--color-table-title)]">Upload Radar Excel</h3>
            <p className="text-[11px] text-[var(--text-muted)]">From Feelz Bot: YouTube Radar, Export, Excel (.xlsx)</p>
          </div>
          {!saving && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 text-xs text-[var(--text-secondary)] space-y-4">
          <button
            type="button"
            disabled={saving}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              read(e.dataTransfer.files?.[0]);
            }}
            className="w-full rounded-[12px] border border-dashed px-4 py-6 text-center cursor-pointer transition-colors disabled:cursor-default"
            style={{ borderColor: drag ? GREEN : 'var(--border-strong, var(--border-subtle))', backgroundColor: drag ? 'rgba(29,158,117,0.06)' : 'var(--bg-subtle)' }}
          >
            <SFIcon icon={sfTrayAndArrowUp} className="w-5 h-5 mx-auto mb-1.5 text-[var(--text-muted)]" />
            <span className="block text-[13px] font-medium text-[var(--text-primary)]">{fileName || 'Choose or drop the Excel file'}</span>
            <span className="block mt-0.5 text-[11.5px] text-[var(--text-muted)]">
              {channels ? `${channels.length.toLocaleString()} channels · ${tiers}` : 'Every column is kept: tier, score, videos, rhythm, why it fits'}
            </span>
          </button>
          <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => read(e.target.files?.[0] || undefined)} />

          {channels && (
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block font-semibold text-[var(--text-primary)]">Which list is this?</span>
                <span className="text-[11px] text-[var(--text-muted)]">The one you exported from in Feelz Bot</span>
              </span>
              <select
                value={lane}
                disabled={saving}
                onChange={(e) => setLane(e.target.value as RadarLane)}
                className="h-8 px-2 rounded-[8px] border text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {RADAR_LANES.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          )}

          {saving && channels && (
            <div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <span className="block h-full transition-[width] duration-300" style={{ width: `${(done / channels.length) * 100}%`, backgroundColor: GREEN }} />
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums">
                Saved {done.toLocaleString()} of {channels.length.toLocaleString()}
              </p>
            </div>
          )}

          <p className="text-[11px] text-[var(--text-muted)]">
            A channel you uploaded before is updated, not doubled. Channels already added to a set stay there.
          </p>
          {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
        </div>

        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!channels || saving}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: GREEN }}
          >
            {saving ? 'Saving…' : channels ? `Upload ${channels.length.toLocaleString()} channels` : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}
