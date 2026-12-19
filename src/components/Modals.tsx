import { useState } from "react";
import { Hash, Loader2, Search, Volume2, X } from "lucide-react";
import type {
  Channel,
  DirectMessageChannel,
  FreeBanner,
  Server,
  UserProfile,
} from "../types.ts";

interface ServerCreateJoinModalProps {
  onClose: () => void;
  onCreate: (name: string, description: string) => Promise<void>;
  onJoin: (inviteCode: string) => Promise<void>;
}

export function ServerCreateJoinModal({
  onClose,
  onCreate,
  onJoin,
}: ServerCreateJoinModalProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "create") {
        if (!name.trim()) throw new Error("Enter a server name.");
        await onCreate(name.trim(), description.trim());
      } else {
        if (!inviteCode.trim()) throw new Error("Enter an invite code.");
        await onJoin(inviteCode.trim());
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
            {mode === "create" ? "Create a Server" : "Join a Server"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 flex gap-1 rounded-lg bg-[var(--bg-rail)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("create");
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              mode === "create"
                ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
            }`}
          >
            Create New
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("join");
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              mode === "join"
                ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
            }`}
          >
            Join by Invite
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === "create" ? (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--ink-secondary)]">
                  Server Name
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My Community"
                  maxLength={60}
                  autoFocus
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--ink-secondary)]">
                  Description (optional)
                </span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={240}
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <p className="text-xs text-[var(--ink-muted)]">
                Starts with Level 3 perks, custom vanity invite, 384 kbps voice, and 4K 60fps screen share included free.
              </p>
            </>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Invite Code
              </span>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="operon-hq or design-craft"
                autoFocus
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === "create" ? "Create Server" : "Join Server"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateChannelModalProps {
  serverName: string;
  initialType?: "text" | "voice";
  onClose: () => void;
  onCreate: (input: { name: string; type: "text" | "voice"; category: string; topic: string }) => Promise<void>;
}

export function CreateChannelModal({
  serverName,
  initialType = "text",
  onClose,
  onCreate,
}: CreateChannelModalProps) {
  const [type, setType] = useState<"text" | "voice">(initialType);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(
    initialType === "voice" ? "Voice Channels" : "Text Channels",
  );
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreate({ name: name.trim(), type, category: category.trim(), topic: topic.trim() });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">Create Channel</h2>
            <p className="text-xs text-[var(--ink-muted)]">in {serverName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["text", "voice"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setCategory(t === "voice" ? "Voice Channels" : "Text Channels");
                }}
                className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium capitalize transition ${
                  type === t
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {t === "text" ? <Hash className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{t}</span>
              </button>
            ))}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Channel Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "text" ? "new-channel" : "Lounge"}
              maxLength={40}
              autoFocus
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Category</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={32}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Topic (optional)</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={200}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              Create Channel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ServerSettingsModalProps {
  server: Server;
  freeBanners: FreeBanner[];
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
}

export function ServerSettingsModal({
  server,
  freeBanners,
  onClose,
  onSave,
}: ServerSettingsModalProps) {
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description);
  const [inviteCode, setInviteCode] = useState(server.inviteCode);
  const [banner, setBanner] = useState(server.banner);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave({ name, description, inviteCode, banner });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">Server Settings</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Boost Level 3 active free · All vanity & HD perks unlocked
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Vanity Invite Code</span>
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              maxLength={40}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={240}
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          <div>
            <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Server Banner</p>
            <div className="grid grid-cols-3 gap-2">
              {freeBanners.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBanner(b.url)}
                  className={`overflow-hidden rounded-lg border ${
                    banner === b.url ? "border-[var(--accent)]" : "border-[var(--border-subtle)]"
                  }`}
                >
                  <img src={b.url} alt={b.name} className="h-12 w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              Save Server
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface QuickSwitcherModalProps {
  servers: Server[];
  channels: Channel[];
  dms: DirectMessageChannel[];
  users: UserProfile[];
  meId: string;
  onClose: () => void;
  onSelectChannel: (serverId: string, channelId: string) => void;
  onOpenDmWith: (userId: string) => void;
  onOpenSearch: (query: string) => void;
}

export function QuickSwitcherModal({
  servers,
  channels,
  dms,
  users,
  meId,
  onClose,
  onSelectChannel,
  onOpenDmWith,
  onOpenSearch,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const serverMap = new Map(servers.map((s) => [s.id, s]));

  const matchingChannels = channels.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || (serverMap.get(c.serverId)?.name.toLowerCase().includes(q) ?? false),
  );
  const matchingUsers = users.filter(
    (u) =>
      u.id !== meId &&
      (!q || u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--ink-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to channel, user, or search all messages..."
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                onOpenSearch(query.trim());
                onClose();
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onOpenSearch(query.trim());
                onClose();
              }}
              className="mb-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-[var(--accent-hover)] hover:bg-[var(--bg-hover)]"
            >
              <Search className="h-4 w-4" />
              <span>Search all messages for &ldquo;{query.trim()}&rdquo;</span>
            </button>
          )}

          {matchingChannels.slice(0, 8).map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                onSelectChannel(ch.serverId, ch.id);
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2 truncate">
                {ch.type === "voice" ? (
                  <Volume2 className="h-4 w-4 text-[var(--ink-muted)]" />
                ) : (
                  <Hash className="h-4 w-4 text-[var(--ink-muted)]" />
                )}
                <span className="truncate font-medium">{ch.name}</span>
              </span>
              <span className="shrink-0 text-xs text-[var(--ink-muted)]">
                {serverMap.get(ch.serverId)?.name}
              </span>
            </button>
          ))}

          {matchingUsers.slice(0, 5).map((u) => {
            const hasDm = dms.some((dm) => dm.participantIds.includes(u.id));
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  onOpenDmWith(u.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span className="truncate font-medium">{u.displayName}</span>
                <span className="text-xs text-[var(--ink-muted)]">
                  {hasDm ? "Open DM" : "Start DM"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
