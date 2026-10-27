'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { ClientReviewItem } from '@/types/portal';

import { usePortalCounts } from '@/context/PortalCountsContext';
import ReviewModal from './ReviewModal';
import ConfirmationModal from './ConfirmationModal';
import {
  SFIcon,
  sfCheckmark,
  sfCheckmarkCircleFill,
  sfXmark,
  sfPlus,
  sfPencil,
  sfTrash,
  sfFilm,
  sfVideo,
  sfPhoto,
  sfMicrophone,
  sfArrowUpRight,
  sfTextBubble,
  sfPaperplane,
  sfClock,
  sfPlay,
} from '@/components/icons';

interface ReviewsPageClientProps {
  initialReviews: ClientReviewItem[];
  companyName: string;
  clientId?: string;
  canManage?: boolean;
  isClientView?: boolean;
  onAddReview?: (review: Partial<ClientReviewItem>) => Promise<{ success: boolean; review?: ClientReviewItem; error?: string } | void>;
  onEditReview?: (review: Partial<ClientReviewItem>) => Promise<{ success: boolean; review?: ClientReviewItem; error?: string } | void>;
  onDeleteReview?: (reviewId: string) => Promise<{ success: boolean; error?: string } | void>;
}

interface CommentRow {
  id: string;
  timestamp: string;
  text: string;
}

