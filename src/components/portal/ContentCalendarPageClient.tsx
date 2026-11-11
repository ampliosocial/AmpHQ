'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ClientContentCalendarItem } from '@/types/portal';
import CalendarItemModal from './CalendarItemModal';
import { PlatformIcon } from '@/components/icons/BrandIcons';
import { notify } from '@/components/ui/SaveToast';
import ConfirmationModal from './ConfirmationModal';
import {
  SFIcon,
  sfChevronLeft,
  sfChevronRight,
  sfPlus,
  sfPencil,
  sfTrash,
  sfXmark,
  sfDocOnDoc,
  sfCheckmark,
  sfArrowDownToLine,
  sfArrowUpRight,
} from '@/components/icons';

interface ContentCalendarPageClientProps {
  initialContent: ClientContentCalendarItem[];
  companyName?: string;
  clientId?: string;
  canManage?: boolean;
  availableFiles?: import('@/types/portal').ClientFileItem[];
  onAddPost?: (item: Partial<ClientContentCalendarItem>) => Promise<{ success: boolean; item?: ClientContentCalendarItem } | void>;
  onEditPost?: (item: Partial<ClientContentCalendarItem>) => Promise<{ success: boolean; item?: ClientContentCalendarItem } | void>;
  onDeletePost?: (itemId: string) => Promise<{ success: boolean; error?: string } | void>;
}

