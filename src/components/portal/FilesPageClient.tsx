'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ClientFileItem } from '@/types/portal';
import { useDraggableTable } from '@/hooks/useDraggableTable';
import {
  SFIcon,
  sfArrowLeft,
  sfCheckmark,
  sfDocOnDoc,
  sfArrowDownToLine,
  sfVideo,
  sfPhoto,
  sfTextDocument,
  sfArchivebox,
  sfEye,
  sfLine3HorizontalDecreaseCircle,
  sfPlus,
  sfPencil,
  sfTrash,
} from '@/components/icons';
import FileModal from './FileModal';
import ConfirmationModal from './ConfirmationModal';
import DriveVideo from './DriveVideo';
import { notify } from '@/components/ui/SaveToast';
import { track } from '@/lib/portalTrack';
import { downloadHref, driveFileId, driveThumbUrl, startDownloads } from '@/lib/driveLinks';

/** Every link in a deliverable (its items, or its single file link). */
const fileUrls = (f: ClientFileItem): string[] =>
  f.deliverables && f.deliverables.length > 0
    ? f.deliverables.map((d) => d.url).filter(Boolean)
    : [f.fileUrl || f.downloadUrl || ''].filter(Boolean);

interface FilesPageClientProps {
  initialFiles: ClientFileItem[];
  companyName?: string;
  initialFileId?: string;
  clientId?: string;
  canManage?: boolean;
  onAddFile?: (fileData: Partial<ClientFileItem>) => Promise<{ success: boolean; file?: ClientFileItem; error?: string }>;
  onEditFile?: (fileData: Partial<ClientFileItem>) => Promise<{ success: boolean; file?: ClientFileItem; error?: string }>;
  onDeleteFile?: (fileId: string) => Promise<{ success: boolean; error?: string }>;
}

