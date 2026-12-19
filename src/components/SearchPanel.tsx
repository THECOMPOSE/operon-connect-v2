import { useEffect, useState } from "react";
import { ArrowRight, Hash, Loader2, Search, X } from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import { formatTimestamp } from "../lib/format.tsx";
import type { SearchResult, UserProfile } from "../types.ts";

interface SearchPanelProps {
  serverId: string | null;
  channelId: string | null;
  usersMap: Map<string, UserProfile>;
  onClose: () => void;
  onJumpToMessage: (result: SearchResult) => void;
  initialQuery?: string;
}

const FILTER_SUGGESTIONS = [
  { label: "from:", hint: "sender" },
  { label: "in:", hint: "channel" },
  { label: "has:image", hint: "images" },
  { label: "has:file", hint: "attachments" },
  { label: "has:link", hint: "URLs" },
  { label: "has:pin", hint: "pinned" },
  { label: "has:reaction", hint: "reacted" },
];

export function SearchPanel({
  serverId,
  channelId,
  usersMap,
  onClose,
  onJumpToMessage,
  initialQuery = "",
}: SearchPanelProps) {
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<"all" | "server" | "channel">("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (trimmed) params.set("q", trimmed);
        if (scope === "server" && serverId) params.set("serverId", serverId);
        if (scope === "channel" && channelId) params.set("channelId", channelId);

        const resp = await fetch(`/api/search?${params.toString()}`, {
          credentials: "include",
        });
        if (resp.ok) {
          const data = (await resp.json()) as { results?: SearchResult[] };
          setResults(data.results || []);
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, scope, serverId, channelId]);

  const appendFilter = (token: string) => {
    setQuery((prev) => {
      const next = prev.trim();
      return next ? `${next} ${token}` : token;
    });
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] sm:w-88 lg:w-96">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Search Messages</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 border-b border-[var(--border-subtle)] p-3.5">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 focus-within:border-[var(--accent)]">
          <Search className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search everywhere (free)..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-rail)] p-1">
          {(["all", "server", "channel"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setScope(mode)}
              disabled={(mode === "server" && !serverId) || (mode === "channel" && !channelId)}
              className={`flex-1 rounded-md px-2.5 py-1 text-xs font-medium capitalize transition disabled:opacity-40 ${
                scope === mode
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
              }`}
            >
              {mode === "all" ? "All Servers" : mode === "server" ? "This Server" : "Channel"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_SUGGESTIONS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => appendFilter(f.label)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-2 flex items-center justify-between px-1 text-xs text-[var(--ink-muted)]">
          <span className="tabular-nums">
            {loading ? "Searching..." : `${results.length} result${results.length === 1 ? "" : "s"}`}
          </span>
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        </div>

        <div className="space-y-2">
          {results.map((item) => {
            const author = usersMap.get(item.authorId);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onJumpToMessage(item)}
                className="group w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span className="flex min-w-0 items-center gap-1 truncate">
                    <Hash className="h-3 w-3 shrink-0" />
                    <span className="truncate font-medium text-[var(--ink-secondary)]">
                      {item.channelName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.serverName}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-100" />
                </div>

                <div className="flex items-start gap-2.5">
                  <Avatar
                    src={author?.avatar}
                    name={author?.displayName || item.authorName}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                        {author?.displayName || item.authorName}
                      </span>
                      <span className="shrink-0 text-[10px] tabular-nums text-[var(--ink-muted)]">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {item.content || `${item.attachments.length} attachment(s)`}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}

          {!loading && results.length === 0 && (
            <div className="py-12 text-center">
              <Search className="mx-auto mb-2 h-6 w-6 text-[var(--ink-muted)]" />
              <p className="text-sm font-medium text-[var(--ink-secondary)]">No messages matched</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Try keywords or filters like from: or has:image.
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