export default function ContentCalendarPageClient({
  initialContent,
  clientId,
  canManage = false,
  availableFiles = [],
  onAddPost,
  onEditPost,
  onDeletePost,
}: ContentCalendarPageClientProps) {
  const router = useRouter();
  const [prevInitial, setPrevInitial] = useState(initialContent);
  const [contentItems, setContentItems] = useState<ClientContentCalendarItem[]>(initialContent);

  if (initialContent !== prevInitial) {
    setPrevInitial(initialContent);
    setContentItems(initialContent);
  }
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<'month' | 'day'>('month');
  const [modalDefaultTime, setModalDefaultTime] = useState<string>(''); // empty: the form suggests a time (next hour for today)
  const [activeItem, setActiveItem] = useState<ClientContentCalendarItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Drag and drop states
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [dragOverHour, setDragOverHour] = useState<number | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000); // refresh every 30s
    return () => clearInterval(timer);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ClientContentCalendarItem | null>(null);
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const currentHourRef = useRef<HTMLDivElement | null>(null);
  const dayTimelineRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to current time frame when entering day view
  useEffect(() => {
    if (viewMode === 'day') {
      const isToday =
        selectedDate.getFullYear() === now.getFullYear() &&
        selectedDate.getMonth() === now.getMonth() &&
        selectedDate.getDate() === now.getDate();

      const timer = setTimeout(() => {
        if (isToday && currentHourRef.current) {
          currentHourRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (dayTimelineRef.current) {
          // If viewing another day, scroll to 09:00 AM (business hours) rather than midnight 00:00
          dayTimelineRef.current.scrollTo({ top: 9 * 76, behavior: 'smooth' });
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [viewMode, selectedDate, now]);

  // Handle Drag & Drop move
  const handleItemDropOnDay = async (targetDateString: string) => {
    if (!draggedItemId) return;
    const item = contentItems.find((i) => i.id === draggedItemId);
    if (!item || item.publishDate === targetDateString) {
      setDraggedItemId(null);
      setDragOverDate(null);
      return;
    }

    const updated = { ...item, publishDate: targetDateString };
    setContentItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    setDraggedItemId(null);
    setDragOverDate(null);

    if (onEditPost) {
      const res: unknown = await onEditPost(updated);
      const failed = res && typeof res === 'object' && 'success' in res && (res as { success: boolean }).success === false;
      notify(failed ? (res as { error?: string }).error || 'Could not move the post.' : 'Post moved', failed ? 'error' : 'success');
    }
  };

  const handleItemDropOnHour = async (targetHour: number) => {
    if (!draggedItemId) return;
    const item = contentItems.find((i) => i.id === draggedItemId);
    const targetHourStr = `${String(targetHour).padStart(2, '0')}:00`;
    if (!item || item.publishTime === targetHourStr) {
      setDraggedItemId(null);
      setDragOverHour(null);
      return;
    }

    const updated = { ...item, publishTime: targetHourStr };
    setContentItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    setDraggedItemId(null);
    setDragOverHour(null);

    if (onEditPost) {
      const res: unknown = await onEditPost(updated);
      const failed = res && typeof res === 'object' && 'success' in res && (res as { success: boolean }).success === false;
      notify(failed ? (res as { error?: string }).error || 'Could not move the post.' : 'Post moved', failed ? 'error' : 'success');
    }
  };

  const handleOpenAdd = (targetDate?: Date, targetTime?: string) => {
    if (targetDate) {
      setSelectedDate(targetDate);
    }
    if (targetTime) {
      setModalDefaultTime(targetTime);
    } else {
      setModalDefaultTime('');
    }
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenDayView = (date: Date) => {
    setSelectedDate(date);
    setViewMode('day');
  };

  const handleOpenEdit = (item: ClientContentCalendarItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDeletePost = (itemId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setPostToDelete(itemId);
  };

  const confirmDeletePost = async () => {
    if (!postToDelete) return;
    const id = postToDelete;
    if (onDeletePost) {
      const delRes: unknown = await onDeletePost(id);
      if (delRes && typeof delRes === 'object' && 'success' in delRes && (delRes as { success: boolean }).success === false) {
        notify((delRes as { error?: string }).error || 'Could not delete. Please try again.', 'error');
        setPostToDelete(null);
        return;
      }
    }
    notify('Post deleted');
    setContentItems((prev) => prev.filter((i) => i.id !== id));
    if (activeItem?.id === id) {
      setActiveItem(null);
    }
    setPostToDelete(null);
  };

  const handleSaveModal = async (data: Partial<ClientContentCalendarItem>) => {
    // A failed save throws, so the form stays open and shows the reason
    const failure = (res: unknown) =>
      res && typeof res === 'object' && 'success' in res && (res as { success: boolean }).success === false
        ? new Error((res as { error?: string }).error || 'Could not save. Please try again.')
        : null;

    if (editingItem && onEditPost) {
      const editRes = await onEditPost(data);
      const editErr = failure(editRes);
      if (editErr) throw editErr;
      notify('Post saved');
      setContentItems((prev) =>
        prev.map((i) => (i.id === editingItem.id ? ({ ...i, ...data } as ClientContentCalendarItem) : i))
      );
    } else if (onAddPost) {
      const res = await onAddPost(data);
      const addErr = failure(res);
      if (addErr) throw addErr;
      notify('Post scheduled');
      const realItem = res && typeof res === 'object' && 'item' in res && res.item ? res.item : null;
      const newItem: ClientContentCalendarItem = realItem || {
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
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.1)',
          border: 'rgba(239, 68, 68, 0.25)',
        };
      case 'instagram':
        return {
          label: 'Instagram',
          color: '#ec4899',
          bg: 'rgba(236, 72, 153, 0.1)',
          border: 'rgba(236, 72, 153, 0.25)',
        };
      case 'tiktok':
        return {
          label: 'TikTok',
          color: '#06b6d4',
          bg: 'rgba(6, 182, 212, 0.1)',
          border: 'rgba(6, 182, 212, 0.25)',
        };
      case 'linkedin':
        return {
          label: 'LinkedIn',
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.1)',
          border: 'rgba(2, 132, 199, 0.25)',
        };
      case 'x':
      case 'twitter':
        return {
          label: 'X / Twitter',
          color: '#71717a',
          bg: 'rgba(113, 113, 122, 0.1)',
          border: 'rgba(113, 113, 122, 0.25)',
        };
      default:
        return {
          label: platform,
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
      isNextMonth: boolean;
      isPrevMonth: boolean;
      isToday: boolean;
      isPast: boolean;
      isSelected: boolean;
      isWeekend: boolean;
      dateString: string;
    }[] = [];

    const todayDate = new Date();

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const isCurrentMonth = cellDate.getMonth() === month;
      const isNextMonth = cellDate > new Date(year, month + 1, 0);
      const isPrevMonth = cellDate < firstDayOfMonth;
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

      const todayMidnight = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
      const cellMidnight = new Date(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate());
      const isPast = cellMidnight < todayMidnight;

      cells.push({
        date: cellDate,
        isCurrentMonth,
        isNextMonth,
        isPrevMonth,
        isToday,
        isPast,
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
        {/* Navigation Steppers & View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'day' ? (
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" />
              <span>Back to Month</span>
            </button>
          ) : (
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
          )}

          <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'day') {
                  const prevDay = new Date(selectedDate);
                  prevDay.setDate(prevDay.getDate() - 1);
                  setSelectedDate(prevDay);
                  setCurrentDate(new Date(prevDay.getFullYear(), prevDay.getMonth(), 1));
                } else {
                  setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
                }
              }}
              className="p-1.5 px-2 hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-l-xl"
              title={viewMode === 'day' ? 'Previous Day' : 'Previous Month'}
            >
              <SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" />
            </button>

            <span className="px-3 text-xs font-bold font-mono text-[var(--text-primary)]">
              {viewMode === 'day'
                ? selectedDate.toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : `${monthName} ${yearNumber}`}
            </span>

            <button
              type="button"
              onClick={() => {
                if (viewMode === 'day') {
                  const nextDay = new Date(selectedDate);
                  nextDay.setDate(nextDay.getDate() + 1);
                  setSelectedDate(nextDay);
                  setCurrentDate(new Date(nextDay.getFullYear(), nextDay.getMonth(), 1));
                } else {
                  setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
                }
              }}
              className="p-1.5 px-2 hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer rounded-r-xl"
              title={viewMode === 'day' ? 'Next Day' : 'Next Month'}
            >
              <SFIcon icon={sfChevronRight} className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: View Switcher & Primary Schedule Button (Internal Team Only) */}
        <div className="flex items-center gap-2">
          {/* View mode toggle (Month vs Day) */}
          <div className="flex items-center p-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-[var(--color-primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-[var(--color-primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Day
            </button>
          </div>

          {/* Schedule Post Button - Only visible for internal management team */}
          {canManage && (
            <button
              type="button"
              onClick={() => handleOpenAdd()}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Schedule a new post"
            >
              <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
              <span>Schedule Post</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Calendar Views Shell */}
      {viewMode === 'month' ? (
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
                    onClick={() => {
                      if (cell.isCurrentMonth) {
                        handleOpenDayView(cell.date);
                      } else {
                        setSelectedDate(cell.date);
                      }
                    }}
                    onDoubleClick={() => {
                      if (canManage && cell.isCurrentMonth && !cell.isPast) {
                        handleOpenAdd(cell.date);
                      }
                    }}
                    onDragOver={(e) => {
                      if (canManage && cell.isCurrentMonth && !cell.isPast) {
                        e.preventDefault();
                        setDragOverDate(cell.dateString);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverDate === cell.dateString) setDragOverDate(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (canManage && cell.isCurrentMonth && !cell.isPast) {
                        handleItemDropOnDay(cell.dateString);
                      }
                    }}
                    className={`min-h-[96px] p-2 flex flex-col justify-between transition-all select-none relative group ${
                      cell.isCurrentMonth ? 'cursor-pointer' : 'cursor-default opacity-60'
                    } ${
                      dragOverDate === cell.dateString
                        ? 'bg-[var(--color-primary)]/15 ring-2 ring-dashed ring-[var(--color-primary)]'
                        : cell.isToday
                        ? 'bg-[var(--color-primary)]/8 ring-2 ring-inset ring-[var(--color-primary)] font-semibold shadow-xs'
                        : cell.isSelected
                        ? 'bg-[var(--color-primary)]/5 ring-1 ring-inset ring-[var(--color-primary)]/80'
                        : cell.isPast
                        ? 'bg-[var(--bg-subtle)]/50 opacity-70'
                        : cell.isWeekend
                        ? 'bg-[var(--bg-subtle)]/35'
                        : 'bg-[var(--bg-surface)]'
                    } hover:bg-[var(--bg-surface-hover)]`}
                    title={
                      cell.isPast
                        ? 'Past day (View only)'
                        : cell.isNextMonth
                        ? 'Go to the next month to add content plans'
                        : cell.isPrevMonth
                        ? 'Go to the previous month to add content plans'
                        : 'Click to open 24-hour day timeline'
                    }
                  >
                    {/* Floating Tooltip for Next / Prev Month Hover */}
                    {!cell.isCurrentMonth && (
                      <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-900/95 text-white text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl whitespace-nowrap border border-white/10">
                        {cell.isNextMonth
                          ? 'Go to the next month to add tasks'
                          : 'Go to the previous month to add tasks'}
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center text-xs transition-transform ${
                            cell.isToday
                              ? 'bg-[var(--color-primary)] text-white font-extrabold shadow-sm scale-105'
                              : cell.isSelected
                              ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-bold'
                              : cell.isCurrentMonth
                              ? 'text-[var(--text-primary)] font-medium group-hover:text-[var(--color-primary)]'
                              : 'text-[var(--text-muted)] opacity-40 font-normal'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>

                        {cell.isToday && (
                          <span className="text-[10px] font-bold tracking-wider uppercase text-[var(--color-primary)] bg-[var(--color-primary)]/15 px-1.5 py-0.5 rounded-md leading-none shadow-2xs">
                            Today
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {dayItems.length > 0 && (
                          <span className="text-[10px] font-mono font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                            {dayItems.length} upload{dayItems.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Upload item pills with dotted grip pattern */}
                    <div className="flex-1 mt-1 space-y-1 overflow-hidden">
                      {dayItems.slice(0, 2).map((item) => {
                        const meta = getPlatformMeta(item.platform);
                        const isDragging = draggedItemId === item.id;
                        return (
                          <div
                            key={item.id}
                            draggable={canManage}
                            onDragStart={(e) => {
                              if (!canManage) return;
                              setDraggedItemId(item.id);
                              e.dataTransfer.setData('text/plain', item.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedItemId(null);
                              setDragOverDate(null);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveItem(item);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[11px] font-medium truncate flex items-center gap-1.5 border transition-all ${
                              isDragging ? 'opacity-40 scale-95' : 'hover:scale-[1.02]'
                            } ${canManage ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                            style={{
                              backgroundColor: meta.bg,
                              borderColor: meta.border,
                              color: meta.color,
                            }}
                          >
                            <PlatformIcon platform={item.platform} className="w-3.5 h-3.5" />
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
      ) : (
        /* 24-Hour Day Timeline Calendar View */
        <div className="flex-1 flex flex-col min-h-[600px] rounded-2xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)] shadow-xs">
          {/* Day View Sub-Header */}
          <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {selectedDate.toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                24-Hour Schedule Timeline
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                {filteredItems.filter((e) => e.publishDate === selectedDateString).length} scheduled items
              </span>
            </div>
          </div>

          {/* 24-Hour Scrollable Vertical Grid with Current Time Indicator & Past Greyed Out */}
          <div
            ref={dayTimelineRef}
            className="flex-1 overflow-y-auto relative divide-y divide-[var(--border-subtle)]"
          >
            {Array.from({ length: 24 }).map((_, hour) => {
              const hourStr = String(hour).padStart(2, '0');
              const period = hour >= 12 ? 'PM' : 'AM';
              const displayHour = hour % 12 === 0 ? 12 : hour % 12;
              const displayLabel = `${displayHour}:00 ${period}`;

              // Check if this hour is in the past
              const isSelectedDayToday =
                selectedDate.getFullYear() === now.getFullYear() &&
                selectedDate.getMonth() === now.getMonth() &&
                selectedDate.getDate() === now.getDate();

              const isPastDay =
                selectedDate <
                new Date(now.getFullYear(), now.getMonth(), now.getDate());

              const isPastHour =
                isPastDay || (isSelectedDayToday && hour < now.getHours());

              const isCurrentHour =
                isSelectedDayToday && hour === now.getHours();

              // Items matching this date and hour
              const hourItems = filteredItems.filter((item) => {
                if (item.publishDate !== selectedDateString) return false;
                const itemTime = item.publishTime || '12:00';
                const itemHour = parseInt(itemTime.split(':')[0], 10);
                return itemHour === hour;
              });

              const minuteProgressPercent = (now.getMinutes() / 60) * 100;
              const formattedCurrentTime = now.toLocaleTimeString(undefined, {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              });

              return (
                <div
                  key={hour}
                  ref={isCurrentHour ? currentHourRef : undefined}
                  className={`group flex min-h-[76px] transition-colors relative ${
                    isPastHour
                      ? 'bg-[var(--bg-subtle)]/60 opacity-60 hover:opacity-85'
                      : isCurrentHour
                      ? 'bg-[var(--color-primary)]/4'
                      : 'bg-[var(--bg-surface)]'
                  } hover:bg-[var(--bg-surface-hover)]`}
                >
                  {/* Real-time Indicator Bar precisely inside Current Hour Slot */}
                  {isCurrentHour && (
                    <div
                      className="absolute left-0 right-0 z-30 pointer-events-none flex items-center -translate-y-1/2"
                      style={{ top: `${minuteProgressPercent}%` }}
                    >
                      {/* Left time badge */}
                      <div className="w-24 shrink-0 flex justify-end pr-2">
                        <span className="bg-rose-500 text-white text-[10px] font-bold font-mono px-1.5 py-0.5 rounded shadow-sm">
                          {formattedCurrentTime}
                        </span>
                      </div>
                      {/* Red line with dot */}
                      <div className="flex-1 flex items-center relative">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20 shadow-xs -ml-1 shrink-0" />
                        <div className="flex-1 h-[2px] bg-rose-500 shadow-sm" />
                      </div>
                    </div>
                  )}
                  {/* Hour Gutter */}
                  <div
                    className={`w-24 shrink-0 p-3 border-r border-[var(--border-subtle)] flex flex-col justify-between ${
                      isPastHour
                        ? 'bg-[var(--bg-subtle)]/75 text-[var(--text-muted)]'
                        : isCurrentHour
                        ? 'bg-[var(--color-primary)]/8 text-[var(--color-primary)] font-bold'
                        : 'bg-[var(--bg-subtle)]/40 text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="text-xs font-mono font-bold">
                      {displayLabel}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {hourStr}:00
                    </span>
                  </div>

                  {/* Hour Timeline Content Area with Drop Target */}
                  <div
                    onDragOver={(e) => {
                      if (canManage && !isPastHour) {
                        e.preventDefault();
                        setDragOverHour(hour);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverHour === hour) setDragOverHour(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (canManage && !isPastHour) {
                        handleItemDropOnHour(hour);
                      }
                    }}
                    onClick={() => {
                      if (canManage && !isPastHour) {
                        handleOpenAdd(selectedDate, `${hourStr}:00`);
                      }
                    }}
                    className={`flex-1 p-3 flex flex-wrap items-center gap-2.5 relative transition-colors ${
                      isPastHour ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      dragOverHour === hour ? 'bg-[var(--color-primary)]/10 ring-2 ring-dashed ring-[var(--color-primary)] inset-0' : ''
                    }`}
                  >
                    {hourItems.map((item) => {
                      const meta = getPlatformMeta(item.platform);
                      const isDragging = draggedItemId === item.id;
                      return (
                        <div
                          key={item.id}
                          draggable={canManage}
                          onDragStart={(e) => {
                            if (!canManage) return;
                            setDraggedItemId(item.id);
                            e.dataTransfer.setData('text/plain', item.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            setDraggedItemId(null);
                            setDragOverHour(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveItem(item);
                          }}
                          className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 transition-all shadow-xs max-w-md ${
                            isDragging ? 'opacity-40 scale-95' : 'hover:scale-[1.01]'
                          } ${canManage ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${
                            isPastHour ? 'saturate-75' : ''
                          }`}
                          style={{
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                            color: meta.color,
                          }}
                        >
                          {/* Dotted pattern grip handle */}
                          {canManage && (
                            <div className="flex items-center text-current opacity-40 hover:opacity-100 pr-0.5">
                              
                            </div>
                          )}
                          
                          <div className="min-w-0">
                            <p className="font-bold text-xs truncate">{item.title}</p>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] opacity-80 font-mono">
                              <span>{item.publishTime || `${hourStr}:00`}</span>
                              <span>•</span>
                              <span>{item.contentType || 'Content'}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {canManage && !isPastHour && (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--border-subtle)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)]/5 select-none transition-colors">
                        <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
                        <span className="font-medium text-xs">Add Task</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Deliverable Inspection & Upload Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: getPlatformMeta(activeItem.platform).bg,
                      color: getPlatformMeta(activeItem.platform).color,
                    }}
                  >
                    <PlatformIcon platform={activeItem.platform} className="w-3.5 h-3.5" />
                    {getPlatformMeta(activeItem.platform).label}
                  </span>
                  {(() => {
                    const statusMeta = getStatusBadge(activeItem.status);
                    return (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${statusMeta.bg} ${statusMeta.text}`}>
                        {statusMeta.label}
                      </span>
                    );
                  })()}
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
                      <SFIcon icon={sfPencil} className="w-3.5 h-3.5" />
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
                      <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                >
                  <SFIcon icon={sfXmark} className="w-4 h-4" />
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
                    <SFIcon icon={copiedKey === 'caption' ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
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
                    <SFIcon icon={copiedKey === 'tags' ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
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
                    <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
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
                  const basePath = clientId ? `/clients/${clientId}/files` : '/portal/files';
                  // Find matched file by ID, file name, or task title
                  const matchedFile = 
                    (activeItem.fileId ? availableFiles.find((f) => f.id === activeItem.fileId) : null) ||
                    (activeItem.fileName ? availableFiles.find((f) => f.name.toLowerCase().trim() === activeItem.fileName?.toLowerCase().trim()) : null) ||
                    (activeItem.title ? availableFiles.find((f) => f.name.toLowerCase().trim() === activeItem.title.toLowerCase().trim() || f.name.toLowerCase().includes(activeItem.title.toLowerCase()) || activeItem.title.toLowerCase().includes(f.name.toLowerCase())) : null) ||
                    (availableFiles.length > 0 ? availableFiles[0] : null);

                  const targetId = matchedFile?.id || activeItem.fileId || activeItem.fileName;
                  if (targetId) {
                    router.push(`${basePath}?fileId=${encodeURIComponent(targetId)}`);
                  } else {
                    router.push(basePath);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <SFIcon icon={sfArrowUpRight} className="w-3.5 h-3.5" />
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
        defaultTime={modalDefaultTime}
        availableFiles={availableFiles}
      />

      {/* Custom Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!postToDelete}
        title="Remove Scheduled Task"
        message="Are you sure you want to remove this scheduled content task? This action cannot be undone."
        confirmLabel="Remove"
        onConfirm={confirmDeletePost}
        onClose={() => setPostToDelete(null)}
      />
    </div>
  );
}
