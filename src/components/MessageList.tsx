import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Bookmark,
  Bot,
  Check,
  Copy,
  CornerUpLeft,
  Download,
  Eye,
  FileText,
  Flag,
  Hash,
  MessageSquare,
  Pencil,
  Pin,
  SmilePlus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import { EmojiPicker } from "./EmojiPicker.tsx";
import { MessageContent, formatBytes, formatTimeShort, formatTimestamp } from "../lib/format.tsx";
import {
  getNameFontClass,
  getNameGradientStyle,
  resolveMemberPresentation,
} from "../lib/profileStyle.ts";
import type { CustomEmoji, Message, Server, UserProfile } from "../types.ts";

interface MessageListProps {
  channelName: string;
  channelTopic: string;
  isDm: boolean;
  messages: Message[];
  threadCounts: Record<string, { count: number; lastAt: number }>;
  usersMap: Map<string, UserProfile>;
  onlineSet: Set<string>;
  meId: string;
  server: Server | null;
  emojis: CustomEmoji[];
  highlightedId: string | null;
  bookmarkedIds?: Set<string>;
  blockedIds?: Set<string>;
  blurMedia?: boolean;
  canDeleteAny?: boolean;
  onReply: (msg: Message) => void;
  onOpenThread: (msg: Message) => void;
  onReact: (messageId: string, emoji: string, isSuper?: boolean) => void;
  onPin: (messageId: string) => void;
  onBookmark?: (messageId: string) => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onEdit: (messageId: string, content: string) => Promise<void>;
  onDelete: (messageId: string) => void;
  onCopyMessage?: (content: string) => void;
  onReportMessage?: (msg: Message) => void;
  onOpenProfile: (user: UserProfile) => void;
  onAddCustomEmoji: (name: string, symbol: string) => Promise<void>;
  compact?: boolean;
}