export default function FilesPageClient({
  initialFiles,
  initialFileId,
  canManage = false,
  onAddFile,
  onEditFile,
  onDeleteFile,
}: FilesPageClientProps) {
  const [files, setFiles] = useState<ClientFileItem[]>(initialFiles);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [downloadToast, setDownloadToast] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<ClientFileItem | null>(null);
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);
  const { containerProps } = useDraggableTable();
  const findMatchingFile = (searchId?: string) => {
    if (!searchId) return null;
    const cleanSearch = decodeURIComponent(searchId).trim().toLowerCase();
    return (
      files.find((f) => f.id === searchId || f.id === cleanSearch) ||
      files.find((f) => f.name.toLowerCase().trim() === cleanSearch) ||
      files.find((f) => f.name.toLowerCase().includes(cleanSearch) || cleanSearch.includes(f.name.toLowerCase())) ||
      null
    );
  };

  const [selectedFileId, setSelectedFileId] = useState<string | null>(initialFileId || null);
  const [selectedDeliverableId, setSelectedDeliverableId] = useState<string | null>(null);
  const [prevInitialId, setPrevInitialId] = useState(initialFileId);

  if (initialFileId !== prevInitialId) {
    setPrevInitialId(initialFileId);
    setSelectedFileId(initialFileId || null);
    setSelectedDeliverableId(null);
  }

  const previewingFile = selectedFileId
    ? (findMatchingFile(selectedFileId) || files.find((f) => f.id === selectedFileId) || null)
    : null;

  const setPreviewingFile = (file: ClientFileItem | null) => {
    setSelectedFileId(file ? file.id : null);
    setSelectedDeliverableId(null);
  };

  const handleOpenAdd = () => {
    setEditingFile(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (file: ClientFileItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingFile(file);
    setIsModalOpen(true);
  };

  const handleDeletePrompt = (fileId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFileToDelete(fileId);
  };

  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    const targetId = fileToDelete;
    if (onDeleteFile) {
      const res = await onDeleteFile(targetId);
      if (res && res.success === false) {
        notify(res.error || 'Could not delete. Please try again.', 'error');
        setFileToDelete(null);
        return;
      }
    }
    notify('Deliverable deleted');
    setFiles((prev) => prev.filter((f) => f.id !== targetId));
    if (previewingFile?.id === targetId) {
      setPreviewingFile(null);
    }
    setActionSuccess('Deliverable file removed.');
    setTimeout(() => setActionSuccess(''), 3000);
    setFileToDelete(null);
  };

  const handleSaveModal = async (data: Partial<ClientFileItem> | Partial<ClientFileItem>[]) => {
    if (Array.isArray(data)) {
      if (onAddFile) {
        const addedFiles: ClientFileItem[] = [];
        for (const item of data) {
          const res = await onAddFile(item);
          if (res && res.success === false) {
            notify(res.error || 'Could not save. Please try again.', 'error');
            continue;
          }
          const newFile: ClientFileItem = (res && typeof res === 'object' && res.file)
            ? res.file
            : ({
                id: item.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: item.name || '',
                category: item.category || 'General',
                size: item.size || '0 MB',
                updatedAt: item.updatedAt || new Date().toLocaleDateString(),
                uploadedBy: item.uploadedBy || 'Team',
                fileType: item.fileType || 'video',
                fileUrl: item.fileUrl || '',
                downloadUrl: item.downloadUrl || item.fileUrl || '',
                deliverables: item.deliverables,
              } as ClientFileItem);
          addedFiles.push(newFile);
        }
        setFiles((prev) => [...addedFiles, ...prev]);
        if (addedFiles.length) notify(addedFiles.length > 1 ? `${addedFiles.length} deliverables saved` : 'Deliverable saved');
        setActionSuccess(
          addedFiles.length > 1
            ? `${addedFiles.length} deliverables added successfully.`
            : 'Deliverable added successfully.'
        );
      }
    } else if (editingFile && onEditFile) {
      const res = await onEditFile(data);
      if (res && res.success === false) {
        notify(res.error || 'Could not save. Please try again.', 'error');
        return;
      }
      notify('Changes saved');
      const updatedFile = (res && typeof res === 'object' && res.file)
        ? res.file
        : ({ ...editingFile, ...data } as ClientFileItem);

      setFiles((prev) =>
        prev.map((f) => (f.id === editingFile.id ? updatedFile : f))
      );
      if (previewingFile?.id === editingFile.id) {
        setPreviewingFile(updatedFile);
      }
      setActionSuccess('Deliverable updated.');
    } else if (onAddFile) {
      const res = await onAddFile(data);
      if (res && res.success === false) {
        notify(res.error || 'Could not save. Please try again.', 'error');
        return;
      }
      notify('Deliverable saved');
      const newFile: ClientFileItem = (res && typeof res === 'object' && res.file)
        ? res.file
        : ({
            id: data.id || `file-${Date.now()}`,
            name: data.name || '',
            category: data.category || 'General',
            size: data.size || '0 MB',
            updatedAt: data.updatedAt || new Date().toLocaleDateString(),
            uploadedBy: data.uploadedBy || 'Team',
            fileType: data.fileType || 'video',
            fileUrl: data.fileUrl || '',
            downloadUrl: data.downloadUrl || data.fileUrl || '',
            deliverables: data.deliverables,
          } as ClientFileItem);

      setFiles((prev) => [newFile, ...prev]);
      setActionSuccess('Deliverable added successfully.');
    }
    setTimeout(() => setActionSuccess(''), 3000);
  };

  const filteredFiles = files.filter((f) => {
    if (selectedCategory === 'all') return true;
    return f.category === selectedCategory;
  });

  const getFileIcon = (type: ClientFileItem['fileType']) => {
    switch (type) {
      case 'video':
        return <SFIcon icon={sfVideo} className="w-4 h-4" />;
      case 'image':
        return <SFIcon icon={sfPhoto} className="w-4 h-4" />;
      case 'archive':
        return <SFIcon icon={sfArchivebox} className="w-4 h-4" />;
      case 'pdf':
      case 'doc':
      default:
        return <SFIcon icon={sfTextDocument} className="w-4 h-4" />;
    }
  };

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyText = (key: string, textToCopy: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(textToCopy);
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  // If a file is selected for viewing, render the full-page inspection view
  if (previewingFile) {
    const deliverableItems = previewingFile.deliverables && previewingFile.deliverables.length > 0
      ? previewingFile.deliverables
      : [
          {
            id: `del-root-${previewingFile.id}`,
            type: previewingFile.category,
            name: previewingFile.name,
            url: previewingFile.fileUrl || previewingFile.downloadUrl || '',
            fileType: previewingFile.fileType,
          },
        ];

    // Determine currently active deliverable item (defaults to first or selected)
    const activeDeliverable = deliverableItems.find((d) => d.id === selectedDeliverableId) || deliverableItems[0];
    const activeUrl = activeDeliverable.url || previewingFile.fileUrl || previewingFile.downloadUrl || '';
    const activeType = activeDeliverable.fileType || 
      (activeDeliverable.type === 'Thumbnail' ? 'image' : activeDeliverable.type === 'Podcast' ? 'audio' : 'video');
    
    const isVideo = activeType === 'video';
    const isImage = activeType === 'image';
    const isAudio = activeType === 'audio';

    // Platform Publishing / Uploading Details dynamically derived from deliverable
    const uploadTitle = previewingFile.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    const uploadTags = Array.from(
      new Set(
        [previewingFile.category, activeDeliverable.type, previewingFile.fileType.toUpperCase()]
          .filter(Boolean)
          .map((t) => String(t).trim())
      )
    );
    const uploadTagsString = uploadTags.join(', ');
    const deliverableCount = deliverableItems.length > 1
      ? `${deliverableItems.length} assets`
      : 'Ready';
    const uploadDescription = `Deliverable: ${previewingFile.name}\nItem: ${activeDeliverable.name || activeDeliverable.type}\nCategory: ${activeDeliverable.type || previewingFile.category}\nFormat: ${activeType.toUpperCase()}\nItems: ${deliverableCount}\nStatus: Verified and ready for distribution.`;

    return (
      <div className="w-full space-y-6 animate-in fade-in duration-200">
        {/* Navigation Breadcrumb / Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPreviewingFile(null)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-all cursor-pointer inline-flex items-center gap-2 shadow-2xs"
            >
              <SFIcon icon={sfArrowLeft} className="w-3.5 h-3.5" />
              <span>Back to Deliverables</span>
            </button>
            <div className="h-4 w-px bg-[var(--border-subtle)] hidden sm:block" />
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--color-primary)]/10 text-[var(--color-primary)] border border-[var(--color-primary)]/20">
                {previewingFile.category}
              </span>
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                {previewingFile.name}
              </span>
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenEdit(previewingFile)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <SFIcon icon={sfPencil} className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
                <span>Add Deliverable</span>
              </button>
            </div>
          )}
        </div>

        {downloadToast && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 font-semibold text-xs animate-in fade-in">
            <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
            <span>{downloadToast}</span>
          </div>
        )}

        {/* 2-Column Split: Texts & Files on LEFT, Video/Media Preview on RIGHT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Texts, Uploading Details, and Associated Deliverable Files in One Single Container */}
          <div className="lg:col-span-5 space-y-5">
            {/* Combined Single Container: Title, Tags, Description */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4 shadow-xs">
              {/* Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Title
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('title', uploadTitle)}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <SFIcon icon={copiedKey === 'title' ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
                    <span>{copiedKey === 'title' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="font-semibold text-xs text-[var(--text-primary)] select-all leading-snug">
                  {uploadTitle}
                </p>
              </div>

              {/* Tags */}
              <div className="space-y-1.5 pt-3.5 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Tags
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('tags', uploadTagsString)}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <SFIcon icon={copiedKey === 'tags' ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
                    <span>{copiedKey === 'tags' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 select-all">
                  {uploadTags.map((t, idx) => (
                    <span
                      key={`tag-${t}-${idx}`}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono text-[var(--color-primary)] font-semibold"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5 pt-3.5 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Description
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('desc', uploadDescription)}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <SFIcon icon={copiedKey === 'desc' ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
                    <span>{copiedKey === 'desc' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-[11px] text-[var(--text-secondary)] whitespace-pre-line leading-relaxed select-all max-h-56 overflow-y-auto">
                  {uploadDescription}
                </pre>
              </div>
            </div>

            {/* Associated Items inside this Deliverable (e.g. Video, Thumbnail, Audio, Assets) */}
            {deliverableItems.length > 0 && (
              <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                    <span>Package Items</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                      {deliverableItems.length}
                    </span>
                  </h3>
                  <span className="text-[11px] text-[var(--text-muted)]">Click item to view</span>
                </div>

                <div className="space-y-2">
                  {deliverableItems.map((item, idx) => {
                    const isSelected = item.id === activeDeliverable.id;
                    const itemType = item.fileType || 
                      (item.type === 'Thumbnail' ? 'image' : item.type === 'Podcast' ? 'audio' : 'video');

                    return (
                      <div
                        key={item.id || idx}
                        onClick={() => setSelectedDeliverableId(item.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 ring-1 ring-[var(--color-primary)]/30 shadow-2xs'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface-hover)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-[var(--color-primary)] text-[#fffaf5] border-transparent' : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                          }`}>
                            {getFileIcon(itemType)}
                          </div>
                          <div className="min-w-0">
                            <p className={`text-xs font-semibold truncate ${isSelected ? 'text-[var(--color-primary)] font-bold' : 'text-[var(--text-primary)]'}`}>
                              {item.name || `${item.type} Asset`}
                            </p>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">
                              {item.type} • {itemType.toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {item.url ? (
                          deliverableItems.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                track('download', `${item.name || item.type} · ${previewingFile.name}`);
                                startDownloads([item.url]);
                              }}
                              className="w-7 h-7 shrink-0 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-[#fffaf5] border border-[var(--border-subtle)] transition-colors cursor-pointer inline-flex items-center justify-center"
                              title={`Download only ${item.name || item.type}`}
                              aria-label={`Download only ${item.name || item.type}`}
                            >
                              <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                            </button>
                          )
                        ) : (
                          <span className="text-[10px] text-[var(--text-muted)] italic">No URL</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Other Deliverable Packages in Project */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  All Deliverables ({files.length})
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">Click one to open it</span>
              </div>

              <div className="space-y-2">
                {files.map((f) => {
                  const isCurrent = f.id === previewingFile.id;
                  return (
                    <div
                      key={f.id}
                      onClick={() => setPreviewingFile(f)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'border-[var(--color-primary)] bg-[var(--bg-subtle)] ring-1 ring-[var(--color-primary)]/20 shadow-2xs'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-[var(--color-primary)]/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          {getFileIcon(f.fileType)}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${isCurrent ? 'text-[var(--color-primary)]' : 'text-[var(--text-primary)]'}`}>
                            {f.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5">
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">
                              {f.category}
                            </span>
                            {f.deliverables && f.deliverables.length > 0 && (
                              <span className="text-[10px] text-[var(--color-primary)] font-semibold">
                                • {f.deliverables.length} {f.deliverables.length === 1 ? 'item' : 'items'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isCurrent ? (
                        <span className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0">Open</span>
                      ) : (
                        <span className="text-[var(--text-muted)] shrink-0" aria-hidden>›</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Video / Media Preview Player */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-4">
            <div className={`rounded-2xl border border-[var(--border-subtle)] bg-black overflow-hidden shadow-xl relative group ${isVideo && activeUrl && driveFileId(activeUrl) ? '' : 'aspect-video flex items-center justify-center'}`}>
              {isVideo && activeUrl && driveFileId(activeUrl) ? (
                <DriveVideo driveId={driveFileId(activeUrl)} vertical={/short|reel|tiktok/i.test(`${activeDeliverable.type || ''} ${previewingFile.category || ''}`)} title={activeDeliverable.name || previewingFile.name} className="rounded-none" poster onStart={() => track('play_video', previewingFile.name)} key={activeUrl} />
              ) : isImage && activeUrl ? (
                <div className="w-full h-full relative flex items-center justify-center bg-black/95 p-4">
                  <Image
                    src={driveFileId(activeUrl) ? driveThumbUrl(driveFileId(activeUrl), 1600) : activeUrl}
                    alt={activeDeliverable.name || previewingFile.name}
                    width={800}
                    height={450}
                    unoptimized
                    className="max-h-full max-w-full object-contain rounded-lg shadow-md"
                  />
                </div>
              ) : isVideo && activeUrl ? (
                <video
                  key={activeUrl}
                  src={activeUrl}
                  controls
                  className="w-full h-full object-contain"
                />
              ) : isAudio && activeUrl ? (
                <div className="w-full p-8 flex flex-col items-center justify-center space-y-4 text-white">
                  <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center border border-white/10">
                    {getFileIcon('audio')}
                  </div>
                  <div className="text-center">
                    <h4 className="text-sm font-bold">{activeDeliverable.name || 'Audio Track'}</h4>
                    <p className="text-xs text-white/60 font-mono mt-1">{activeDeliverable.type}</p>
                  </div>
                  <audio controls src={activeUrl} className="w-full max-w-md mt-2" />
                </div>
              ) : (
                <div className="text-white text-center p-8 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-white/10 mx-auto flex items-center justify-center border border-white/10">
                    {getFileIcon(activeType as ClientFileItem['fileType'])}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold">{activeDeliverable.name || previewingFile.name}</h4>
                    <p className="text-xs text-white/60 font-mono mt-1">
                      {activeDeliverable.type || previewingFile.category} • {activeType.toUpperCase()}
                    </p>
                  </div>
                  {activeUrl ? (
                    <a
                      href={downloadHref(activeUrl)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all cursor-pointer inline-flex items-center gap-2 shadow-lg"
                    >
                      <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                      <span>Download {activeDeliverable.type || 'File'}</span>
                    </a>
                  ) : (
                    <p className="text-[11px] text-white/40 italic">File asset ready for ingest and delivery</p>
                  )}
                </div>
              )}
            </div>

            {/* The one main download action for this deliverable */}
            {(() => {
              const urls = fileUrls(previewingFile);
              if (urls.length === 0) return null;
              const many = urls.length > 1;
              return (
                <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--color-primary)] text-[#fffaf5] shadow-xs">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">
                      {many ? `Download all ${urls.length} files` : 'Download this file'}
                    </p>
                    <p className="text-[11px] opacity-70 truncate">
                      {previewingFile.name}
                      {many ? ' · or use the ⇩ next to a single file on the left' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      track('download', many ? `All files · ${previewingFile.name}` : previewingFile.name);
                      startDownloads(urls);
                      setDownloadToast(many ? `Downloading ${urls.length} files…` : `Downloading ${previewingFile.name}…`);
                      setTimeout(() => setDownloadToast(''), 3500);
                    }}
                    className="ml-auto shrink-0 px-4 py-2 rounded-xl bg-[#fffaf5] text-[#323231] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-transform duration-150 active:scale-[0.97]"
                  >
                    <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                    {many ? 'Download all' : 'Download'}
                  </button>
                </div>
              );
            })()}

            {/* Quick Switcher Bar under player if multiple items exist */}
            {deliverableItems.length > 1 && (
              <div className="p-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shadow-xs">
                <span className="text-xs font-semibold text-[var(--text-muted)]">Viewing:</span>
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {deliverableItems.map((item, idx) => {
                    const isSelected = item.id === activeDeliverable.id;
                    const itemType = item.fileType || (item.type === 'Thumbnail' ? 'image' : item.type === 'Podcast' ? 'audio' : 'video');
                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => setSelectedDeliverableId(item.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[var(--color-primary)] text-white shadow-xs'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        {getFileIcon(itemType)}
                        <span>{item.type || item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Top Banner & Notifications */}
      {actionSuccess && (
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 font-semibold text-xs animate-in fade-in">
          <SFIcon icon={sfCheckmark} className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Category Navigation & Admin Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-bold text-[var(--text-muted)] flex items-center gap-1">
            <SFIcon icon={sfLine3HorizontalDecreaseCircle} className="w-3.5 h-3.5" />
            Service Filter:
          </span>
          {[
            { id: 'all', label: 'All Services' },
            { id: 'Podcast', label: 'Podcast' },
            { id: 'Long Form', label: 'Long Form' },
            { id: 'Short Form', label: 'Short Form' },
            { id: 'Thumbnail', label: 'Thumbnail' },
            { id: 'Brand Assets', label: 'Brand Assets' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                selectedCategory === cat.id
                  ? 'bg-[var(--color-primary)] text-white shadow-xs'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {canManage && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
            >
              <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
              <span>Add Deliverable</span>
            </button>
          </div>
        )}
      </div>

      {/* Files Table / List */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div
          {...containerProps}
          className={`w-full overflow-x-auto ${containerProps.className}`}
        >
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] font-bold">
            <tr>
              <th className="py-3 px-4 w-16">Sr. no</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Deliverables</th>
              <th className="py-3 px-4">Last Updated</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
            {filteredFiles.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No deliverables found for this category.
                  {canManage && (
                    <button
                      type="button"
                      onClick={handleOpenAdd}
                      className="ml-2 font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
                    >
                      <SFIcon icon={sfPlus} className="w-3 h-3" />
                      <span>Add one now</span>
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              filteredFiles.map((file, idx) => {
                const displayTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');

                // Calculate summary breakdown of deliverables in this item
                const deliverableItems = file.deliverables && file.deliverables.length > 0
                  ? file.deliverables
                  : [
                      {
                        id: `del-fallback-${file.id}`,
                        type: file.category,
                        name: file.name,
                        url: file.fileUrl || file.downloadUrl || '',
                      },
                    ];

                // Group by type/category or name
                const breakdownMap: Record<string, number> = {};
                deliverableItems.forEach((d) => {
                  const key = d.type || file.category || 'Asset';
                  breakdownMap[key] = (breakdownMap[key] || 0) + 1;
                });

                return (
                  <tr key={file.id} className="hover:bg-[var(--bg-subtle)] transition-colors group">
                    <td className="py-3.5 px-4 font-mono text-[var(--text-muted)] font-semibold">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          {getFileIcon(file.fileType)}
                        </div>
                        <span className="truncate max-w-xs md:max-w-md block">{displayTitle}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                        {file.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5 max-w-xs">
                        {Object.entries(breakdownMap).map(([type, count]) => {
                          const isThumb = type.toLowerCase().includes('thumbnail');
                          const isPodcast = type.toLowerCase().includes('podcast');
                          const isVideo = type.toLowerCase().includes('long') || type.toLowerCase().includes('short') || type.toLowerCase().includes('video');

                          return (
                            <span
                              key={type}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 ${
                                isThumb
                                  ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                                  : isPodcast
                                  ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                                  : isVideo
                                  ? 'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                              }`}
                            >
                              <span>{count} {type}</span>
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[var(--text-muted)] font-mono text-[11px] whitespace-nowrap">{file.updatedAt}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewingFile(file)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] hover:border-[var(--color-primary)] transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <SFIcon icon={sfEye} className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>

                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleOpenEdit(file, e)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)] transition-colors cursor-pointer"
                              title="Edit file details"
                            >
                              <SFIcon icon={sfPencil} className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeletePrompt(file.id, e)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
                              title="Delete file"
                            >
                              <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Admin Modals */}
      {isModalOpen && (
        <FileModal
          key={editingFile?.id || 'new-deliverable'}
          isOpen={isModalOpen}
          initialFile={editingFile}
          onClose={() => {
            setIsModalOpen(false);
            setEditingFile(null);
          }}
          onSave={handleSaveModal}
        />
      )}

      {fileToDelete && (
        <ConfirmationModal
          isOpen={Boolean(fileToDelete)}
          title="Delete Deliverable File"
          message="Are you sure you want to remove this deliverable file? Clients will no longer be able to download or inspect it."
          confirmLabel="Delete File"
          isDestructive={true}
          onConfirm={confirmDeleteFile}
          onClose={() => setFileToDelete(null)}
        />
      )}
    </div>
  );
}

