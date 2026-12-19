import { useEffect, useState, type FormEvent } from "react";
import {
  BarChart3,
  Clock,
  Compass,
  Copy,
  Check,
  Hash,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
  Volume2,
  Webhook,
  X,
} from "lucide-react";
import {
  ALL_PERMISSIONS,
  PERMISSION_LABELS,
  type Channel,
  type ChannelType,
  type DirectMessageChannel,
  type FreeBanner,
  type PollData,
  type PublicServer,
  type Role,
  type RolePermission,
  type Server,
  type UserProfile,
} from "../types.ts";
import { clientHasPermission } from "../lib/profileStyle.ts";
import { Avatar } from "./Avatar.tsx";

/* ----------------------------------------------------------- Create/Join Server */
interface ServerCreateJoinModalProps {
  discoveryCategories: string[];
  onClose: () => void;
  onCreate: (input: {
    name: string;
    description: string;
    isPublic: boolean;
    discoveryCategory: string;
  }) => Promise<void>;
  onJoin: (inviteCode: string) => Promise<void>;
}

export function ServerCreateJoinModal({
  discoveryCategories,
  onClose,
  onCreate,
  onJoin,
}: ServerCreateJoinModalProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [category, setCategory] = useState(discoveryCategories[0] || "General");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "create") {
        if (!name.trim()) throw new Error("Enter a server name.");
        await onCreate({
          name: name.trim(),
          description: description.trim(),
          isPublic,
          discoveryCategory: category,
        });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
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
          {(["create", "join"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
                mode === m
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
              }`}
            >
              {m === "create" ? "Create New" : "Join by Invite"}
            </button>
          ))}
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
                <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Name</span>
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
                <span className="text-xs font-medium text-[var(--ink-secondary)]">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  maxLength={240}
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
                  >
                    {discoveryCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>List publicly</span>
                </label>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Includes Level 3 perks, forums, webhooks, custom slash commands, 384 kbps voice, and 4K 60fps screen share free.
              </p>
            </>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">Invite Code</span>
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

/* ----------------------------------------------------------- Create Channel */
interface CreateChannelModalProps {
  serverName: string;
  initialType?: ChannelType;
  defaultForumTags: string[];
  onClose: () => void;
  onCreate: (input: {
    name: string;
    type: ChannelType;
    category: string;
    topic: string;
    forumTags?: string[];
  }) => Promise<void>;
}

export function CreateChannelModal({
  serverName,
  initialType = "text",
  defaultForumTags,
  onClose,
  onCreate,
}: CreateChannelModalProps) {
  const [type, setType] = useState<ChannelType>(initialType);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(
    initialType === "voice" ? "Voice Channels" : initialType === "forum" ? "Forums" : "Text Channels",
  );
  const [topic, setTopic] = useState("");
  const [tagsRaw, setTagsRaw] = useState(defaultForumTags.join(", "));
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const forumTags =
        type === "forum"
          ? tagsRaw
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 12)
          : undefined;
      await onCreate({ name: name.trim(), type, category: category.trim(), topic: topic.trim(), forumTags });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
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
          <div className="grid grid-cols-3 gap-2">
            {(["text", "forum", "voice"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setCategory(t === "voice" ? "Voice Channels" : t === "forum" ? "Forums" : "Text Channels");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium capitalize transition ${
                  type === t
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {t === "text" ? (
                  <Hash className="h-3.5 w-3.5" />
                ) : t === "forum" ? (
                  <MessageSquareText className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{t}</span>
              </button>
            ))}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Channel Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "voice" ? "Lounge" : type === "forum" ? "ideas-board" : "new-channel"}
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

          {type === "forum" && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Forum Tags (comma separated)
              </span>
              <input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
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

/* ----------------------------------------------------------- Server Settings (Overview / Roles / Webhooks & Commands) */
interface ServerSettingsModalProps {
  server: Server;
  channels: Channel[];
  users: UserProfile[];
  meId: string;
  freeBanners: FreeBanner[];
  discoveryCategories: string[];
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  onServerUpdated: (srv: Server) => void;
}

export function ServerSettingsModal({
  server,
  channels,
  users,
  meId,
  freeBanners,
  discoveryCategories,
  onClose,
  onSave,
  onServerUpdated,
}: ServerSettingsModalProps) {
  const [tab, setTab] = useState<"overview" | "roles" | "webhooks">("overview");
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description);
  const [inviteCode, setInviteCode] = useState(server.inviteCode);
  const [banner, setBanner] = useState(server.banner);
  const [isPublic, setIsPublic] = useState(server.isPublic);
  const [discoveryCategory, setDiscoveryCategory] = useState(server.discoveryCategory || "General");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Roles editor state
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleColor, setRoleColor] = useState("#8ba0ff");
  const [rolePerms, setRolePerms] = useState<RolePermission[]>(["create_polls", "pin_messages"]);

  // Commands & Webhooks state
  const textChannels = channels.filter((c) => c.type !== "voice");
  const [cmdName, setCmdName] = useState("");
  const [cmdDesc, setCmdDesc] = useState("");
  const [cmdResponse, setCmdResponse] = useState("");
  const [whName, setWhName] = useState("");
  const [whChannelId, setWhChannelId] = useState(textChannels[0]?.id || "");
  const [createdWebhookUrl, setCreatedWebhookUrl] = useState<string | null>(null);
  const [copiedWh, setCopiedWh] = useState(false);

  const canManageServer = clientHasPermission(server, meId, "manage_server");
  const canManageRoles = clientHasPermission(server, meId, "manage_roles");
  const canKick = clientHasPermission(server, meId, "kick_members");
  const canManageWebhooks = clientHasPermission(server, meId, "manage_webhooks");
  const serverMembers = users.filter((u) => server.memberIds.includes(u.id));

  const startEditRole = (role: Role) => {
    setEditingRoleId(role.id);
    setRoleName(role.name);
    setRoleColor(role.color);
    setRolePerms([...role.permissions]);
  };

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleName("");
    setRoleColor("#8ba0ff");
    setRolePerms(["create_polls", "pin_messages"]);
  };

  const saveOverview = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSave({ name, description, inviteCode, banner, isPublic, discoveryCategory });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save server.");
    } finally {
      setBusy(false);
    }
  };

  const submitRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch(`/api/servers/${encodeURIComponent(server.id)}/roles`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingRoleId || undefined,
          name: roleName.trim(),
          color: roleColor,
          permissions: rolePerms,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { server?: Server; error?: string };
      if (!resp.ok || !data.server) throw new Error(data.error || "Could not save role.");
      onServerUpdated(data.server);
      resetRoleForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save role.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    const resp = await fetch(`/api/servers/${encodeURIComponent(server.id)}/roles/${encodeURIComponent(roleId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    const data = (await resp.json().catch(() => ({}))) as { server?: Server };
    if (resp.ok && data.server) onServerUpdated(data.server);
  };

  const toggleMemberRole = async (targetUserId: string, roleId: string) => {
    const cur = server.memberRoles[targetUserId] || [];
    const next = cur.includes(roleId) ? cur.filter((id) => id !== roleId) : [...cur, roleId];
    const resp = await fetch(
      `/api/servers/${encodeURIComponent(server.id)}/members/${encodeURIComponent(targetUserId)}/roles`,
      {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleIds: next }),
      },
    );
    const data = (await resp.json().catch(() => ({}))) as { server?: Server };
    if (resp.ok && data.server) onServerUpdated(data.server);
  };

  const kickMember = async (targetUserId: string) => {
    const resp = await fetch(
      `/api/servers/${encodeURIComponent(server.id)}/members/${encodeURIComponent(targetUserId)}/kick`,
      { method: "POST", credentials: "include" },
    );
    const data = (await resp.json().catch(() => ({}))) as { server?: Server };
    if (resp.ok && data.server) onServerUpdated(data.server);
  };

  const submitCommand = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const resp = await fetch(`/api/servers/${encodeURIComponent(server.id)}/commands`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: cmdName, description: cmdDesc, response: cmdResponse }),
    });
    const data = (await resp.json().catch(() => ({}))) as { server?: Server; error?: string };
    if (!resp.ok || !data.server) {
      setError(data.error || "Could not create command.");
      return;
    }
    onServerUpdated(data.server);
    setCmdName("");
    setCmdDesc("");
    setCmdResponse("");
  };

  const deleteCommand = async (cmdId: string) => {
    const resp = await fetch(
      `/api/servers/${encodeURIComponent(server.id)}/commands/${encodeURIComponent(cmdId)}`,
      { method: "DELETE", credentials: "include" },
    );
    const data = (await resp.json().catch(() => ({}))) as { server?: Server };
    if (resp.ok && data.server) onServerUpdated(data.server);
  };

  const submitWebhook = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const resp = await fetch(`/api/servers/${encodeURIComponent(server.id)}/webhooks`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: whName, channelId: whChannelId }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      server?: Server;
      webhook?: { id: string };
      plainToken?: string;
      error?: string;
    };
    if (!resp.ok || !data.server || !data.webhook || !data.plainToken) {
      setError(data.error || "Could not create webhook.");
      return;
    }
    onServerUpdated(data.server);
    setCreatedWebhookUrl(`${window.location.origin}/api/webhooks/${data.webhook.id}/${data.plainToken}`);
    setWhName("");
  };

  const deleteWebhook = async (whId: string) => {
    const resp = await fetch(
      `/api/servers/${encodeURIComponent(server.id)}/webhooks/${encodeURIComponent(whId)}`,
      { method: "DELETE", credentials: "include" },
    );
    const data = (await resp.json().catch(() => ({}))) as { server?: Server };
    if (resp.ok && data.server) onServerUpdated(data.server);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex h-[min(660px,90vh)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">{server.name} Settings</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Boost Level 3 active free · {server.memberIds.length} member{server.memberIds.length === 1 ? "" : "s"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-rail)] px-5 py-2 text-xs font-medium">
          {(
            [
              ["overview", "Overview & Discovery"],
              ["roles", "Roles & Permissions"],
              ["webhooks", "Webhooks & Commands"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError(null);
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                tab === id
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}

          {tab === "overview" && (
            <form onSubmit={(e) => void saveOverview(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canManageServer}
                    maxLength={60}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] disabled:opacity-60"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">Vanity Invite Code</span>
                  <input
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    disabled={!canManageServer}
                    maxLength={40}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] disabled:opacity-60"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--ink-secondary)]">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={!canManageServer}
                  rows={2}
                  maxLength={240}
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] disabled:opacity-60"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">Discovery Category</span>
                  <select
                    value={discoveryCategory}
                    onChange={(e) => setDiscoveryCategory(e.target.value)}
                    disabled={!canManageServer}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] disabled:opacity-60"
                  >
                    {discoveryCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    disabled={!canManageServer}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Show in Public Discovery</span>
                </label>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Server Banner</p>
                <div className="grid grid-cols-3 gap-2">
                  {freeBanners.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!canManageServer}
                      onClick={() => setBanner(b.url)}
                      className={`overflow-hidden rounded-lg border ${
                        banner === b.url ? "border-[var(--accent)]" : "border-[var(--border-subtle)]"
                      }`}
                    >
                      <img src={b.url} alt={b.name} className="h-14 w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {canManageServer && (
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    Save Changes
                  </button>
                </div>
              )}
            </form>
          )}

          {tab === "roles" && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Existing Roles
                </h3>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {server.roles.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                          <span className="text-sm font-semibold text-[var(--ink-primary)]">{r.name}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                          {r.permissions.length > 0
                            ? r.permissions.map((p) => PERMISSION_LABELS[p]?.label || p).join(" · ")
                            : "No elevated permissions"}
                        </p>
                      </div>
                      {canManageRoles && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditRole(r)}
                            className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          >
                            Edit
                          </button>
                          {server.roles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteRole(r.id)}
                              className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {canManageRoles && (
                <form
                  onSubmit={(e) => void submitRole(e)}
                  className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      {editingRoleId ? "Edit Role" : "Create Role"}
                    </h3>
                    {editingRoleId && (
                      <button
                        type="button"
                        onClick={resetRoleForm}
                        className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <input
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="Role name (e.g. Designer)"
                      required
                      maxLength={32}
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none"
                    />
                    <input
                      type="color"
                      value={roleColor}
                      onChange={(e) => setRoleColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ALL_PERMISSIONS.map((perm) => (
                      <label
                        key={perm}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)]/60 p-2.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={rolePerms.includes(perm)}
                          onChange={() =>
                            setRolePerms((prev) =>
                              prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
                            )
                          }
                          className="mt-0.5 accent-[var(--accent)]"
                        />
                        <span>
                          <span className="block font-medium text-[var(--ink-primary)]">
                            {PERMISSION_LABELS[perm].label}
                          </span>
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            {PERMISSION_LABELS[perm].desc}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      {editingRoleId ? "Update Role" : "Add Role"}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Members ({serverMembers.length})
                </h3>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {serverMembers.map((u) => {
                    const assigned = server.memberRoles[u.id] || [];
                    return (
                      <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={u.avatar} name={u.displayName} size="sm" />
                          <div>
                            <p className="text-sm font-medium text-[var(--ink-primary)]">{u.displayName}</p>
                            <p className="text-[11px] text-[var(--ink-muted)]">@{u.username}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {server.roles.map((r) => {
                            const has = assigned.includes(r.id);
                            return (
                              <button
                                key={r.id}
                                type="button"
                                disabled={!canManageRoles}
                                onClick={() => void toggleMemberRole(u.id, r.id)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition disabled:opacity-60 ${
                                  has
                                    ? "border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                                    : "border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: r.color }} />
                                {r.name}
                              </button>
                            );
                          })}
                          {canKick && u.id !== meId && u.id !== server.ownerId && (
                            <button
                              type="button"
                              title="Kick member"
                              onClick={() => void kickMember(u.id)}
                              className="ml-1 rounded-md p-1 text-[var(--ink-muted)] hover:bg-red-500/15 hover:text-red-300"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === "webhooks" && (
            <div className="space-y-6">
              {/* Incoming Webhooks */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Webhook className="h-4 w-4 text-[var(--accent-hover)]" />
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Incoming Webhooks</h3>
                </div>
                {createdWebhookUrl && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                    <p className="mb-1.5 font-semibold text-amber-200">
                      Copy this webhook URL now — the secret token will not be shown again.
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 truncate rounded bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-amber-100">
                        {createdWebhookUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(createdWebhookUrl);
                          setCopiedWh(true);
                          setTimeout(() => setCopiedWh(false), 1800);
                        }}
                        className="flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)]"
                      >
                        {copiedWh ? <Check className="h-3.5 w-3.5 text-[#2eb872]" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedWh ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {(server.webhooks || []).length === 0 ? (
                    <p className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      No webhooks configured yet. Send automated posts with a simple JSON POST.
                    </p>
                  ) : (
                    server.webhooks.map((w) => {
                      const ch = channels.find((c) => c.id === w.channelId);
                      return (
                        <div key={w.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                          <div>
                            <p className="font-semibold text-[var(--ink-primary)]">{w.name}</p>
                            <p className="text-[var(--ink-muted)]">
                              Posts to #{ch?.name || "channel"} · ID: <code className="font-mono">{w.id}</code>
                            </p>
                          </div>
                          {canManageWebhooks && (
                            <button
                              type="button"
                              onClick={() => void deleteWebhook(w.id)}
                              className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {canManageWebhooks && textChannels.length > 0 && (
                  <form onSubmit={(e) => void submitWebhook(e)} className="flex flex-wrap gap-2">
                    <input
                      value={whName}
                      onChange={(e) => setWhName(e.target.value)}
                      placeholder="Webhook name (e.g. Deploy Bot)"
                      required
                      maxLength={40}
                      className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
                    />
                    <select
                      value={whChannelId}
                      onChange={(e) => setWhChannelId(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    >
                      {textChannels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      Create Webhook
                    </button>
                  </form>
                )}
              </div>

              {/* Custom Slash Commands */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Custom / Slash Commands</h3>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {(server.customCommands || []).length === 0 ? (
                    <p className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      No custom commands yet. Built-in commands (/poll, /remind, /roll, /coin, /shrug, /me) are always ready.
                    </p>
                  ) : (
                    server.customCommands.map((cmd) => (
                      <div key={cmd.id} className="flex items-start justify-between gap-2 px-4 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono font-semibold text-[var(--accent-hover)]">/{cmd.name}</p>
                          <p className="text-[var(--ink-secondary)]">{cmd.description}</p>
                          <p className="mt-0.5 truncate text-[var(--ink-muted)]">&ldquo;{cmd.response}&rdquo;</p>
                        </div>
                        {canManageWebhooks && (
                          <button
                            type="button"
                            onClick={() => void deleteCommand(cmd.id)}
                            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {canManageWebhooks && (
                  <form onSubmit={(e) => void submitCommand(e)} className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        value={cmdName}
                        onChange={(e) => setCmdName(e.target.value)}
                        placeholder="Command name (e.g. faq)"
                        required
                        maxLength={24}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)] focus:outline-none"
                      />
                      <input
                        value={cmdDesc}
                        onChange={(e) => setCmdDesc(e.target.value)}
                        placeholder="Short description"
                        maxLength={100}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
                      />
                    </div>
                    <input
                      value={cmdResponse}
                      onChange={(e) => setCmdResponse(e.target.value)}
                      placeholder="Message posted when someone runs /command"
                      required
                      maxLength={1000}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                      >
                        Add Command
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Quick Switcher */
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
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20" onClick={onClose}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--ink-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to channel, forum, user, or search all messages..."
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
                ) : ch.type === "forum" ? (
                  <MessageSquareText className="h-4 w-4 text-[var(--ink-muted)]" />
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

/* ----------------------------------------------------------- Poll Builder */
interface PollBuilderModalProps {
  onClose: () => void;
  onSubmit: (poll: PollData) => Promise<void>;
}

export function PollBuilderModal({ onClose, onSubmit }: PollBuilderModalProps) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [durationHours, setDurationHours] = useState("24");
  const [busy, setBusy] = useState(false);

  const validOptions = options.map((o) => o.trim()).filter(Boolean);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || validOptions.length < 2) return;
    setBusy(true);
    const hrs = Number(durationHours);
    const expiresAt = hrs > 0 ? Date.now() + hrs * 3600 * 1000 : null;
    try {
      await onSubmit({
        question: question.trim(),
        options: validOptions.map((text, idx) => ({ id: `opt-${idx}`, text, voterIds: [] })),
        multiSelect,
        expiresAt,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--accent-hover)]" />
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">Create Poll</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question..."
          required
          maxLength={200}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
        />

        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`Option ${idx + 1}`}
                maxLength={80}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
          {options.length < 10 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ""])}
              className="flex items-center gap-1 text-xs font-medium text-[var(--accent-hover)] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Add option
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={multiSelect}
              onChange={(e) => setMultiSelect(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Allow multiple answers
          </label>
          <select
            value={durationHours}
            onChange={(e) => setDurationHours(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            <option value="1">1 hour</option>
            <option value="24">24 hours</option>
            <option value="168">7 days</option>
            <option value="0">Never closes</option>
          </select>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !question.trim() || validOptions.length < 2}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            Post Poll
          </button>
        </div>
      </form>
    </div>
  );
}

/* ----------------------------------------------------------- Schedule Message */
interface ScheduleMessageModalProps {
  initialContent: string;
  channelLabel: string;
  onClose: () => void;
  onSchedule: (content: string, deliverAt: number) => Promise<void>;
}

export function ScheduleMessageModal({
  initialContent,
  channelLabel,
  onClose,
  onSchedule,
}: ScheduleMessageModalProps) {
  const defaultDate = new Date(Date.now() + 60 * 60 * 1000);
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [content, setContent] = useState(initialContent);
  const [when, setWhen] = useState(toLocalInput(defaultDate));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (minutesFromNow: number) => {
    setWhen(toLocalInput(new Date(Date.now() + minutesFromNow * 60 * 1000)));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const ts = new Date(when).getTime();
    if (!content.trim() || !Number.isFinite(ts) || ts <= Date.now() + 5000) {
      setError("Enter a message and pick a future date/time.");
      return;
    }
    setBusy(true);
    try {
      await onSchedule(content.trim(), ts);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule message.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <form
        onSubmit={(e) => void submit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent-hover)]" />
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Schedule Message · {channelLabel}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Message to send later..."
          rows={3}
          required
          maxLength={4000}
          className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:outline-none"
        />

        <div className="flex flex-wrap gap-1.5 text-xs">
          <button type="button" onClick={() => applyPreset(15)} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
            +15m
          </button>
          <button type="button" onClick={() => applyPreset(60)} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
            +1 hour
          </button>
          <button type="button" onClick={() => applyPreset(24 * 60)} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
            Tomorrow
          </button>
        </div>

        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
        />

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            Schedule
          </button>
        </div>
      </form>
    </div>
  );
}

/* ----------------------------------------------------------- Public Server Discovery */
interface DiscoveryModalProps {
  joinedServerIds: Set<string>;
  categories: string[];
  onClose: () => void;
  onJoinPublic: (serverId: string) => Promise<void>;
  onOpenJoined: (serverId: string) => void;
}

export function DiscoveryModal({
  joinedServerIds,
  categories,
  onClose,
  onJoinPublic,
  onOpenJoined,
}: DiscoveryModalProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [servers, setServers] = useState<PublicServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category !== "All") params.set("category", category);
    fetch(`/api/discovery?${params.toString()}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d: { servers?: PublicServer[] }) => {
        if (!cancelled) setServers(d.servers || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, category]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex h-[min(640px,88vh)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-[var(--accent-hover)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">Discover Communities</h2>
              <p className="text-xs text-[var(--ink-muted)]">Browse public servers open to everyone</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--border-subtle)] px-6 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search servers by name, topic, or category..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] py-2 pl-9 pr-3 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-xs">
            {["All", ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`pb-0.5 font-medium transition ${
                  category === cat
                    ? "border-b-2 border-[var(--accent)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
            </div>
          ) : servers.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--ink-muted)]">No matching public servers.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {servers.map((s) => {
                const joined = joinedServerIds.has(s.id);
                return (
                  <div
                    key={s.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <div className="relative h-24 w-full bg-[var(--bg-active)]">
                      {s.banner && <img src={s.banner} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)]">{s.name}</h3>
                        <span className="shrink-0 text-[11px] font-medium text-[var(--ink-muted)]">
                          {s.discoveryCategory}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {s.description || "Public Operon Connect community."}
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[var(--ink-muted)]">
                          <Users className="h-3.5 w-3.5" />
                          {s.memberCount} member{s.memberCount === 1 ? "" : "s"}
                        </span>
                        {joined ? (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenJoined(s.id);
                              onClose();
                            }}
                            className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            Open
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={joiningId === s.id}
                            onClick={async () => {
                              setJoiningId(s.id);
                              try {
                                await onJoinPublic(s.id);
                                onClose();
                              } finally {
                                setJoiningId(null);
                              }
                            }}
                            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                          >
                            Join
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
