'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ClientMessageThread, ClientMessage } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHashtag,
  faPaperPlane,
  faPaperclip,
  faUser,
  faMagnifyingGlass,
  faStar,
  faBookmark,
  faSmile,
  faComments,
  faXmark,
  faReply,
  faChevronDown,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons';

interface CommunicationPageClientProps {
  initialThreads: ClientMessageThread[];
  initialMessages: Record<string, ClientMessage[]>;
  companyName: string;
  clientName: string;
}

interface ReactionItem {
  emoji: string;
  count: number;
  users: string[];
}

export default function CommunicationPageClient({
  initialThreads,
  initialMessages,
  companyName,
  clientName,
}: CommunicationPageClientProps) {
  const [threads, setThreads] = useState<ClientMessageThread[]>(initialThreads);
  const [selectedThreadId, setSelectedThreadId] = useState<string>(threads[0]?.id || 'chan-general');
  const [messageStore, setMessageStore] = useState<Record<string, ClientMessage[]>>(initialMessages);
  const [inputMessage, setInputMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [starredThreadIds, setStarredThreadIds] = useState<string[]>(['chan-general']);
  const [savedMessageIds, setSavedMessageIds] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<'all' | 'threads' | 'saved'>('all');
  const [replyingTo, setReplyingTo] = useState<ClientMessage | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    starred: false,
    channels: false,
    direct: false,
  });

  // Reactions state stored per message id
  const [reactions, setReactions] = useState<Record<string, ReactionItem[]>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Purge any stale client-side localStorage remnants on mount
  useEffect(() => {
    try {
      const storageKey = `amphq_portal_chat_${companyName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [companyName]);


  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [selectedThreadId, messageStore]);

  const activeThread = threads.find((t) => t.id === selectedThreadId) || threads[0];
  const activeMessages = (activeThread && messageStore[activeThread.id]) || [];

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const toggleStarThread = (threadId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setStarredThreadIds((prev) => {
      return prev.includes(threadId)
        ? prev.filter((id) => id !== threadId)
        : [...prev, threadId];
    });
  };

  const toggleSaveMessage = (msgId: string) => {
    setSavedMessageIds((prev) => {
      return prev.includes(msgId)
        ? prev.filter((id) => id !== msgId)
        : [...prev, msgId];
    });
  };

  const handleAddReaction = (msgId: string, emoji: string) => {
    setReactions((prev) => {
      const currentList = prev[msgId] || [];
      const existing = currentList.find((r) => r.emoji === emoji);
      let updated: ReactionItem[];
      if (existing) {
        if (existing.users.includes(clientName)) {
          // toggle off
          const nextUsers = existing.users.filter((u) => u !== clientName);
          if (nextUsers.length === 0) {
            updated = currentList.filter((r) => r.emoji !== emoji);
          } else {
            updated = currentList.map((r) =>
              r.emoji === emoji ? { ...r, count: r.count - 1, users: nextUsers } : r
            );
          }
        } else {
          updated = currentList.map((r) =>
            r.emoji === emoji ? { ...r, count: r.count + 1, users: [...r.users, clientName] } : r
          );
        }
      } else {
        updated = [...currentList, { emoji, count: 1, users: [clientName] }];
      }
      return { ...prev, [msgId]: updated };
    });
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() || !activeThread) return;

    const formattedContent = replyingTo
      ? `> ${replyingTo.senderName}: "${replyingTo.content.slice(0, 80)}${replyingTo.content.length > 80 ? '...' : ''}"\n\n${inputMessage.trim()}`
      : inputMessage.trim();

    const newMsg: ClientMessage = {
      id: `msg-${Date.now()}`,
      threadId: activeThread.id,
      sender: 'client',
      senderName: clientName || companyName,
      content: formattedContent,
      createdAt: 'Just now',
      isRead: true,
    };

    setMessageStore((prev) => ({
      ...prev,
      [activeThread.id]: [...(prev[activeThread.id] || []), newMsg],
    }));

    // Update thread lastMessage
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              lastMessage: inputMessage.trim(),
              lastMessageAt: 'Just now',
            }
          : t
      )
    );

    const messageText = inputMessage.trim();
    setInputMessage('');
    setReplyingTo(null);

    // Call server action to persist to database
    try {
      const { sendPortalMessageAction } = await import('@/actions/portal');
      await sendPortalMessageAction(activeThread.id, messageText);
    } catch (err) {
      console.warn('Database message dispatch note:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Channel grouping based on Huly Navigator model
  const channels = threads.filter((t) => t.id.startsWith('chan-'));
  const directMessages = threads.filter((t) => t.id.startsWith('dm-'));
  const starredThreads = threads.filter((t) => starredThreadIds.includes(t.id));

  const filteredChannels = channels.filter(
    (t) =>
      t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.project?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredDms = directMessages.filter(
    (t) =>
      t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.project?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full h-full flex flex-col flex-1 overflow-hidden">
      {/* Main Huly Workspace Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-surface)] overflow-hidden flex-1 h-full min-h-0">
        {/* Left Column: Huly Chat Navigator */}
        <div className="lg:col-span-4 xl:col-span-3 border-r border-[var(--border-subtle)] flex flex-col h-full min-h-0 bg-[var(--bg-subtle)] select-none">
          {/* Navigator Header */}
          <div className="p-3 border-b border-[var(--border-subtle)] space-y-2.5 bg-[var(--bg-surface)]/80 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <FontAwesomeIcon icon={faComments} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                Workstream Chat
              </span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono">
                {threads.length} Channels
              </span>
            </div>

            {/* Search Input Box */}
            <div className="relative">
              <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to or search channels..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
              />
            </div>
          </div>

          {/* Specials Navigation (Huly style: Threads, Saved Messages) */}
          <div className="p-2 border-b border-[var(--border-subtle)] space-y-1 bg-[var(--bg-surface)]/40">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-[var(--color-primary)] text-white font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-center gap-2">
                <FontAwesomeIcon icon={faComments} className="w-3 h-3" />
                <span>All Discussions</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('saved')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                activeFilter === 'saved'
                  ? 'bg-[var(--color-primary)] text-white font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-center gap-2">
                <FontAwesomeIcon icon={faBookmark} className="w-3 h-3" />
                <span>Saved Messages</span>
              </div>
              {savedMessageIds.length > 0 && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    activeFilter === 'saved' ? 'bg-white/20 text-white' : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                  }`}
                >
                  {savedMessageIds.length}
                </span>
              )}
            </button>
          </div>

          {/* Groups & Sections List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-3">
            {/* Starred Section */}
            {starredThreads.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('starred')}
                  className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <FontAwesomeIcon
                      icon={collapsedGroups.starred ? faChevronRight : faChevronDown}
                      className="w-2.5 h-2.5"
                    />
                    <FontAwesomeIcon icon={faStar} className="w-3 h-3 text-amber-500" />
                    <span>Starred</span>
                  </div>
                  <span className="text-[10px] font-mono">{starredThreads.length}</span>
                </button>

                {!collapsedGroups.starred && (
                  <div className="mt-1 space-y-0.5">
                    {starredThreads.map((thread) => {
                      const isSelected = thread.id === activeThread?.id;
                      const isChan = thread.id.startsWith('chan-');
                      return (
                        <div
                          key={`star-${thread.id}`}
                          onClick={() => setSelectedThreadId(thread.id)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors group ${
                            isSelected
                              ? 'bg-[var(--color-primary)] text-white font-bold shadow-2xs'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FontAwesomeIcon
                              icon={isChan ? faHashtag : faUser}
                              className={`w-3 h-3 shrink-0 ${isSelected ? 'text-white' : 'text-[var(--text-muted)]'}`}
                            />
                            <span className="truncate">{thread.subject}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => toggleStarThread(thread.id, e)}
                            className="text-amber-500 hover:scale-110 transition-transform p-0.5"
                            title="Unstar"
                          >
                            <FontAwesomeIcon icon={faStar} className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Channels Section (Huly Channels) */}
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('channels')}
                className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <FontAwesomeIcon
                    icon={collapsedGroups.channels ? faChevronRight : faChevronDown}
                    className="w-2.5 h-2.5"
                  />
                  <span>Channels</span>
                </div>
                <span className="text-[10px] font-mono">{filteredChannels.length}</span>
              </button>

              {!collapsedGroups.channels && (
                <div className="mt-1 space-y-0.5">
                  {filteredChannels.map((thread) => {
                    const isSelected = thread.id === activeThread?.id;
                    const isStarred = starredThreadIds.includes(thread.id);
                    return (
                      <div
                        key={thread.id}
                        onClick={() => setSelectedThreadId(thread.id)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors group ${
                          isSelected
                            ? 'bg-[var(--color-primary)] text-white font-bold shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FontAwesomeIcon
                            icon={faHashtag}
                            className={`w-3 h-3 shrink-0 ${isSelected ? 'text-white' : 'text-[var(--text-muted)]'}`}
                          />
                          <span className="truncate">{thread.subject}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => toggleStarThread(thread.id, e)}
                            className={`opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-amber-500 ${
                              isStarred ? 'opacity-100 text-amber-500' : isSelected ? 'text-white/70' : 'text-[var(--text-muted)]'
                            }`}
                            title={isStarred ? 'Unstar' : 'Star Channel'}
                          >
                            <FontAwesomeIcon icon={faStar} className="w-2.5 h-2.5" />
                          </button>
                          {thread.unreadCount > 0 && !isSelected && (
                            <span className="w-4 h-4 rounded-full bg-[var(--color-primary)] text-white text-[9px] font-bold flex items-center justify-center">
                              {thread.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Direct Messages Section */}
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('direct')}
                className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <FontAwesomeIcon
                    icon={collapsedGroups.direct ? faChevronRight : faChevronDown}
                    className="w-2.5 h-2.5"
                  />
                  <span>Direct Messages</span>
                </div>
                <span className="text-[10px] font-mono">{filteredDms.length}</span>
              </button>

              {!collapsedGroups.direct && (
                <div className="mt-1 space-y-0.5">
                  {filteredDms.map((thread) => {
                    const isSelected = thread.id === activeThread?.id;
                    const isStarred = starredThreadIds.includes(thread.id);
                    return (
                      <div
                        key={thread.id}
                        onClick={() => setSelectedThreadId(thread.id)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors group ${
                          isSelected
                            ? 'bg-[var(--color-primary)] text-white font-bold shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          <span className="truncate">{thread.subject}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => toggleStarThread(thread.id, e)}
                            className={`opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-amber-500 ${
                              isStarred ? 'opacity-100 text-amber-500' : isSelected ? 'text-white/70' : 'text-[var(--text-muted)]'
                            }`}
                            title={isStarred ? 'Unstar' : 'Star Direct Chat'}
                          >
                            <FontAwesomeIcon icon={faStar} className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Huly Chat Stream & Channel Header */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col h-full min-h-0 bg-[var(--bg-surface)]">
          {/* Active Channel Header */}
          <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface)]/90 backdrop-blur-sm z-10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center shrink-0">
                <FontAwesomeIcon
                  icon={activeThread?.id.startsWith('chan-') ? faHashtag : faUser}
                  className="w-3.5 h-3.5"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-[var(--text-primary)] truncate">
                    {activeThread?.subject}
                  </h3>
                  <button
                    type="button"
                    onClick={(e) => activeThread && toggleStarThread(activeThread.id, e)}
                    className="text-[var(--text-muted)] hover:text-amber-500 transition-colors p-0.5 cursor-pointer"
                    title="Toggle Star"
                  >
                    <FontAwesomeIcon
                      icon={faStar}
                      className={`w-3.5 h-3.5 ${
                        activeThread && starredThreadIds.includes(activeThread.id)
                          ? 'text-amber-500'
                          : 'text-[var(--text-muted)]'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Scope: <strong className="text-[var(--text-secondary)]">{activeThread?.project || 'General Retainer'}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Messages Stream Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[var(--bg-subtle)]/30">
            {activeMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[var(--text-muted)]">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center mb-3">
                  <FontAwesomeIcon icon={faComments} className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                  Welcome to #{activeThread?.subject}!
                </h4>
                <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1">
                  This is the start of the #{activeThread?.subject} channel. Send a message below to coordinate directly with your lead editor and creative director.
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isClient = msg.sender === 'client';
                const isSaved = savedMessageIds.includes(msg.id);
                const msgReactions = reactions[msg.id] || [];

                return (
                  <div
                    key={msg.id}
                    className={`group relative flex gap-3 p-2.5 rounded-2xl transition-colors hover:bg-[var(--bg-surface)] ${
                      isSaved ? 'ring-1 ring-amber-500/30 bg-amber-500/[0.02]' : ''
                    }`}
                  >
                    {/* User Avatar */}
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs ${
                        isClient
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'bg-indigo-600 text-white'
                      }`}
                    >
                      {msg.senderName.charAt(0)}
                    </div>

                    {/* Message Body */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-xs text-[var(--text-primary)]">
                          {msg.senderName}
                        </span>
                        {isClient && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                            Client
                          </span>
                        )}
                        <span className="text-[10px] text-[var(--text-muted)] font-mono">
                          {msg.createdAt}
                        </span>
                        {isSaved && (
                          <span className="text-[10px] text-amber-500 font-bold flex items-center gap-1">
                            <FontAwesomeIcon icon={faBookmark} className="w-2.5 h-2.5" />
                            Saved
                          </span>
                        )}
                      </div>

                      {/* Content (Supports blockquote reply parsing) */}
                      <div className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content.startsWith('> ') ? (
                          <>
                            <div className="p-2 mb-2 rounded-lg bg-[var(--bg-subtle)] border-l-2 border-[var(--color-primary)] text-[11px] text-[var(--text-muted)] italic">
                              {msg.content.split('\n\n')[0]}
                            </div>
                            <p>{msg.content.split('\n\n').slice(1).join('\n\n')}</p>
                          </>
                        ) : (
                          msg.content
                        )}
                      </div>

                      {/* Emoji Reactions Bar */}
                      {msgReactions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {msgReactions.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => handleAddReaction(msg.id, r.emoji)}
                              className={`px-2 py-0.5 rounded-lg text-xs flex items-center gap-1 border transition-all cursor-pointer ${
                                r.users.includes(clientName)
                                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-bold'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                              }`}
                            >
                              <span>{r.emoji}</span>
                              <span className="text-[10px] font-mono">{r.count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Hover Floating Actions Menu (Huly Style) */}
                    <div className="absolute right-3 top-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-md flex items-center gap-0.5 p-1 z-10">
                      <button
                        type="button"
                        onClick={() => handleAddReaction(msg.id, '👍')}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-amber-500 transition-colors text-xs"
                        title="React 👍"
                      >
                        👍
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddReaction(msg.id, '❤️')}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-red-500 transition-colors text-xs"
                        title="React ❤️"
                      >
                        ❤️
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(msg)}
                        className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors"
                        title="Reply"
                      >
                        <FontAwesomeIcon icon={faReply} className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveMessage(msg.id)}
                        className={`p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors ${
                          isSaved ? 'text-amber-500' : 'text-[var(--text-secondary)] hover:text-amber-500'
                        }`}
                        title={isSaved ? 'Unsave message' : 'Save message'}
                      >
                        <FontAwesomeIcon icon={faBookmark} className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Replying Banner */}
          {replyingTo && (
            <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--color-primary)]/[0.04] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <FontAwesomeIcon icon={faReply} className="w-3 h-3 text-[var(--color-primary)]" />
                <span>
                  Replying to <strong>{replyingTo.senderName}</strong>: &quot;{replyingTo.content.slice(0, 50)}...&quot;
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-md cursor-pointer"
                title="Cancel reply"
              >
                <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Message Input Box (Huly Channel Input Architecture) */}
          <div className="p-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <form
              onSubmit={handleSendMessage}
              className="border border-[var(--border-subtle)] rounded-2xl bg-[var(--bg-subtle)]/50 focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-primary)]/15 transition-all overflow-hidden"
            >
              <textarea
                ref={textareaRef}
                rows={2}
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Message #${activeThread?.subject}... (Press Enter to send, Shift+Enter for new line)`}
                className="w-full px-3.5 pt-3 text-xs bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none resize-none"
              />

              {/* Bottom Toolbar */}
              <div className="px-3 pb-2.5 pt-1 flex items-center justify-between">
                <div className="flex items-center gap-1 text-[var(--text-muted)]">
                  <button
                    type="button"
                    className="p-1.5 rounded-lg hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-xs"
                    title="Add Attachment / Media"
                  >
                    <FontAwesomeIcon icon={faPaperclip} className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMessage((prev) => `${prev} 👍 `)}
                    className="p-1.5 rounded-lg hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-xs"
                    title="Add Emoji"
                  >
                    <FontAwesomeIcon icon={faSmile} className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] text-[var(--text-muted)] ml-2 hidden sm:inline">
                    Markdown supported
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={!inputMessage.trim()}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                      inputMessage.trim()
                        ? 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] cursor-not-allowed opacity-60'
                    }`}
                  >
                    <span>Send</span>
                    <FontAwesomeIcon icon={faPaperPlane} className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