// Helper to extract Google Drive file ID and convert to preview/direct embed URL
export function getDriveEmbedInfo(url?: string): {
  embedUrl: string;
  isDrive: boolean;
  isEmbeddable: boolean;
  directDownloadUrl?: string;
  thumbnailUrl?: string;
} {
  if (!url || typeof url !== 'string') {
    return { embedUrl: '', isDrive: false, isEmbeddable: false };
  }
  const cleanUrl = url.trim();

  // Match Google Drive file ID:
  // e.g. https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  // e.g. https://drive.google.com/open?id=FILE_ID
  // e.g. https://drive.google.com/uc?id=FILE_ID
  const driveIdMatch =
    cleanUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    cleanUrl.match(/id=([a-zA-Z0-9_-]+)/);

  if (driveIdMatch && driveIdMatch[1]) {
    const fileId = driveIdMatch[1];
    return {
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      isDrive: true,
      isEmbeddable: true,
      directDownloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
      thumbnailUrl: `https://lh3.googleusercontent.com/d/${fileId}=w400`,
    };
  }

  const ytMatch = cleanUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (ytMatch && ytMatch[1]) {
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`,
      isDrive: false,
      isEmbeddable: true,
      thumbnailUrl: `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`,
    };
  }

  const vimeoMatch = cleanUrl.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      isDrive: false,
      isEmbeddable: true,
    };
  }

  // Regular direct video/image URL or fallback
  return {
    embedUrl: cleanUrl,
    isDrive: false,
    isEmbeddable: true,
  };
}

export default function ReviewsPageClient({
  initialReviews,
  companyName,
  clientId,
  canManage = false,
  isClientView,
  onAddReview,
  onEditReview,
  onDeleteReview,
}: ReviewsPageClientProps) {
  const pathname = usePathname();
  // Client portal view allows approving cut.
  // Internal admin team (!isClientView, canManage, or accessed from /clients/*) cannot approve files.
  const isAdminView = canManage || isClientView === false || (pathname ? pathname.startsWith('/clients') : false);
  const allowClientApproval = !isAdminView && isClientView === true;

  const [prevInitial, setPrevInitial] = useState(initialReviews);
  const [reviews, setReviews] = useState<ClientReviewItem[]>(initialReviews);

  if (initialReviews !== prevInitial) {
    setPrevInitial(initialReviews);
    setReviews(initialReviews);
  }

  const [selectedReviewId, setSelectedReviewId] = useState<string>(reviews[0]?.id || '');
  const [activeLinkIndex, setActiveLinkIndex] = useState<number>(0);
  const [commentRows, setCommentRows] = useState<CommentRow[]>([
    { id: '1', timestamp: '', text: '' },
  ]);
  const [actionSuccess, setActionSuccess] = useState('');
  const { setPendingReviewsCount } = usePortalCounts();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ClientReviewItem | null>(null);
  const [reviewToDelete, setReviewToDelete] = useState<string | null>(null);
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [commentIdSeed, setCommentIdSeed] = useState(100);

  const handleOpenAdd = () => {
    setEditingReview(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (review: ClientReviewItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingReview(review);
    setIsModalOpen(true);
  };


  const handleDeleteCut = (reviewId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setReviewToDelete(reviewId);
  };

  const confirmDeleteCut = async () => {
    if (!reviewToDelete) return;
    const reviewId = reviewToDelete;
    if (onDeleteReview) {
      await onDeleteReview(reviewId);
    }
    const remaining = reviews.filter((r) => r.id !== reviewId);
    setReviews(remaining);
    setPendingReviewsCount(remaining.filter((r) => r.status === 'pending_review').length);
    if (selectedReviewId === reviewId) {
      setSelectedReviewId(remaining[0]?.id || '');
      setActiveLinkIndex(0);
    }
    setActionSuccess('Review cut removed.');
    setTimeout(() => setActionSuccess(''), 3000);
    setReviewToDelete(null);
  };

  const handleSaveModal = async (data: Partial<ClientReviewItem>) => {
    if (editingReview && onEditReview) {
      const res = await onEditReview(data);
      const updatedReview = (res && typeof res === 'object' && res.review)
        ? res.review
        : ({ ...editingReview, ...data } as ClientReviewItem);

      const nextReviews = reviews.map((r) => (r.id === editingReview.id ? updatedReview : r));
      setReviews(nextReviews);
      setPendingReviewsCount(nextReviews.filter((r) => r.status === 'pending_review').length);
      setActionSuccess('Review cut updated.');
    } else if (onAddReview) {
      const res = await onAddReview(data);
      const newReview: ClientReviewItem = (res && typeof res === 'object' && res.review)
        ? res.review
        : {
            id: data.id || `rev-${Date.now()}`,
            title: data.title || '',
            version: data.version || 'v1.0',
            project: data.project || 'Active Project',
            submittedDate: data.submittedDate || new Date().toISOString().slice(0, 10),
            duration: data.duration || '',
            status: data.status || 'pending_review',
            videoUrl: data.videoUrl || '',
            thumbnailUrl: data.thumbnailUrl || '',
            deliverableLinks: data.deliverableLinks || [],
            feedbackNotes: [],
          };
      const nextReviews = [newReview, ...reviews.filter((r) => r.id !== newReview.id)];
      setReviews(nextReviews);
      setPendingReviewsCount(nextReviews.filter((r) => r.status === 'pending_review').length);
      setSelectedReviewId(newReview.id);
      setActiveLinkIndex(0);
      setActionSuccess('New review cut added.');
    }
    setTimeout(() => setActionSuccess(''), 3000);
  };

  const activeReview = reviews.find((r) => r.id === selectedReviewId) || reviews[0];

  const handleToggleApprove = async (id: string) => {
    const targetItem = reviews.find((r) => r.id === id);
    const wasApproved = targetItem?.status === 'approved';
    const nextStatus: ClientReviewItem['status'] = wasApproved ? 'pending_review' : 'approved';

    const updated = reviews.map((item) => {
      if (item.id === id) {
        return { ...item, status: nextStatus };
      }
      return item;
    });
    setReviews(updated);
    setPendingReviewsCount(updated.filter((r) => r.status === 'pending_review').length);

    try {
      const { updateReviewStatusAction } = await import('@/actions/portal');
      await updateReviewStatusAction(id, nextStatus);
    } catch (e) {
      console.warn('Database review status sync note:', e);
    }

    if (wasApproved) {
      setActionSuccess('Approval revoked. Cut marked back to Pending Review.');
    } else {
      setActionSuccess('Cut approved! Notifying production team for master export & publishing.');
    }

    setTimeout(() => setActionSuccess(''), 4000);
  };

  const handleAddMoreCommentRow = () => {
    setCommentIdSeed((prev) => prev + 1);
    setCommentRows((prev) => [
      ...prev,
      { id: String(Date.now() + Math.random()), timestamp: '', text: '' },
    ]);
  };

  const handleRemoveCommentRow = (rowId: string) => {
    setCommentRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev));
  };

  const handleCommentRowChange = (rowId: string, field: 'timestamp' | 'text', val: string) => {
    setCommentRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r))
    );
  };

  const handleAddComment = async (id: string) => {
    const validRows = commentRows.filter((r) => r.text.trim().length > 0);
    if (validRows.length === 0) return;

    let targetUpdatedReview: ClientReviewItem | null = null;

    setReviews((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newNotes = [
            ...(item.feedbackNotes || []),
            ...validRows.map((r, idx) => ({
              id: `fb-${id}-${commentIdSeed}-${idx}`,
              timestamp: r.timestamp.trim() || undefined,
              author: companyName,
              text: r.text.trim(),
              createdAt: 'Just now',
            })),
          ];
          const updated = {
            ...item,
            feedbackNotes: newNotes,
          };
          targetUpdatedReview = updated;
          return updated;
        }
        return item;
      })
    );
    setCommentIdSeed((prev) => prev + 1);

    // Persist to server
    if (targetUpdatedReview) {
      if (onEditReview) {
        try {
          await onEditReview(targetUpdatedReview);
        } catch (err) {
          console.warn('Failed to persist review comment to server:', err);
        }
      } else {
        try {
          const { saveClientReviewAction } = await import('@/actions/portal');
          await saveClientReviewAction(clientId || '', targetUpdatedReview);
        } catch (err) {
          console.warn('Direct comment persist failed:', err);
        }
      }
    }

    setCommentRows([{ id: '1', timestamp: '', text: '' }]);
    setShowCommentBox(false);
    setActionSuccess(`${validRows.length} comment${validRows.length > 1 ? 's' : ''} added to cut.`);
    setTimeout(() => setActionSuccess(''), 4000);
  };

  const handleCommentKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, targetReviewId: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddComment(targetReviewId);
    }
  };

  return (
    <div className="w-full space-y-6 relative">
      {/* Floating Toast Notification via Portal to document.body */}
      {typeof document !== 'undefined' &&
        actionSuccess &&
        createPortal(
          <div
            style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 99999 }}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] shadow-2xl backdrop-blur-md transition-all duration-300"
          >
            <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
              <SFIcon icon={sfCheckmarkCircleFill} className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold leading-snug">{actionSuccess}</span>
            <button
              type="button"
              onClick={() => setActionSuccess('')}
              className="ml-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-md transition-colors cursor-pointer"
              title="Dismiss"
            >
              <SFIcon icon={sfXmark} className="w-3.5 h-3.5" />
            </button>
          </div>,
          document.body
        )}

      {/* Main Review Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Cuts & Versions List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-end">
            {canManage && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <SFIcon icon={sfPlus} className="w-3 h-3" />
                <span>Add New</span>
              </button>
            )}
          </div>

          {reviews.length === 0 ? (
            <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
              No review cuts currently uploaded for this workspace.
            </div>
          ) : (
            reviews.map((rev) => {
              const isSelected = rev.id === activeReview?.id;
              return (
                <div
                  key={rev.id}
                  onClick={() => {
                    setSelectedReviewId(rev.id);
                    setActiveLinkIndex(0);
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--color-primary)] bg-[var(--bg-surface)] ring-2 ring-[var(--color-primary)]/15 shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--color-primary)]/40 hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {rev.project}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          rev.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : rev.status === 'changes_requested'
                            ? 'bg-rose-500/10 text-rose-600'
                            : 'bg-amber-500/10 text-amber-600'
                        }`}
                      >
                        {rev.status === 'approved'
                          ? 'Approved'
                          : rev.status === 'changes_requested'
                          ? 'Changes Requested'
                          : 'Pending Review'}
                      </span>
                      {canManage && (
                        <div className="flex items-center gap-0.5 ml-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => handleOpenEdit(rev, e)}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                            title="Edit Item"
                          >
                            <SFIcon icon={sfPencil} className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCut(rev.id, e)}
                            className="p-1 rounded text-rose-500 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Delete Item"
                          >
                            <SFIcon icon={sfTrash} className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <h4 className="font-bold text-xs text-[var(--text-primary)] leading-snug">
                    {rev.title}
                  </h4>

                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                    <span>Submitted: {rev.submittedDate}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Player & Timestamp Feedback Console */}
        {!activeReview && (
          <div className="lg:col-span-8 flex items-center justify-center min-h-[380px] p-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center text-xs text-[var(--text-muted)]">
            Select a deliverable cut from the list or wait for your editors to upload a new version.
          </div>
        )}
        {activeReview && (() => {
          // Collect all deliverable items
          const deliverableItems = (activeReview.deliverableLinks && activeReview.deliverableLinks.length > 0)
            ? activeReview.deliverableLinks
            : [
                ...(activeReview.videoUrl ? [{ id: 'v-1', type: 'video', url: activeReview.videoUrl }] : []),
                ...(activeReview.thumbnailUrl ? [{ id: 't-1', type: 'thumbnail', url: activeReview.thumbnailUrl }] : []),
              ];

          const currentItem = deliverableItems[activeLinkIndex] || deliverableItems[0];
          const embedInfo = currentItem ? getDriveEmbedInfo(currentItem.url) : { embedUrl: '', isDrive: false, isEmbeddable: false };

          const formatTypeName = (type: string) => {
            switch (type) {
              case 'podcast': return 'Podcast';
              case 'long_form': return 'Long Form';
              case 'short_form': return 'Short Form';
              case 'thumbnail': return 'Thumbnail';
              default: return type.charAt(0).toUpperCase() + type.slice(1);
            }
          };

          
          return (
            <div className="lg:col-span-8 space-y-4">
              {/* Main Media Preview Frame */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-black overflow-hidden shadow-lg relative group aspect-video flex items-center justify-center">
                {embedInfo.embedUrl ? (
                  embedInfo.isDrive ? (
                    // Google Drive Embedded Preview Frame
                    <iframe
                      src={embedInfo.embedUrl}
                      className="w-full h-full border-0"
                      allow="autoplay; encrypted-media; fullscreen"
                      allowFullScreen
                      title={activeReview.title}
                    />
                  ) : currentItem?.type === 'thumbnail' || embedInfo.embedUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i) ? (
                    // Image / Thumbnail Cut
                    <div className="w-full h-full relative flex items-center justify-center bg-black/95">
                      <Image
                        src={embedInfo.embedUrl}
                        alt={activeReview.title}
                        width={960}
                        height={540}
                        unoptimized
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : embedInfo.embedUrl.includes('youtube') || embedInfo.embedUrl.includes('vimeo') ? (
                    // YouTube / Vimeo embed
                    <iframe
                      src={embedInfo.embedUrl}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title={activeReview.title}
                    />
                  ) : (
                    // Direct HTML5 Video Stream
                    <video
                      src={embedInfo.embedUrl}
                      controls
                      className="w-full h-full object-contain"
                    />
                  )
                ) : (
                  <div className="text-white text-center p-6 space-y-2">
                    <SFIcon icon={sfPlay} className="w-10 h-10 mx-auto text-white/40" />
                    <p className="text-xs font-semibold">{activeReview.title}</p>
                    <p className="text-[11px] text-white/50">No preview URL provided</p>
                  </div>
                )}
              </div>

              {/* Sub-deliverable Selector (Small Frames Below Preview) */}
              {deliverableItems.length > 0 && (
                <div className="space-y-1.5">
                  {currentItem?.url && (
                    <div className="flex justify-end px-0.5">
                      <a
                        href={currentItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-[var(--color-primary)] hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>Open Original Link</span>
                        <SFIcon icon={sfArrowUpRight} className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1">
                    {deliverableItems.map((item, idx) => {
                      const isItemActive = idx === activeLinkIndex;
                      const itemEmbed = getDriveEmbedInfo(item.url);
                      const isThumb = item.type === 'thumbnail';
                      const previewImgSrc =
                        itemEmbed.thumbnailUrl ||
                        (isThumb && itemEmbed.embedUrl && !itemEmbed.isDrive ? itemEmbed.embedUrl : null);

                      return (
                        <button
                          key={item.id || idx}
                          type="button"
                          onClick={() => setActiveLinkIndex(idx)}
                          className={`group relative flex-none w-36 rounded-xl overflow-hidden border transition-all text-left cursor-pointer flex flex-col ${
                            isItemActive
                              ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/25 shadow-md bg-[var(--bg-surface)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--color-primary)]/50 hover:bg-[var(--bg-surface)]'
                          }`}
                        >
                          {/* Image preview box */}
                          <div className="w-full aspect-video bg-neutral-900 relative overflow-hidden flex items-center justify-center">
                            {previewImgSrc ? (
                              <Image
                                src={previewImgSrc}
                                alt={formatTypeName(item.type)}
                                fill
                                unoptimized
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : itemEmbed.embedUrl && itemEmbed.isDrive ? (
                              // Drive file preview fallback icon with drive badge
                              <div className="w-full h-full flex flex-col items-center justify-center bg-linear-to-br from-neutral-800 to-neutral-950 text-white/70">
                                <SFIcon icon={sfFilm} className="w-5 h-5 mb-1" />
                                <span className="text-[9px] uppercase tracking-wider text-white/50 font-bold">Drive File</span>
                              </div>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center bg-linear-to-br from-neutral-800 to-neutral-950 text-white/70">
                                <SFIcon icon={sfVideo} className="w-5 h-5 mb-1" />
                                <span className="text-[9px] uppercase tracking-wider text-white/40 font-bold">Preview</span>
                              </div>
                            )}

                            {/* Active check indicator badge on top right */}
                            {isItemActive && (
                              <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center shadow-xs">
                                <SFIcon icon={sfCheckmark} className="w-2.5 h-2.5 stroke-[3]" />
                              </div>
                            )}
                          </div>

                          {/* Tag & Info Footnote */}
                          <div className="p-2 flex items-center justify-between gap-1.5 bg-[var(--bg-surface)]">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isItemActive
                                  ? 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <SFIcon
                                icon={
                                  item.type === 'podcast'
                                    ? sfMicrophone
                                    : item.type === 'thumbnail'
                                    ? sfPhoto
                                    : sfVideo
                                }
                                className="w-3 h-3"
                              />
                              <span>{formatTypeName(item.type)}</span>
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">
                              #{idx + 1}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action Bar (Toggle Approval vs Add Comment) */}
              <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">
                    {activeReview.title}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    Viewing: <span className="text-[var(--text-secondary)] font-medium">{formatTypeName(currentItem?.type || activeReview.project)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                {/* Add Comment / Close Note Button */}
                <button
                  type="button"
                  onClick={() => setShowCommentBox((prev) => !prev)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    showCommentBox
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]'
                  }`}
                  title={showCommentBox ? 'Close Note Composer' : 'Add Note to this Cut'}
                >
                  <SFIcon icon={sfTextBubble} className="w-3.5 h-3.5" />
                  <span>{showCommentBox ? 'Close Note' : 'Add Comment'}</span>
                </button>

                {/* Toggle Approval Button for Client Portal; Read-only Status Badge for Admin Portal */}
                {allowClientApproval ? (
                  <button
                    type="button"
                    onClick={() => handleToggleApprove(activeReview.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs ${
                      activeReview.status === 'approved'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600 ring-2 ring-emerald-500/20'
                        : 'bg-[var(--bg-subtle)] hover:bg-emerald-500/10 text-[var(--text-secondary)] hover:text-emerald-600 border border-[var(--border-subtle)] hover:border-emerald-500/30'
                    }`}
                    title="Click to toggle approved or pending status"
                  >
                    <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
                    <span>
                      {activeReview.status === 'approved' ? 'Approved (Click to Revoke)' : 'Approve Cut'}
                    </span>
                  </button>
                ) : (
                  <div
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border select-none ${
                      activeReview.status === 'approved'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                    }`}
                    title={activeReview.status === 'approved' ? 'Approved by client' : 'Pending client approval'}
                  >
                    <SFIcon
                      icon={activeReview.status === 'approved' ? sfCheckmarkCircleFill : sfClock}
                      className="w-3.5 h-3.5"
                    />
                    <span>
                      {activeReview.status === 'approved' ? 'Approved by Client' : 'Pending Client Review'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Comment Input Form (Opens when clicking Add Comment) */}
            {showCommentBox && (
              <div className="p-4 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/[0.04] space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <SFIcon icon={sfTextBubble} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    Add Client Feedback / Revision Note:
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Directly sent to {companyName}&apos;s lead editor
                  </span>
                </div>

                <div className="space-y-2.5">
                  {commentRows.map((row, index) => (
                    <div key={row.id} className="flex flex-col sm:flex-row items-center gap-2">
                      <input
                        type="text"
                        value={row.timestamp}
                        onChange={(e) => handleCommentRowChange(row.id, 'timestamp', e.target.value)}
                        placeholder="Timestamp (e.g. 02:45)"
                        className="w-full sm:w-44 px-3 py-2 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] font-mono"
                      />
                      <input
                        type="text"
                        value={row.text}
                        onChange={(e) => handleCommentRowChange(row.id, 'text', e.target.value)}
                        placeholder={index === 0 ? "Describe revision (e.g., trim guest pause, boost volume)..." : `Additional point #${index + 1}...`}
                        className="flex-1 w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
                        onKeyDown={(e) => handleCommentKeyDown(e, activeReview.id)}
                      />
                      {commentRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCommentRow(row.id)}
                          className="p-2 rounded-xl text-xs text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                          title="Remove item"
                        >
                          <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Bottom Row: Add More Button + Submit All Notes */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={handleAddMoreCommentRow}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
                    <span>Add More</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCommentBox(false)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddComment(activeReview.id)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all shrink-0 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <SFIcon icon={sfPaperplane} className="w-3.5 h-3.5" />
                      <span>Submit Notes ({commentRows.filter((r) => r.text.trim().length > 0).length || 1})</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Timestamped Feedback Thread */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <SFIcon icon={sfClock} className="w-3.5 h-3.5" />
                  Feedback Log & Revision History
                </h4>
              </div>

              <div className="space-y-2.5">
                {activeReview.feedbackNotes?.map((fb) => (
                  <div
                    key={fb.id}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {fb.timestamp && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                            {fb.timestamp}
                          </span>
                        )}
                        <span className="text-xs font-bold text-[var(--text-primary)]">{fb.author}</span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)]">{fb.createdAt}</span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {fb.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}
      </div>

      {/* Review Modal */}
      <ReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveModal}
        initialReview={editingReview}
      />

      <ConfirmationModal
        isOpen={!!reviewToDelete}
        title="Remove Review Cut"
        message="Are you sure you want to remove this review cut? This action cannot be undone."
        confirmLabel="Remove"
        onConfirm={confirmDeleteCut}
        onClose={() => setReviewToDelete(null)}
      />
    </div>
  );
}
