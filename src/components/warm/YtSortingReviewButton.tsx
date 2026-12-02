'use client';

import React, { useEffect, useRef, useState } from 'react';

/** Claude's mark (the orange spark), drawn inline. */
export function ClaudeMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="#D97757">
        {Array.from({ length: 12 }).map((_, i) => (
          <rect key={i} x="11" y="1.5" width="2" height="9" rx="1" transform={`rotate(${i * 30} 12 12)`} />
        ))}
      </g>
    </svg>
  );
}

interface Props {
  listName: string;
  listId: string;
  /** The page Claude should open (Warm, or a Warm Leads list). */
  path: string;
  tiers: string[];
  unrated: number;
  /** For other Claude jobs (e.g. writing Outbox emails): the button text, the prompt, and the one-line note. */
  label?: string;
  promptText?: string;
  note?: string;
}

/**
 * "YT Sorting Review": writes the prompt for this set and copies it, ready to paste into Claude in Chrome.
 * The prompt starts the yt-sorting-review skill, which rates every channel and saves notes and Prime POC here.
 * Chrome does not let a page open an extension or type into it, so opening Claude and pasting stay with you.
 */
export default function YtSortingReviewButton({ listName, listId, path, tiers, unrated, label = 'YT Sorting Review', promptText, note }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const tierText = tiers.length ? `, tier${tiers.length > 1 ? 's' : ''} ${tiers.join(', ')}` : ', all tiers';
  const prompt =
    promptText ||
    `run YT sorting review on the AmpHQ Warm set "${listName}" (set id ${listId})${tierText}, ` +
    `${unrated} unrated lead${unrated === 1 ? '' : 's'}. AmpHQ is open at ${typeof window === 'undefined' ? '' : window.location.origin}${path}.`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const t = box.current?.querySelector('textarea');
      if (t) {
        t.focus();
        t.select();
        document.execCommand('copy');
      }
    }
    setCopied(true);
  };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(copy, 0);
    const onDoc = (e: KeyboardEvent | MouseEvent) => {
      if ((e as KeyboardEvent).key === 'Escape' || (e.type === 'mousedown' && box.current && !box.current.contains(e.target as Node))) {
        setOpen(false);
        setCopied(false);
      }
    };
    document.addEventListener('keydown', onDoc);
    document.addEventListener('mousedown', onDoc);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onDoc);
      document.removeEventListener('mousedown', onDoc);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <span className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Copy the prompt for this set, then paste it into Claude in Chrome"
        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] font-medium cursor-pointer hover:brightness-[0.98] active:scale-[0.98]"
        style={{ backgroundColor: 'rgba(217,119,87,0.1)', borderColor: 'rgba(217,119,87,0.35)', color: '#b4532a' }}
      >
        <ClaudeMark /> {label}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={`Start ${label} in Claude`}
          className="absolute right-0 top-11 z-[200] w-[380px] rounded-[12px] border shadow-xl p-3.5 text-[12.5px] text-[var(--text-secondary)] animate-in fade-in zoom-in-95 duration-100 origin-top-right"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <ClaudeMark size={16} />
            <b className="text-[var(--text-primary)]">Start in Claude</b>
            <span className="ml-auto text-[11.5px] font-semibold" style={{ color: copied ? '#1d9e75' : 'var(--text-muted)' }}>
              {copied ? 'Copied' : 'Copying…'}
            </span>
          </div>
          <textarea
            readOnly
            value={prompt}
            rows={4}
            onFocus={(e) => e.target.select()}
            aria-label="Prompt"
            className="w-full rounded-[8px] border p-2 text-[12px] resize-none bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <ol className="list-decimal ml-4 mt-2 space-y-0.5">
            <li>Open Claude in Chrome: click its icon in the toolbar, or press your shortcut for it.</li>
            <li>
              Paste with <kbd>Ctrl</kbd> + <kbd>V</kbd> and press <kbd>Enter</kbd>.
            </li>
          </ol>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">{note || 'Claude rates each channel and saves notes and Prime POC here.'}</span>
            <button type="button" onClick={copy} className="h-7 px-2.5 rounded-[7px] text-[12px] cursor-pointer hover:bg-[var(--bg-surface-hover)]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              Copy again
            </button>
          </div>
        </div>
      )}
    </span>
  );
}