export function MessageList({
  channelName,
  channelTopic,
  isDm,
  messages,
  threadCounts,
  usersMap,
  onlineSet,
  meId,
  server,
  emojis,
  highlightedId,
  bookmarkedIds,
  blockedIds,
  blurMedia = false,
  canDeleteAny = false,
  onReply,
  onOpenThread,
  onReact,
  onPin,
  onBookmark,
  onVotePoll,
  onEdit,
  onDelete,
  onCopyMessage,
  onReportMessage,
  onOpenProfile,
  onAddCustomEmoji,
  compact = false,
}: MessageListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [reactionTargetId, setReactionTargetId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedBlocked, setRevealedBlocked] = useState<Set<string>>(new Set());
  const [revealedMedia, setRevealedMedia] = useState<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesById = new Map(messages.map((m) => [m.id, m]));

  useEffect(() => {
    if (highlightedId) {
      const el = document.getElementById(`msg-${highlightedId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, highlightedId]);

  const submitEdit = async (msgId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    await onEdit(msgId, trimmed);
    setEditingId(null);
    setEditDraft("");
  };

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-5 sm:px-6"
      onClick={() => {
        if (reactionTargetId) setReactionTargetId(null);
      }}
    >
      {!compact && (
        <div className="mb-6 border-b border-[var(--border-subtle)] pb-5">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--ink-primary)]">
            {isDm ? <MessageSquare className="h-6 w-6" /> : <Hash className="h-6 w-6" />}
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
            {isDm ? channelName : `Welcome to #${channelName}`}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
            {channelTopic || "This is the beginning of the conversation."}
          </p>
        </div>
      )}

      <div className="space-y-0.5">
        {messages.map((msg, idx) => {
          const isBlockedMsg = Boolean(
            !msg.authorOverride && blockedIds?.has(msg.authorId) && !revealedBlocked.has(msg.id),
          );
          if (isBlockedMsg) {
            return (
              <div
                key={msg.id}
                className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]/35"
              >
                <span>Message from blocked user</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setRevealedBlocked((prev) => new Set(prev).add(msg.id))}
                  className="font-medium text-[var(--ink-secondary)] hover:underline"
                >
                  Show anyway
                </button>
              </div>
            );
          }

          const author = msg.authorOverride ? undefined : usersMap.get(msg.authorId);
          const pres = resolveMemberPresentation(author, server?.id);
          const authorName = msg.authorOverride?.name || pres.displayName;
          const authorAvatar = msg.authorOverride?.avatar || pres.avatar;
          const prev = idx > 0 ? messages[idx - 1] : null;
          const isGrouped =
            Boolean(prev) &&
            !msg.replyToId &&
            !msg.poll &&
            !prev!.poll &&
            !msg.authorOverride &&
            !prev!.authorOverride &&
            prev!.authorId === msg.authorId &&
            msg.createdAt - prev!.createdAt < 5 * 60 * 1000;
          const replyTarget = msg.replyToId ? messagesById.get(msg.replyToId) : null;
          const replyAuthor = replyTarget ? usersMap.get(replyTarget.authorId) : null;
          const threadInfo = threadCounts[msg.id];
          const canEdit = msg.authorId === meId && !msg.authorOverride;
          const canDelete = msg.authorId === meId || canDeleteAny;
          const isHighlighted = highlightedId === msg.id;
          const isBookmarked = Boolean(bookmarkedIds?.has(msg.id));

          return (
            <div
              key={msg.id}
              id={`msg-${msg.id}`}
              className={`msg-row-spaced group relative rounded-lg px-2 py-1 transition-colors hover:bg-[var(--bg-hover)]/45 ${
                isGrouped ? "" : "msg-row-head mt-3 pt-1.5"
              } ${isHighlighted ? "message-highlight" : ""}`}
            >
              {replyTarget && (
                <div className="mb-1 flex items-center gap-2 pl-12 text-xs text-[var(--ink-muted)]">
                  <CornerUpLeft className="h-3 w-3 shrink-0" />
                  <span className="font-medium text-[var(--ink-secondary)]">
                    @{replyTarget.authorOverride?.name || replyAuthor?.displayName || "Member"}
                  </span>
                  <span className="truncate">
                    {replyTarget.content || replyTarget.poll?.question || "Attachment"}
                  </span>
                </div>
              )}

              <div className="flex items-start gap-3.5">
                {isGrouped ? (
                  <span className="mt-1 w-10 shrink-0 text-right font-mono text-[10px] tabular-nums text-[var(--ink-muted)] opacity-0 transition group-hover:opacity-100">
                    {formatTimeShort(msg.createdAt)}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!author}
                    onClick={() => author && onOpenProfile(author)}
                    className="mt-0.5 shrink-0 focus:outline-none disabled:cursor-default"
                  >
                    <Avatar
                      src={authorAvatar}
                      name={authorName}
                      size="md"
                      frame={author ? pres.avatarFrame : "none"}
                      status={author && onlineSet.has(msg.authorId) ? author.status : undefined}
                    />
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  {!isGrouped && (
                    <div className="mb-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        disabled={!author}
                        onClick={() => author && onOpenProfile(author)}
                        className={`text-[14.5px] font-semibold text-[var(--ink-primary)] hover:underline disabled:cursor-default disabled:no-underline ${
                          author ? getNameFontClass(author.nameFont) : ""
                        }`}
                        style={author ? getNameGradientStyle(author) : undefined}
                      >
                        {authorName}
                      </button>
                      {msg.authorOverride?.isBot && (
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--accent-hover)]">
                          <Bot className="h-3 w-3" />
                          Bot
                        </span>
                      )}
                      {author?.tag && (
                        <span
                          className="text-[10.5px] font-semibold tracking-wide"
                          style={{ color: pres.accent }}
                        >
                          {author.tag}
                        </span>
                      )}
                      <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                        {formatTimestamp(msg.createdAt)}
                      </span>
                      {msg.pinned && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                          <Pin className="h-3 w-3" />
                          Pinned
                        </span>
                      )}
                      {isBookmarked && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-hover)]">
                          <Bookmark className="h-3 w-3 fill-current" />
                          Saved
                        </span>
                      )}
                    </div>
                  )}

                  {editingId === msg.id ? (
                    <div className="mt-1 space-y-2">
                      <textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        maxLength={4000}
                        rows={3}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void submitEdit(msg.id);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        className="w-full resize-none rounded-lg border border-[var(--accent)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none"
                      />
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => void submitEdit(msg.id)}
                          className="rounded-md bg-[var(--accent)] px-3 py-1 font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-md px-2.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    msg.content && (
                      <div className="chat-prose text-[var(--ink-primary)]">
                        <MessageContent content={msg.content} />
                        {msg.editedAt && (
                          <span className="ml-1 text-[10px] text-[var(--ink-muted)]">(edited)</span>
                        )}
                      </div>
                    )
                  )}

                  {msg.poll && (() => {
                    const totalVotes = msg.poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
                    const expired = Boolean(msg.poll.expiresAt && msg.poll.expiresAt <= Date.now());
                    return (
                      <div className="mt-2 max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                        <div className="mb-2.5 flex items-start gap-2">
                          <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[var(--ink-primary)]">
                              {msg.poll.question}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                              {totalVotes} vote{totalVotes === 1 ? "" : "s"}
                              {" · "}
                              {msg.poll.multiSelect ? "Multi-select" : "Single choice"}
                              {msg.poll.expiresAt && (
                                <>
                                  {" · "}
                                  {expired
                                    ? "Closed"
                                    : `Closes ${formatTimestamp(msg.poll.expiresAt)}`}
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          {msg.poll.options.map((opt) => {
                            const voted = opt.voterIds.includes(meId);
                            const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={expired || !onVotePoll}
                                onClick={() => onVotePoll?.(msg.id, opt.id)}
                                className={`relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-xs transition disabled:cursor-default ${
                                  voted
                                    ? "border-[var(--accent)]/70 bg-[var(--bg-main)]"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-main)]/70 hover:border-[var(--border-strong)]"
                                }`}
                              >
                                <div
                                  className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent)]/18 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                                    {voted && <Check className="h-3.5 w-3.5 text-[var(--accent-hover)]" />}
                                    <span>{opt.text}</span>
                                  </span>
                                  <span className="font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
                                    {opt.voterIds.length} ({pct}%)
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {msg.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2.5">
                      {msg.attachments.map((att) => {
                        const shouldBlur = blurMedia && (att.kind === "image" || att.kind === "video") && !revealedMedia.has(att.id);
                        if (att.kind === "image") {
                          return shouldBlur ? (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setRevealedMedia((prev) => new Set(prev).add(att.id))}
                              className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-rail)]"
                            >
                              <img src={att.url} alt={att.name} className="max-h-72 max-w-sm object-contain blur-xl" />
                              <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/35 text-xs font-medium text-white">
                                <Eye className="h-4 w-4" />
                                Click to reveal image
                              </span>
                            </button>
                          ) : (
                            <a
                              key={att.id}
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-rail)]"
                            >
                              <img src={att.url} alt={att.name} className="max-h-72 max-w-sm object-contain" />
                            </a>
                          );
                        }
                        if (att.kind === "video") {
                          return shouldBlur ? (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => setRevealedMedia((prev) => new Set(prev).add(att.id))}
                              className="flex h-36 w-64 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              <Eye className="h-4 w-4" />
                              Click to reveal video
                            </button>
                          ) : (
                            <video
                              key={att.id}
                              src={att.url}
                              controls
                              className="max-h-72 max-w-md rounded-xl border border-[var(--border-subtle)] bg-black"
                            />
                          );
                        }
                        if (att.kind === "audio") {
                          return (
                            <div
                              key={att.id}
                              className="w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                            >
                              <p className="mb-1.5 truncate text-xs font-medium text-[var(--ink-primary)]">
                                {att.name}
                              </p>
                              <audio src={att.url} controls className="w-full" />
                            </div>
                          );
                        }
                        return (
                          <a
                            key={att.id}
                            href={att.url}
                            download={att.name}
                            className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 transition hover:border-[var(--border-strong)]"
                          >
                            <FileText className="h-5 w-5 shrink-0 text-[var(--accent-hover)]" />
                            <div className="min-w-0">
                              <p className="max-w-52 truncate text-xs font-medium text-[var(--ink-primary)]">
                                {att.name}
                              </p>
                              <p className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                                {formatBytes(att.size)}
                              </p>
                            </div>
                            <Download className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {msg.reactions.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.reactions.map((r) => {
                        const reacted = r.users.includes(meId);
                        return (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => onReact(msg.id, r.emoji, r.superCount > 0)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs transition ${
                              reacted
                                ? "border-[var(--accent)]/60 bg-[var(--accent)]/18 text-[var(--ink-primary)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                            } ${r.superCount > 0 ? "super-reaction-burst" : ""}`}
                          >
                            <span>{r.emoji}</span>
                            {r.superCount > 0 && (
                              <Sparkles className="h-3 w-3 text-[var(--accent-hover)]" />
                            )}
                            <span className="tabular-nums">{r.users.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!compact && threadInfo && (
                    <button
                      type="button"
                      onClick={() => onOpenThread(msg)}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent-hover)] transition hover:bg-[var(--bg-surface)]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        {threadInfo.count} repl{threadInfo.count === 1 ? "y" : "ies"}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Floating hover action toolbar */}
              <div
                className={`absolute -top-3 right-2 z-20 flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5 shadow-lg transition ${
                  reactionTargetId === msg.id
                    ? "opacity-100"
                    : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100"
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  title="React"
                  onClick={() =>
                    setReactionTargetId((prevId) => (prevId === msg.id ? null : msg.id))
                  }
                  className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                >
                  <SmilePlus className="h-3.5 w-3.5" />
                </button>
                {!compact && (
                  <>
                    <button
                      type="button"
                      title="Reply"
                      onClick={() => onReply(msg)}
                      className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <CornerUpLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Open thread"
                      onClick={() => onOpenThread(msg)}
                      className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                {onBookmark && (
                  <button
                    type="button"
                    title={isBookmarked ? "Remove bookmark" : "Bookmark message"}
                    onClick={() => onBookmark(msg.id)}
                    className={`rounded-md p-1.5 hover:bg-[var(--bg-hover)] ${
                      isBookmarked ? "text-[var(--accent-hover)]" : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? "fill-current" : ""}`} />
                  </button>
                )}
                <button
                  type="button"
                  title={msg.pinned ? "Unpin" : "Pin message"}
                  onClick={() => onPin(msg.id)}
                  className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                {msg.content && (
                  <button
                    type="button"
                    title="Copy message"
                    onClick={() => {
                      if (onCopyMessage) {
                        onCopyMessage(msg.content);
                      } else {
                        void navigator.clipboard?.writeText(msg.content);
                      }
                      setCopiedId(msg.id);
                      window.setTimeout(() => {
                        setCopiedId((cur) => (cur === msg.id ? null : cur));
                      }, 1500);
                    }}
                    className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    {copiedId === msg.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                {onReportMessage && msg.authorId !== meId && !msg.authorOverride && (
                  <button
                    type="button"
                    title="Report message"
                    onClick={() => onReportMessage(msg)}
                    className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-amber-500/15 hover:text-amber-300"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    title="Edit"
                    onClick={() => {
                      setEditingId(msg.id);
                      setEditDraft(msg.content);
                    }}
                    className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => onDelete(msg.id)}
                    className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}

                {reactionTargetId === msg.id && (
                  <div className="absolute right-0 top-9 z-30">
                    <EmojiPicker
                      emojis={emojis}
                      allowSuper
                      onSelect={(symbol, isSuper) => onReact(msg.id, symbol, isSuper)}
                      onAddCustomEmoji={onAddCustomEmoji}
                      onClose={() => setReactionTargetId(null)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div ref={bottomRef} />
    </div>
  );
}
