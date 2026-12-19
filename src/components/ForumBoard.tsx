import { useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Unlock,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import { formatTimestamp } from "../lib/format.tsx";
import { resolveMemberPresentation } from "../lib/profileStyle.ts";
import type { Channel, Message, Server, UserProfile } from "../types.ts";

interface ForumBoardProps {
  channel: Channel;
  server: Server;
  posts: Message[];
  threadCounts: Record<string, { count: number; lastAt: number }>;
  usersMap: Map<string, UserProfile>;
  meId: string;
  canModerate: boolean;
  defaultTags: string[];
  onCreatePost: (input: { title: string; content: string; tags: string[] }) => Promise<void>;
  onOpenPost: (post: Message) => void;
  onUpdatePostMeta: (
    postId: string,
    patch: { locked?: boolean; archived?: boolean; tags?: string[] },
  ) => Promise<void>;
}

export function ForumBoard({
  channel,
  server,
  posts,
  threadCounts,
  usersMap,
  meId,
  canModerate,
  defaultTags,
  onCreatePost,
  onOpenPost,
  onUpdatePostMeta,
}: ForumBoardProps) {
  const availableTags = channel.forumTags && channel.forumTags.length > 0 ? channel.forumTags : defaultTags;
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState("All");
  const [sort, setSort] = useState<"recent" | "active" | "top">("recent");
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts
      .filter((p) => {
        if (!showArchived && p.forumMeta?.archived) return false;
        if (activeTag !== "All" && !(p.forumMeta?.tags || []).includes(activeTag)) return false;
        if (q) {
          const hitTitle = (p.forumMeta?.title || "").toLowerCase().includes(q);
          const hitBody = p.content.toLowerCase().includes(q);
          if (!hitTitle && !hitBody) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === "active") {
          const lastA = threadCounts[a.id]?.lastAt || a.createdAt;
          const lastB = threadCounts[b.id]?.lastAt || b.createdAt;
          return lastB - lastA;
        }
        if (sort === "top") {
          const countA = threadCounts[a.id]?.count || 0;
          const countB = threadCounts[b.id]?.count || 0;
          return countB - countA || b.createdAt - a.createdAt;
        }
        return b.createdAt - a.createdAt;
      });
  }, [posts, search, activeTag, sort, showArchived, threadCounts]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev,
    );
  };

  const submitPost = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    await onCreatePost({ title: title.trim(), content: body.trim(), tags: selectedTags });
    setBusy(false);
    setTitle("");
    setBody("");
    setSelectedTags([]);
    setCreating(false);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-main)]">
      {/* Toolbar */}
      <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[200px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search posts in ${channel.name}...`}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] py-2 pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "recent" | "active" | "top")}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-medium text-[var(--ink-primary)] focus:outline-none"
            >
              <option value="recent">Newest</option>
              <option value="active">Recently active</option>
              <option value="top">Most discussed</option>
            </select>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                showArchived
                  ? "border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {showArchived ? "Hiding active only" : "Show archived"}
            </button>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Post</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {["All", ...availableTags].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag)}
              className={`pb-0.5 font-medium transition ${
                activeTag === tag
                  ? "border-b-2 border-[var(--accent)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Post list */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <MessageSquare className="mb-3 h-8 w-8 text-[var(--ink-muted)]" />
            <p className="text-sm font-medium text-[var(--ink-primary)]">No forum posts yet</p>
            <p className="mt-1 max-w-sm text-xs text-[var(--ink-muted)]">
              Start a structured discussion with tags, replies, and full search indexing.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-2.5">
            {filtered.map((post) => {
              const author = usersMap.get(post.authorId);
              const pres = resolveMemberPresentation(author, server.id);
              const count = threadCounts[post.id]?.count || 0;
              const isAuthorOrMod = post.authorId === meId || canModerate;
              const titleText = post.forumMeta?.title || post.content.slice(0, 60) || "Untitled Post";

              return (
                <div
                  key={post.id}
                  onClick={() => onOpenPost(post)}
                  className="group cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]/75"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                          {titleText}
                        </h3>
                        {post.forumMeta?.locked && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                            <Lock className="h-3 w-3" />
                            Locked
                          </span>
                        )}
                        {post.forumMeta?.archived && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                            <Archive className="h-3 w-3" />
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-[var(--ink-secondary)]">
                        {post.content}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                          <Avatar src={pres.avatar} name={pres.displayName} size="xs" />
                          <span>{pres.displayName}</span>
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">{formatTimestamp(post.createdAt)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-[var(--accent-hover)]">
                          <MessageSquare className="h-3 w-3" />
                          {count} repl{count === 1 ? "y" : "ies"}
                        </span>
                        {(post.forumMeta?.tags || []).length > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[var(--ink-secondary)]">
                              {post.forumMeta!.tags.join(" · ")}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {isAuthorOrMod && (
                      <div
                        className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title={post.forumMeta?.locked ? "Unlock post" : "Lock post"}
                          onClick={() =>
                            void onUpdatePostMeta(post.id, { locked: !post.forumMeta?.locked })
                          }
                          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-main)] hover:text-[var(--ink-primary)]"
                        >
                          {post.forumMeta?.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          title={post.forumMeta?.archived ? "Restore post" : "Archive post"}
                          onClick={() =>
                            void onUpdatePostMeta(post.id, { archived: !post.forumMeta?.archived })
                          }
                          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-main)] hover:text-[var(--ink-primary)]"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create post modal */}
      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setCreating(false)}
        >
          <form
            onSubmit={(e) => void submitPost(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                New Forum Post in #{channel.name}
              </h3>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Post title"
              required
              maxLength={100}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div>
              <p className="mb-1.5 text-xs font-medium text-[var(--ink-muted)]">Tags (up to 5)</p>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your post..."
              required
              rows={5}
              maxLength={4000}
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {busy ? "Posting..." : "Publish Post"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
