import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Bookmark,
  Flag,
  Gamepad2,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import { safeHttpsLink } from "../lib/profileStyle.ts";
import type {
  LfgListing,
  Server,
  SocialPost,
  UserProfile,
  UserV3Extras,
} from "../types.ts";

interface SocialFeedViewProps {
  me: UserProfile;
  usersMap: Map<string, UserProfile>;
  servers: Server[];
  followingIds: string[];
  savedPostIds: string[];
  onFollowingChanged: (ids: string[]) => void;
  onSavedChanged: (ids: string[]) => void;
  onSelectProfile: (userId: string) => void;
  onReportPost: (post: SocialPost) => void;
  onUploadImage: (file: File) => Promise<string | null>;
}

export function SocialFeedView({
  me,
  usersMap,
  servers,
  followingIds,
  savedPostIds,
  onFollowingChanged,
  onSavedChanged,
  onSelectProfile,
  onReportPost,
  onUploadImage,
}: SocialFeedViewProps) {
  const [mode, setMode] = useState<"all" | "following" | "trending" | "saved">("all");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<"public" | "followers" | "community">("public");
  const [communityId, setCommunityId] = useState<string>(servers[0]?.id || "");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  const followingSet = useMemo(() => new Set(followingIds), [followingIds]);
  const savedSet = useMemo(() => new Set(savedPostIds), [savedPostIds]);
  const serverMap = useMemo(() => new Map(servers.map((s) => [s.id, s])), [servers]);

  const loadPosts = useCallback(async (activeMode: typeof mode) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/social/posts?mode=${encodeURIComponent(activeMode)}`, {
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as {
        posts?: SocialPost[];
        followingIds?: string[];
        savedPostIds?: string[];
        error?: string;
      };
      if (!resp.ok) {
        setError(data.error || "Could not load social feed.");
        return;
      }
      setPosts(data.posts || []);
      if (data.followingIds) onFollowingChanged(data.followingIds);
      if (data.savedPostIds) onSavedChanged(data.savedPostIds);
    } catch {
      setError("Network error while loading feed.");
    } finally {
      setLoading(false);
    }
  }, [onFollowingChanged, onSavedChanged]);

  useEffect(() => {
    void loadPosts(mode);
  }, [mode, loadPosts]);

  const handleUpload = async (file: File | undefined) => {
    if (!file || images.length >= 4) return;
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      if (url) setImages((prev) => [...prev, url].slice(0, 4));
    } finally {
      setUploading(false);
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed && images.length === 0) return;
    setPosting(true);
    setError(null);
    try {
      const resp = await fetch("/api/social/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          images,
          visibility,
          communityId: visibility === "community" ? communityId || null : null,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        post?: SocialPost;
        error?: string;
      };
      if (!resp.ok || !data.post) {
        setError(data.error || "Could not publish post.");
        return;
      }
      setContent("");
      setImages([]);
      if (mode === "all" || mode === "trending") {
        setPosts((prev) => [data.post!, ...prev]);
      } else {
        setMode("all");
      }
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    const resp = await fetch(`/api/social/posts/${encodeURIComponent(postId)}/like`, {
      method: "POST",
      credentials: "include",
    });
    if (!resp.ok) return;
    const data = (await resp.json()) as { post?: SocialPost };
    if (data.post) {
      setPosts((prev) => prev.map((p) => (p.id === postId ? data.post! : p)));
    }
  };

  const handleSave = async (postId: string) => {
    const resp = await fetch(`/api/social/posts/${encodeURIComponent(postId)}/save`, {
      method: "POST",
      credentials: "include",
    });
    if (!resp.ok) return;
    const data = (await resp.json()) as { savedPostIds?: string[] };
    if (data.savedPostIds) {
      onSavedChanged(data.savedPostIds);
      if (mode === "saved" && !data.savedPostIds.includes(postId)) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      }
    }
  };

  const handleFollow = async (targetUserId: string) => {
    const resp = await fetch(`/api/social/follow/${encodeURIComponent(targetUserId)}`, {
      method: "POST",
      credentials: "include",
    });
    if (!resp.ok) return;
    const data = (await resp.json()) as { followingIds?: string[] };
    if (data.followingIds) onFollowingChanged(data.followingIds);
  };

  const handleDelete = async (postId: string) => {
    const resp = await fetch(`/api/social/posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (resp.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    }
  };

  const handleComment = async (postId: string) => {
    const text = commentDraft.trim();
    if (!text) return;
    setCommentBusy(true);
    try {
      const resp = await fetch(`/api/social/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { post?: SocialPost };
      if (data.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? data.post! : p)));
        setCommentDraft("");
      }
    } finally {
      setCommentBusy(false);
    }
  };

  const isStaff = me.platformRole !== "member";

  return (
    <div className="view-enter flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Social Feed
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Updates, screenshots, and creator notes across your communities.
            </p>
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                ["all", "All"],
                ["following", "Following"],
                ["trending", "Trending"],
                ["saved", "Saved"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {/* Composer */}
        <form
          onSubmit={(e) => void handleCreatePost(e)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex items-start gap-3">
            <Avatar src={me.avatar} name={me.displayName} frame={me.avatarFrame} size="sm" />
            <div className="min-w-0 flex-1 space-y-3">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                maxLength={1500}
                placeholder="Share an update with #hashtags..."
                className="w-full resize-none bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {images.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {images.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                      <img src={url} alt="" className="h-20 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{uploading ? "Uploading..." : "Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading || images.length >= 4}
                      onChange={(e) => void handleUpload(e.target.files?.[0])}
                    />
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as "public" | "followers" | "community")
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                  >
                    <option value="public">Public</option>
                    <option value="followers">Followers</option>
                    <option value="community">Community</option>
                  </select>
                  {visibility === "community" && servers.length > 0 && (
                    <select
                      value={communityId}
                      onChange={(e) => setCommunityId(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                    >
                      {servers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={posting || uploading || (!content.trim() && images.length === 0)}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        </form>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Feed */}
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="skeleton-bar h-9 w-9 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <div className="skeleton-bar h-3 w-32 rounded" />
                    <div className="skeleton-bar h-2.5 w-20 rounded" />
                  </div>
                </div>
                <div className="skeleton-bar h-4 w-3/4 rounded" />
                <div className="skeleton-bar h-4 w-1/2 rounded" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 text-center">
            <p className="text-sm font-medium text-[var(--ink-primary)]">No posts yet</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {mode === "following"
                ? "Follow members from posts to build your following feed."
                : mode === "saved"
                  ? "Bookmark posts you want to revisit later."
                  : "Publish the first update above."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {posts.map((post) => {
              const author = usersMap.get(post.authorId);
              const liked = post.likes.includes(me.id);
              const saved = savedSet.has(post.id);
              const isOwn = post.authorId === me.id;
              const isFollowing = followingSet.has(post.authorId);
              const community = post.communityId ? serverMap.get(post.communityId) : null;
              const commentsOpen = openCommentsId === post.id;

              return (
                <article key={post.id} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(post.authorId)}
                      className="flex min-w-0 items-center gap-3 text-left"
                    >
                      <Avatar
                        src={author?.avatar || ""}
                        name={author?.displayName || "Member"}
                        frame={author?.avatarFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {author?.displayName || "Member"}
                        </p>
                        <p className="truncate text-xs text-[var(--ink-muted)]">
                          @{author?.username || "member"} ·{" "}
                          {new Date(post.createdAt).toLocaleString()}
                          {community ? ` · ${community.name}` : post.visibility !== "public" ? ` · ${post.visibility}` : ""}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {!isOwn && (
                        <button
                          type="button"
                          onClick={() => void handleFollow(post.authorId)}
                          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            isFollowing
                              ? "border-[var(--border-strong)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                              : "border-[var(--accent)]/50 text-[var(--accent-hover)] hover:bg-[var(--accent)]/10"
                          }`}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="h-3 w-3" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3 w-3" />
                              <span>Follow</span>
                            </>
                          )}
                        </button>
                      )}
                      {(isOwn || isStaff) && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(post.id)}
                          title="Delete post"
                          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {!isOwn && (
                        <button
                          type="button"
                          onClick={() => onReportPost(post)}
                          title="Report post"
                          className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {post.content && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                      {post.content}
                    </p>
                  )}

                  {post.images.length > 0 && (
                    <div
                      className={`mt-3 grid gap-2 ${
                        post.images.length === 1 ? "grid-cols-1" : "grid-cols-2"
                      }`}
                    >
                      {post.images.map((src, i) => (
                        <img
                          key={`${post.id}-img-${i}`}
                          src={src}
                          alt=""
                          className="max-h-80 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                        />
                      ))}
                    </div>
                  )}

                  {post.hashtags.length > 0 && (
                    <p className="mt-2.5 text-xs text-[var(--accent-hover)]">
                      {post.hashtags.map((t) => `#${t}`).join("  ")}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
                    <button
                      type="button"
                      onClick={() => void handleLike(post.id)}
                      className={`flex items-center gap-1.5 tabular-nums transition ${
                        liked ? "text-rose-400" : "hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
                      <span>{post.likes.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsId((cur) => (cur === post.id ? null : post.id))
                      }
                      className="flex items-center gap-1.5 tabular-nums hover:text-[var(--ink-primary)]"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>{post.comments.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSave(post.id)}
                      className={`ml-auto flex items-center gap-1.5 transition ${
                        saved ? "text-[var(--accent-hover)]" : "hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
                      <span>{saved ? "Saved" : "Save"}</span>
                    </button>
                  </div>

                  {commentsOpen && (
                    <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                      {post.comments.length > 0 && (
                        <div className="space-y-2">
                          {post.comments.map((c) => {
                            const cu = usersMap.get(c.authorId);
                            return (
                              <div key={c.id} className="flex items-start gap-2.5 text-xs">
                                <Avatar
                                  src={cu?.avatar || ""}
                                  name={cu?.displayName || "Member"}
                                  size="xs"
                                />
                                <div className="min-w-0 flex-1">
                                  <span className="font-semibold text-[var(--ink-primary)]">
                                    {cu?.displayName || "Member"}
                                  </span>{" "}
                                  <span className="text-[var(--ink-muted)]">
                                    {new Date(c.createdAt).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                  <p className="mt-0.5 text-[var(--ink-secondary)]">{c.content}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleComment(post.id);
                            }
                          }}
                          maxLength={500}
                          placeholder="Write a comment..."
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={commentBusy || !commentDraft.trim()}
                          onClick={() => void handleComment(post.id)}
                          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Gaming & LFG Hub
interface GamingHubViewProps {
  me: UserProfile;
  usersMap: Map<string, UserProfile>;
  userExtras: UserV3Extras;
  onExtrasUpdated: (extras: UserV3Extras) => void;
  onSelectProfile: (userId: string) => void;
}

export function GamingHubView({
  me,
  usersMap,
  userExtras,
  onExtrasUpdated,
  onSelectProfile,
}: GamingHubViewProps) {
  const [listings, setListings] = useState<LfgListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Personal gaming card state
  const [gamingStatus, setGamingStatus] = useState(userExtras.gamingStatus);
  const [favoriteGamesText, setFavoriteGamesText] = useState(userExtras.favoriteGames.join(", "));
  const [robloxUrl, setRobloxUrl] = useState(userExtras.robloxUrl);
  const [savingCard, setSavingCard] = useState(false);

  // New LFG form
  const [showCreate, setShowCreate] = useState(false);
  const [gameTitle, setGameTitle] = useState("");
  const [region, setRegion] = useState("Global");
  const [mode, setMode] = useState("Casual");
  const [summary, setSummary] = useState("");
  const [slotsTotal, setSlotsTotal] = useState(4);
  const [creating, setCreating] = useState(false);

  // Filters
  const [regionFilter, setRegionFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");

  useEffect(() => {
    setGamingStatus(userExtras.gamingStatus);
    setFavoriteGamesText(userExtras.favoriteGames.join(", "));
    setRobloxUrl(userExtras.robloxUrl);
  }, [userExtras]);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/gaming/lfg", { credentials: "include" });
      const data = (await resp.json().catch(() => ({}))) as {
        listings?: LfgListing[];
        error?: string;
      };
      if (!resp.ok) {
        setError(data.error || "Could not load LFG listings.");
        return;
      }
      setListings(data.listings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  const saveGamingCard = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCard(true);
    setError(null);
    setNotice(null);
    try {
      const games = favoriteGamesText
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean)
        .slice(0, 8);
      const resp = await fetch("/api/profile/extras", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gamingStatus: gamingStatus.trim(),
          favoriteGames: games,
          robloxUrl: robloxUrl.trim(),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        extras?: UserV3Extras;
        error?: string;
      };
      if (!resp.ok || !data.extras) {
        setError(data.error || "Could not update gaming profile.");
        return;
      }
      onExtrasUpdated(data.extras);
      setNotice("Gaming profile saved.");
    } finally {
      setSavingCard(false);
    }
  };

  const createListing = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const resp = await fetch("/api/gaming/lfg", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameTitle: gameTitle.trim(),
          region,
          mode,
          summary: summary.trim(),
          slotsTotal,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        listing?: LfgListing;
        error?: string;
      };
      if (!resp.ok || !data.listing) {
        setError(data.error || "Could not create squad listing.");
        return;
      }
      setListings((prev) => [data.listing!, ...prev]);
      setGameTitle("");
      setSummary("");
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const toggleJoin = async (id: string) => {
    setError(null);
    const resp = await fetch(`/api/gaming/lfg/${encodeURIComponent(id)}/join`, {
      method: "POST",
      credentials: "include",
    });
    const data = (await resp.json().catch(() => ({}))) as {
      listing?: LfgListing;
      error?: string;
    };
    if (!resp.ok || !data.listing) {
      setError(data.error || "Could not update squad membership.");
      return;
    }
    setListings((prev) => prev.map((l) => (l.id === id ? data.listing! : l)));
  };

  const deleteListing = async (id: string) => {
    const resp = await fetch(`/api/gaming/lfg/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (resp.ok) {
      setListings((prev) => prev.filter((l) => l.id !== id));
    }
  };

  const filtered = listings.filter((l) => {
    if (regionFilter !== "all" && l.region !== regionFilter) return false;
    if (modeFilter !== "all" && l.mode !== modeFilter) return false;
    return true;
  });

  const isStaff = me.platformRole !== "member";
  const safeRoblox = safeHttpsLink(robloxUrl);

  return (
    <div className="view-enter flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
              <Gamepad2 className="h-5 w-5 text-[var(--accent-hover)]" />
              <span>Gaming & LFG Hub</span>
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Set your gaming status and find squads across communities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreate ? "Close Form" : "Post Squad"}</span>
          </button>
        </header>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        {/* Personal Gaming Card */}
        <form
          onSubmit={(e) => void saveGamingCard(e)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Your Gaming Card</h2>
            {safeRoblox && (
              <a
                href={safeRoblox}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[var(--accent-hover)] hover:underline"
              >
                Open Roblox Profile
              </a>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-xs text-[var(--ink-muted)]">Playing / Status</span>
              <input
                value={gamingStatus}
                onChange={(e) => setGamingStatus(e.target.value)}
                maxLength={80}
                placeholder="e.g. Ranked Queue"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[var(--ink-muted)]">Favorite Games (comma-separated)</span>
              <input
                value={favoriteGamesText}
                onChange={(e) => setFavoriteGamesText(e.target.value)}
                placeholder="Valorant, Roblox, Minecraft"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[var(--ink-muted)]">Roblox Profile URL</span>
              <input
                value={robloxUrl}
                onChange={(e) => setRobloxUrl(e.target.value)}
                placeholder="https://www.roblox.com/users/..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCard}
              className="rounded-lg border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              {savingCard ? "Saving..." : "Save Card"}
            </button>
          </div>
        </form>

        {/* Create LFG Form */}
        {showCreate && (
          <form
            onSubmit={(e) => void createListing(e)}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3"
          >
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">New Looking-for-Group Post</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={gameTitle}
                onChange={(e) => setGameTitle(e.target.value)}
                maxLength={60}
                placeholder="Game title"
                className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              >
                <option value="Global">Global</option>
                <option value="NA">NA</option>
                <option value="EU">EU</option>
                <option value="APAC">APAC</option>
              </select>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              >
                <option value="Casual">Casual</option>
                <option value="Competitive">Competitive</option>
                <option value="Co-op">Co-op</option>
                <option value="Tournament">Tournament</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-3">
              <input
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                maxLength={180}
                placeholder="Short description (rank, mic required, start time...)"
                className="flex-1 min-w-[200px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
              <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                <span>Slots</span>
                <input
                  type="number"
                  min={2}
                  max={16}
                  value={slotsTotal}
                  onChange={(e) => setSlotsTotal(Number(e.target.value))}
                  className="w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2 py-2 text-xs tabular-nums text-[var(--ink-primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
              >
                {creating ? "Posting..." : "Publish Squad"}
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
            {filtered.length} open {filtered.length === 1 ? "squad" : "squads"}
          </p>
          <div className="flex items-center gap-2">
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
            >
              <option value="all">All regions</option>
              <option value="Global">Global</option>
              <option value="NA">NA</option>
              <option value="EU">EU</option>
              <option value="APAC">APAC</option>
            </select>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
            >
              <option value="all">All modes</option>
              <option value="Casual">Casual</option>
              <option value="Competitive">Competitive</option>
              <option value="Co-op">Co-op</option>
              <option value="Tournament">Tournament</option>
            </select>
          </div>
        </div>

        {/* Squad List */}
        {loading ? (
          <div className="space-y-2.5">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2"
              >
                <div className="skeleton-bar h-4 w-48 rounded" />
                <div className="skeleton-bar h-3 w-72 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-12 text-center text-sm text-[var(--ink-muted)]">
            No matching squads posted yet. Create one above to recruit teammates.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {filtered.map((item) => {
              const host = usersMap.get(item.creatorId);
              const joined = item.memberIds.includes(me.id);
              const full = item.memberIds.length >= item.slotsTotal;
              const isHost = item.creatorId === me.id;
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                        {item.gameTitle}
                      </h3>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {item.region} · {item.mode}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">{item.summary}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
                      <button
                        type="button"
                        onClick={() => onSelectProfile(item.creatorId)}
                        className="hover:text-[var(--ink-primary)] hover:underline"
                      >
                        Host: {host?.displayName || "Member"}
                      </button>
                      <span className="flex items-center gap-1 tabular-nums">
                        <Users className="h-3.5 w-3.5" />
                        {item.memberIds.length}/{item.slotsTotal}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!joined && full}
                      onClick={() => void toggleJoin(item.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                        joined
                          ? "border border-[var(--border-strong)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                          : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                      }`}
                    >
                      {joined ? "Leave" : full ? "Full" : "Join Squad"}
                    </button>
                    {(isHost || isStaff) && (
                      <button
                        type="button"
                        onClick={() => void deleteListing(item.id)}
                        title="Delete listing"
                        className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
