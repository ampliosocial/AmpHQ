'use client';

import React, { useEffect, useState } from 'react';
import { SFIcon, sfXmark } from '@/components/icons';
import { pasteWarmResearchAction } from '@/actions/warm';
import type { PastePreviewRow } from '@/lib/warm/shared';

const EXAMPLE = 'website\tnotes\tprime_poc\trating\nbrightline.com\t58 min episodes, no Shorts yet. Pitch 5 clips per episode.\tMaya Ortiz – Founder\tGood';
const RESULT: Record<string, { label: string; bg: string; fg: string }> = {
  update: { label: 'Will update', bg: 'rgba(29,158,117,0.12)', fg: '#0f6e56' },
  same: { label: 'Nothing new', bg: 'var(--bg-subtle)', fg: 'var(--text-secondary)' },
  no_match: { label: 'Not in this list', bg: 'rgba(239,159,39,0.15)', fg: '#854f0b' },
};
const FIELD: Record<string, string> = { notes: 'Notes', prime_poc: 'POC', rating: 'Rating' };

interface Props {
  listId: string;
  listName: string;
  leadCount: number;
  onClose: () => void;
  onSaved: (saved: number) => void;
}

/** Many leads at once: a table pasted from Claude or a sheet, matched to this list by website (or company name). */
export default function PasteResearchModal({ listId, listName, leadCount, onClose, onSaved }: Props) {
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(false);
  const [preview, setPreview] = useState<{ rows: PastePreviewRow[]; counts: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const run = async (apply: boolean) => {
    setBusy(true);
    setErr('');
    const r = await pasteWarmResearchAction(listId, text, replace, apply);
    setBusy(false);
    if (!r.success) return setErr(r.error);
    if (apply) return onSaved(r.saved);
    setPreview({ rows: r.rows, counts: r.counts });
  };
  const n = preview?.counts.update || 0;

  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="paste-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-3xl max-h-[calc(100vh-2rem)] flex flex-col rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <h3 id="paste-title" className="text-sm font-bold text-[var(--color-table-title)]">
            Paste research
          </h3>
          {!busy && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="p-5 space-y-3 overflow-y-auto text-[12.5px] text-[var(--text-secondary)]">
          <p className="rounded-[8px] px-3 py-2" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            One row per company: <b className="text-[var(--text-primary)]">website</b>, <b className="text-[var(--text-primary)]">notes</b>,{' '}
            <b className="text-[var(--text-primary)]">prime_poc</b>, <b className="text-[var(--text-primary)]">rating</b>. Columns from a sheet (tabs) or commas both
            work, with or without a header row. Several POCs go in one cell, separated by &quot;;&quot;.
          </p>
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(null);
            }}
            placeholder={EXAMPLE}
            spellCheck={false}
            aria-label="Research to paste"
            className="w-full h-44 rounded-[10px] border p-3 font-mono text-[12px] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => {
                setReplace(e.target.checked);
                setPreview(null);
              }}
              className="accent-[#1d9e75]"
            />
            Replace what&apos;s already there. When off, only empty fields are filled.
          </label>
          {preview && (
            <div className="rounded-[10px] border overflow-hidden" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full table-fixed border-collapse text-[12px]">
                <colgroup>
                  <col style={{ width: 160 }} />
                  <col />
                  <col style={{ width: 150 }} />
                  <col style={{ width: 64 }} />
                  <col style={{ width: 170 }} />
                </colgroup>
                <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <tr className="text-left text-[11px] text-[var(--text-muted)]">
                    <th className="px-2.5 py-1.5 font-medium">Lead</th>
                    <th className="px-2.5 py-1.5 font-medium">Notes</th>
                    <th className="px-2.5 py-1.5 font-medium">Prime POC</th>
                    <th className="px-2.5 py-1.5 font-medium">Rating</th>
                    <th className="px-2.5 py-1.5 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r, i) => {
                    const m = RESULT[r.result];
                    return (
                      <tr key={i} className="border-t" style={{ borderColor: 'var(--border-subtle)', opacity: r.result === 'no_match' ? 0.6 : 1 }} title={r.warning || ''}>
                        <td className="px-2.5 py-1.5 truncate text-[var(--text-primary)]">{r.company || r.key}</td>
                        <td className="px-2.5 py-1.5 truncate">{r.notes || '—'}</td>
                        <td className="px-2.5 py-1.5 truncate">{r.prime_poc || '—'}</td>
                        <td className="px-2.5 py-1.5">{r.rating ? r.rating[0].toUpperCase() + r.rating.slice(1) : '—'}</td>
                        <td className="px-2.5 py-1.5">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium" style={{ backgroundColor: m.bg, color: m.fg }}>
                            {m.label}
                          </span>
                          {r.result === 'update' && <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">{r.fields.map((f) => FIELD[f]).join(', ')}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
        </div>
        <div className="px-5 py-3.5 border-t flex items-center justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <span className="mr-auto text-[11.5px] text-[var(--text-muted)]">
            {preview ? `${preview.rows.length} rows read · ${n} will be updated` : `Matched against the ${leadCount.toLocaleString()} leads in ${listName}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          {preview ? (
            <button
              type="button"
              disabled={busy || !n}
              onClick={() => run(true)}
              className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#1d9e75' }}
            >
              {busy ? 'Saving…' : `Save ${n} lead${n === 1 ? '' : 's'}`}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={() => run(false)}
              className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#7c5cdb' }}
            >
              {busy ? 'Reading…' : 'Preview'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
