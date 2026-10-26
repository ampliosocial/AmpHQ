'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ClientFileItem } from '@/types/portal';
import { useDraggableTable } from '@/hooks/useDraggableTable';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faDownload,
  faFilePdf,
  faFileVideo,
  faFileLines,
  faFileZipper,
  faCheck,
  faFilter,
  faEye,
  faArrowLeft,
  faCopy,
  faCheckCircle,
} from '@fortawesome/free-solid-svg-icons';

interface FilesPageClientProps {
  initialFiles: ClientFileItem[];
  companyName?: string;
  initialFileId?: string;
}

export default function FilesPageClient({ initialFiles, initialFileId }: FilesPageClientProps) {
  const [files] = useState<ClientFileItem[]>(initialFiles);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [downloadToast, setDownloadToast] = useState('');
  const { containerProps } = useDraggableTable();
  const [previewingFile, setPreviewingFile] = useState<ClientFileItem | null>(() => {
    if (initialFileId) {
      const match = initialFiles.find((f) => f.id === initialFileId);
      if (match) return match;
    }
    return null;
  });

  const filteredFiles = files.filter((f) => {
    if (selectedCategory === 'all') return true;
    return f.category === selectedCategory;
  });

  const getFileIcon = (type: ClientFileItem['fileType']) => {
    switch (type) {
      case 'video':
        return <FontAwesomeIcon icon={faFileVideo} className="w-4 h-4 text-purple-500" />;
      case 'pdf':
        return <FontAwesomeIcon icon={faFilePdf} className="w-4 h-4 text-rose-500" />;
      case 'archive':
        return <FontAwesomeIcon icon={faFileZipper} className="w-4 h-4 text-amber-500" />;
      default:
        return <FontAwesomeIcon icon={faFileLines} className="w-4 h-4 text-blue-500" />;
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
    const isVideo = previewingFile.fileType === 'video';
    const isImage = previewingFile.fileType === 'image';

    // Platform Publishing / Uploading Details dynamically derived from deliverable
    const uploadTitle = previewingFile.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    const uploadTags = [previewingFile.category, previewingFile.fileType.toUpperCase()];
    const uploadTagsString = uploadTags.join(', ');
    const uploadDescription = `File: ${previewingFile.name}\nCategory: ${previewingFile.category}\nFormat: ${previewingFile.fileType.toUpperCase()}\nSize: ${previewingFile.size}\nStatus: Verified and ready for distribution.`;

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
              <FontAwesomeIcon icon={faArrowLeft} className="w-3.5 h-3.5" />
              <span>Back to Deliverables</span>
            </button>
            <div className="h-4 w-px bg-[var(--border-subtle)] hidden sm:block" />
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--color-primary)]/10 text-[var(--color-primary)] border border-[var(--color-primary)]/20">
                {previewingFile.category}
              </span>
            </div>
          </div>
        </div>

        {downloadToast && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 font-semibold text-xs animate-in fade-in">
            <FontAwesomeIcon icon={faCheck} className="w-3.5 h-3.5" />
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
                    <FontAwesomeIcon
                      icon={copiedKey === 'title' ? faCheckCircle : faCopy}
                      className={`w-2.5 h-2.5 ${copiedKey === 'title' ? 'text-emerald-500' : ''}`}
                    />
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
                    <FontAwesomeIcon
                      icon={copiedKey === 'tags' ? faCheckCircle : faCopy}
                      className={`w-2.5 h-2.5 ${copiedKey === 'tags' ? 'text-emerald-500' : ''}`}
                    />
                    <span>{copiedKey === 'tags' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 select-all">
                  {uploadTags.map((t) => (
                    <span
                      key={t}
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
                    <FontAwesomeIcon
                      icon={copiedKey === 'desc' ? faCheckCircle : faCopy}
                      className={`w-2.5 h-2.5 ${copiedKey === 'desc' ? 'text-emerald-500' : ''}`}
                    />
                    <span>{copiedKey === 'desc' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="font-sans text-[11px] text-[var(--text-secondary)] whitespace-pre-line leading-relaxed select-all max-h-56 overflow-y-auto">
                  {uploadDescription}
                </pre>
              </div>
            </div>

            {/* Associated Project Files & Deliverable Assets */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  All Files & Assets ({files.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadToast('Downloading complete production kit archive (.zip)...');
                    setTimeout(() => setDownloadToast(''), 3500);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] hover:border-[var(--color-primary)] transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <FontAwesomeIcon icon={faDownload} className="w-3 h-3" />
                  <span>Download Kit</span>
                </button>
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
                        <div className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          {getFileIcon(f.fileType)}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${isCurrent ? 'text-[var(--color-primary)]' : 'text-[var(--text-primary)]'}`}>
                            {f.name}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] font-mono">
                            {f.category} • {f.size}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDownloadToast(`Initiating direct download for ${f.name}...`);
                          setTimeout(() => setDownloadToast(''), 3500);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] hover:border-[var(--color-primary)] transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 shadow-2xs"
                        title="Download file"
                      >
                        <FontAwesomeIcon icon={faDownload} className="w-3 h-3" />
                        <span>Download</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Video / Media Preview Player */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-black overflow-hidden shadow-xl relative group aspect-video flex items-center justify-center">
              {isImage && previewingFile.fileUrl ? (
                <div className="w-full h-full relative flex items-center justify-center bg-black/95 p-4">
                  <Image
                    src={previewingFile.fileUrl}
                    alt={previewingFile.name}
                    width={800}
                    height={450}
                    unoptimized
                    className="max-h-full max-w-full object-contain rounded-lg shadow-md"
                  />
                </div>
              ) : isVideo && previewingFile.fileUrl ? (
                <video
                  src={previewingFile.fileUrl}
                  controls
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-white text-center p-8 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-white/10 mx-auto flex items-center justify-center border border-white/10">
                    {getFileIcon(previewingFile.fileType)}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold">{previewingFile.name}</h4>
                    <p className="text-xs text-white/60 font-mono mt-1">{previewingFile.category} • {previewingFile.size}</p>
                  </div>
                  {previewingFile.fileUrl ? (
                    <a
                      href={previewingFile.fileUrl}
                      download
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all cursor-pointer inline-flex items-center gap-2 shadow-lg"
                    >
                      <FontAwesomeIcon icon={faDownload} className="w-3.5 h-3.5" />
                      <span>Download File</span>
                    </a>
                  ) : (
                    <p className="text-[11px] text-white/40 italic">File asset ready for ingest and delivery</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Category Navigation (Mapped directly to Services) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="text-xs font-bold text-[var(--text-muted)] flex items-center gap-1">
          <FontAwesomeIcon icon={faFilter} className="w-3 h-3" />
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
              <th className="py-3 px-4">Last Updated</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
            {filteredFiles.map((file, idx) => {
              const displayTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
              return (
                <tr key={file.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                  <td className="py-3.5 px-4 font-mono text-[var(--text-muted)] font-semibold">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">
                    <span className="truncate max-w-md block">{displayTitle}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {file.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-muted)] font-mono text-[11px]">{file.updatedAt}</td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setPreviewingFile(file)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--color-primary)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)] hover:border-[var(--color-primary)] transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <FontAwesomeIcon icon={faEye} className="w-3 h-3" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
