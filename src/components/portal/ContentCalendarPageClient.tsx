'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ClientContentCalendarItem } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChevronLeft,
  faChevronRight,
  faXmark,
  faArrowUpRightFromSquare,
  faDownload,
  faCloudArrowUp,
  faCopy,
  faCheckCircle,
  faPlus,
  faPenToSquare,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import {
  faYoutube,
  faInstagram,
  faTiktok,
  faLinkedin,
  faXTwitter,
} from '@fortawesome/free-brands-svg-icons';
import CalendarItemModal from './CalendarItemModal';

interface ContentCalendarPageClientProps {
  initialContent: ClientContentCalendarItem[];
  companyName?: string;
  clientId?: string;
  canManage?: boolean;
  onAddPost?: (item: Partial<ClientContentCalendarItem>) => Promise<void>;
  onEditPost?: (item: Partial<ClientContentCalendarItem>) => Promise<void>;
  onDeletePost?: (itemId: string) => Promise<void>;
}

export default function ContentCalendarPageClient({
  initialContent,
  canManage = false,
  onAddPost,
  onEditPost,
  onDeletePost,
}: ContentCalendarPageClientProps) {
  const router = useRouter();
  const [contentItems, setContentItems] = useState<ClientContentCalendarItem[]>(initialContent);
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [activeItem, setActiveItem] = useState<ClientContentCalendarItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ClientContentCalendarItem | null>(null);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ClientContentCalendarItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDeletePost = async (itemId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to remove this scheduled post?')) return;
    if (onDeletePost) {
      await onDeletePost(itemId);
    }
    setContentItems((prev) => prev.filter((i) => i.id !== itemId));
    if (activeItem?.id === itemId) {
      setActiveItem(null);
    }
  };

  const handleSaveModal = async (data: Partial<ClientContentCalendarItem>) => {
    if (editingItem && onEditPost) {
      await onEditPost(data);
      setContentItems((prev) =>
        prev.map((i) => (i.id === editingItem.id ? ({ ...i, ...data } as ClientContentCalendarItem) : i))
      );
    } else if (onAddPost) {
      await onAddPost(data);
      const newItem: ClientContentCalendarItem = {
        id: data.id || `cal-${Date.now()}`,
        title: data.title || '',
        platform: data.platform || 'YouTube',
        contentType: data.contentType || 'YouTube Long-Form',
        publishDate: data.publishDate || new Date().toISOString().slice(0, 10),
        publishTime: data.publishTime || '18:00',
        status: data.status || 'draft',
        caption: data.caption || '',
        hashtags: data.hashtags || [],
        downloadUrl: data.downloadUrl || '',
      };
      setContentItems((prev) => [newItem, ...prev]);
    }
  };

  const handleCopyText = (key: string, text: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const getPlatformMeta = (platform: string) => {
    const p = platform.toLowerCase();
    switch (p) {
      case 'youtube':
        return {
          label: 'YouTube',
          icon: faYoutube,
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.1)',
          border: 'rgba(239, 68, 68, 0.25)',
        };
      case 'instagram':
        return {
          label: 'Instagram',
          icon: faInstagram,
          color: '#ec4899',
          bg: 'rgba(236, 72, 153, 0.1)',
          border: 'rgba(236, 72, 153, 0.25)',
        };
      case 'tiktok':
        return {
          label: 'TikTok',
          icon: faTiktok,
          color: '#06b6d4',
          bg: 'rgba(6, 182, 212, 0.1)',
          border: 'rgba(6, 182, 212, 0.25)',
        };
      case 'linkedin':
        return {
          label: 'LinkedIn',
          icon: faLinkedin,
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.1)',
          border: 'rgba(2, 132, 199, 0.25)',
        };
      case 'x':
      case 'twitter':
        return {
          label: 'X / Twitter',
          icon: faXTwitter,
          color: '#71717a',
          bg: 'rgba(113, 113, 122, 0.1)',
          border: 'rgba(113, 113, 122, 0.25)',
        };
      default:
        return {
          label: platform,
          icon: faCloudArrowUp,
          color: 'var(--color-primary)',
          bg: 'var(--color-primary-subtle)',
          border: 'var(--color-primary)',
        };
    }
  };

  const getStatusBadge = (status: ClientContentCalendarItem['status']) => {
    switch (status) {
      case 'ready_to_upload':
        return { label: 'Ready to Upload', bg: 'bg-emerald-500/10', text: 'text-emerald-600 border-emerald-500/20' };
      case 'uploaded':
        return { label: 'Published / Uploaded', bg: 'bg-blue-500/10', text: 'text-blue-600 border-blue-500/20' };
      case 'scheduled':
        return { label: 'Scheduled', bg: 'bg-purple-500/10', text: 'text-purple-600 border-purple-500/20' };
      default:
        return { label: 'Draft', bg: 'bg-stone-500/10', text: 'text-stone-500 border-stone-500/20' };
    }
  };

  const filteredItems = contentItems;

  const monthDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const startingDayOfWeek = firstDayOfMonth.getDay();
    const startDate = new Date(year, month, 1 - startingDayOfWeek);

    const cells: {
      date: Date;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      isWeekend: boolean;
      dateString: string;
    }[] = [];

    const todayDate = new Date();

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const isCurrentMonth = cellDate.getMonth() === month;
      const isToday =
        cellDate.getDate() === todayDate.getDate() &&
        cellDate.getMonth() === todayDate.getMonth() &&
        cellDate.getFullYear() === todayDate.getFullYear();
      const isSelected =
        cellDate.getDate() === selectedDate.getDate() &&
        cellDate.getMonth() === selectedDate.getMonth() &&
        cellDate.getFullYear() === selectedDate.getFullYear();
      const dayOfWeek = cellDate.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      const dateString = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, '0')}-${String(
        cellDate.getDate()
      ).padStart(2, '0')}`;

      cells.push({
        date: cellDate,
        isCurrentMonth,
        isToday,
        isSelected,
        isWeekend,
        dateString,
      });
    }

    return cells;
  }, [currentDate, selectedDate]);

  const monthName = currentDate.toLocaleString('default', { month: 'long' });
  const yearNumber = currentDate.getFullYear();
  const weekDayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const selectedDateString = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(selectedDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="w-full h-full flex flex-col space-y-4">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        {/* Month Steppers with Today / Back to Current Month on the Left */}
        <div className="flex items-center gap-2">
          {/* Back to Month / Today button beside the left side of the month change button */}
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              setCurrentDate(d);
              setSelectedDate(d);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Back to current month"
          >
            Today
          </button>

          <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => {
                setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
              }}
              className="p-1.5 px-2 hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-l-xl"
              title="Previous Month"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-3 h-3" />
            </button>

            <span className="px-3 text-xs font-bold font-mono text-[var(--text-primary)]">
              {`${monthName} ${yearNumber}`}
            </span>

            <button
              type="button"
              onClick={() => {
                setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
              }}
              className="p-1.5 px-2 hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-r-xl"
              title="Next Month"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {canManage && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ml-1"
            >
              <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
              <span>Schedule Post</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Calendar Views Shell - Month Calendar Only */}
      <div className="flex-1 flex flex-col min-h-[580px] rounded-2xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)] shadow-xs">
        <div className="flex-1 flex flex-col min-h-0">
          {/* Week Headers */}
          <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
            {weekDayHeaders.map((dayName, idx) => (
              <div
                key={dayName}
                className={`py-2 px-3 text-center text-xs font-bold tracking-wide uppercase ${
                  idx === 0 || idx === 6 ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* 6x7 Month Grid */}
          <div className="flex-1 grid grid-cols-7 grid-rows-6 divide-x divide-y divide-[var(--border-subtle)]">
            {monthDays.map((cell) => {
              const dayItems = filteredItems.filter((e) => e.publishDate === cell.dateString);

              return (
                <div
                  key={cell.dateString}
                  className={`min-h-[92px] p-1.5 flex flex-col justify-between transition-colors select-none relative group ${
                    cell.isWeekend ? 'bg-[var(--bg-subtle)]/30' : 'bg-[var(--bg-surface)]'
                  } ${
                    cell.isSelected ? 'ring-1 ring-inset ring-[var(--color-primary)]' : ''
                  } hover:bg-[var(--bg-surface-hover)]/70`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-semibold ${
                        cell.isToday
                          ? 'bg-[var(--color-primary)] text-white font-bold shadow-xs'
                          : cell.isCurrentMonth
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] opacity-40'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>

                    {dayItems.length > 0 && (
                      <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.2 rounded">
                        {dayItems.length} upload{dayItems.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  {/* Upload item pills */}
                  <div className="flex-1 mt-1 space-y-1 overflow-hidden">
                    {dayItems.slice(0, 2).map((item) => {
                      const meta = getPlatformMeta(item.platform);
                      return (
                        <div
                          key={item.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveItem(item);
                          }}
                          className="px-1.5 py-0.5 rounded text-[11px] font-medium truncate flex items-center gap-1.5 border transition-transform hover:scale-[1.02] cursor-pointer"
                          style={{
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                            color: meta.color,
                          }}
                        >
                          <FontAwesomeIcon icon={meta.icon} className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{item.title}</span>
                        </div>
                      );
                    })}

                    {dayItems.length > 2 && (
                      <div className="text-[10px] font-bold text-[var(--color-primary)] px-1">
                        +{dayItems.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Deliverable Inspection & Upload Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: getPlatformMeta(activeItem.platform).bg,
                      color: getPlatformMeta(activeItem.platform).color,
                    }}
                  >
                    <FontAwesomeIcon icon={getPlatformMeta(activeItem.platform).icon} className="w-2.5 h-2.5" />
                    {getPlatformMeta(activeItem.platform).label}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(activeItem.status).bg} ${getStatusBadge(activeItem.status).text}`}>
                    {getStatusBadge(activeItem.status).label}
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-[var(--text-primary)]">
                  {activeItem.title}
                </h3>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        const itemToEdit = activeItem;
                        setActiveItem(null);
                        handleOpenEdit(itemToEdit, e);
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                      title="Edit Post"
                    >
                      <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        const idToDelete = activeItem.id;
                        handleDeletePost(idToDelete, e);
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Delete Post"
                    >
                      <FontAwesomeIcon icon={faTrash} className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                >
                  <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Publishing Metadata Box */}
            <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Publish Date:</span>
                <span className="font-bold text-[var(--text-primary)] font-mono">
                  {activeItem.publishDate} at {activeItem.publishTime || '18:00'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Content Pillar:</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeItem.contentType}
                </span>
              </div>
              {activeItem.project && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Project Campaign:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {activeItem.project}
                  </span>
                </div>
              )}
            </div>

            {/* Caption & Post Copy */}
            {activeItem.caption && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Caption / Description
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('caption', activeItem.caption || '')}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <FontAwesomeIcon
                      icon={copiedKey === 'caption' ? faCheckCircle : faCopy}
                      className={`w-2.5 h-2.5 ${copiedKey === 'caption' ? 'text-emerald-500' : ''}`}
                    />
                    <span>{copiedKey === 'caption' ? 'Copied' : 'Copy Caption'}</span>
                  </button>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed select-all">
                  {activeItem.caption}
                </div>
              </div>
            )}

            {/* Hashtags */}
            {activeItem.hashtags && activeItem.hashtags.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Hashtags & Tags
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('tags', (activeItem.hashtags || []).join(' '))}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <FontAwesomeIcon
                      icon={copiedKey === 'tags' ? faCheckCircle : faCopy}
                      className={`w-2.5 h-2.5 ${copiedKey === 'tags' ? 'text-emerald-500' : ''}`}
                    />
                    <span>{copiedKey === 'tags' ? 'Copied' : 'Copy Tags'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeItem.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-subtle)] text-[var(--color-primary)] font-semibold border border-[var(--border-subtle)]"
                    >
                      {tag.startsWith('#') ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Associated Master Deliverable File Link */}
            {activeItem.fileId && (
              <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {activeItem.fileName || 'Master Production File'}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] font-mono">
                    {activeItem.fileSize || 'Ready for download'}
                  </p>
                </div>
                {activeItem.downloadUrl && (
                  <a
                    href={activeItem.downloadUrl}
                    download
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-surface)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <FontAwesomeIcon icon={faDownload} className="w-3 h-3" />
                    <span>Download</span>
                  </a>
                )}
              </div>
            )}

            {/* Direct Routing Action Button */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeItem.fileId) {
                    router.push(`/portal/files?fileId=${activeItem.fileId}`);
                  } else {
                    router.push('/portal/files');
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-3 h-3" />
                <span>Go to Deliverable & Files Page</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Item Modal */}
      <CalendarItemModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveModal}
        initialItem={editingItem}
        defaultDate={selectedDateString}
      />
    </div>
  );
}
