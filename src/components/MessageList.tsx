import { useEffect, useRef, useState } from "react";
import {
  CornerUpLeft,
  Download,
  FileText,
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
  onReply: (msg: Message) => void;
  onOpenThread: (msg: Message) => void;
  onReact: (messageId: string, emoji: string, isSuper?: boolean) => void;
  onPin: (messageId: string) => void;
  onEdit: (messageId: string, content: string) => Promise<void>;
  onDelete: (messageId: string) => void;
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
  onReply,
  onOpenThread,
  onReact,
  onPin,
  onEdit,
  onDelete,
  onOpenProfile,
  onAddCustomEmoji,
  compact = false,
}: MessageListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [reactionTargetId, setReactionTargetId] = useState<string | null>(null);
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
          const author = usersMap.get(msg.authorId);
          const authorName =
            (server && author?.nicknames[server.id]) || author?.displayName || "Member";
          const prev = idx > 0 ? messages[idx - 1] : null;
          const isGrouped =
            Boolean(prev) &&
            !msg.replyToId &&
            prev!.authorId === msg.authorId &&
            msg.createdAt - prev!.createdAt < 5 * 60 * 1000;
          const replyTarget = msg.replyToId ? messagesById.get(msg.replyToId) : null;
          const replyAuthor = replyTarget ? usersMap.get(replyTarget.authorId) : null;
          const threadInfo = threadCounts[msg.id];
          const canEdit = msg.authorId === meId;
          const canDelete =
            msg.authorId === meId || (server && server.ownerId === meId);
          const isHighlighted = highlightedId === msg.id;

          return (
            <div
              key={msg.id}
              id={`msg-${msg.id}`}
              className={`group relative rounded-lg px-2 py-1 transition-colors hover:bg-[var(--bg-hover)]/45 ${
                isGrouped ? "" : "mt-3 pt-1.5"
              } ${isHighlighted ? "message-highlight" : ""}`}
            >
              {replyTarget && (
                <div className="mb-1 flex items-center gap-2 pl-12 text-xs text-[var(--ink-muted)]">
                  <CornerUpLeft className="h-3 w-3 shrink-0" />
                  <span className="font-medium text-[var(--ink-secondary)]">
                    @{replyAuthor?.displayName || "Member"}
                  </span>
                  <span className="truncate">
                    {replyTarget.content || "Attachment"}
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
                    onClick={() => author && onOpenProfile(author)}
                    className="mt-0.5 shrink-0 focus:outline-none"
                  >
                    <Avatar
                      src={author?.avatar}
                      name={authorName}
                      size="md"
                      frame={author?.avatarFrame || "none"}
                      status={onlineSet.has(msg.authorId) ? author?.status || "online" : "offline"}
                    />
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  {!isGrouped && (
                    <div className="mb-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => author && onOpenProfile(author)}
                        className="text-[14.5px] font-semibold text-[var(--ink-primary)] hover:underline"
                      >
                        {authorName}
                      </button>
                      {author?.tag && (
                        <span
                          className="text-[10.5px] font-semibold tracking-wide"
                          style={{ color: author.themeAccent || "var(--accent-hover)" }}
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
                    <>
                      {msg.content && (
                        <div className="text-[var(--ink-primary)]">
                          <MessageContent content={msg.content} />
                          {msg.editedAt && (
                            <span className="ml-1 text-[10px] text-[var(--ink-muted)]">
                              (edited)
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {msg.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2.5">
                      {msg.attachments.map((att) => {
                        if (att.kind === "image") {
                          return (
                            <a
                              key={att.id}
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-rail)]"
                            >
                              <img
                                src={att.url}
                                alt={att.name}
                                className="max-h-72 max-w-sm object-contain"
                              />
                            </a>
                          );
                        }
                        if (att.kind === "video") {
                          return (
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
                <button
                  type="button"
                  title={msg.pinned ? "Unpin" : "Pin message"}
                  onClick={() => onPin(msg.id)}
                  className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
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
