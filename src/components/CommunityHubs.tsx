import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Coins,
  Flame,
  Gift,
  History,
  Medal,
  MessageSquarePlus,
  Search,
  ShoppingBag,
  Trash2,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import type {
  DirectMessageChannel,
  FriendEntry,
  LeaderboardEntry,
  NotificationItem,
  PurchaseRecord,
  QuestDef,
  ShopItem,
  UserProfile,
} from "../types.ts";

interface ModalFrameProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalFrame({ title, subtitle, onClose, children }: ModalFrameProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] text-[var(--ink-primary)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            <p className="text-xs text-[var(--ink-muted)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Friends & Group DMs
interface FriendsModalProps {
  me: UserProfile;
  users: UserProfile[];
  onlineUserIds: Set<string>;
  friends: FriendEntry[];
  onClose: () => void;
  onFriendsChanged: () => void;
  onOpenDm: (targetUserId: string) => void;
  onGroupCreated: (dm: DirectMessageChannel) => void;
  onSelectProfile: (userId: string) => void;
}

export function FriendsModal({
  me,
  users,
  onlineUserIds,
  friends,
  onClose,
  onFriendsChanged,
  onOpenDm,
  onGroupCreated,
  onSelectProfile,
}: FriendsModalProps) {
  const [tab, setTab] = useState<"friends" | "pending" | "add" | "group">("friends");
  const [query, setQuery] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const accepted = friends.filter((f) => f.status === "accepted");
  const incoming = friends.filter((f) => f.status === "pending" && f.recipientId === me.id);
  const outgoing = friends.filter((f) => f.status === "pending" && f.requesterId === me.id);

  const directory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => u.id !== me.id)
      .filter((u) =>
        q
          ? u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
          : true,
      );
  }, [users, me.id, query]);

  const statusFor = (otherId: string) =>
    friends.find(
      (f) =>
        (f.requesterId === me.id && f.recipientId === otherId) ||
        (f.requesterId === otherId && f.recipientId === me.id),
    );

  const sendRequest = async (targetUserId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(targetUserId);
    try {
      const resp = await fetch("/api/friends/request", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(data.error || "Could not send friend request.");
        return;
      }
      setNotice("Friend request sent.");
      onFriendsChanged();
    } finally {
      setBusyId(null);
    }
  };

  const respond = async (id: string, action: "accept" | "decline") => {
    setError(null);
    setBusyId(id);
    try {
      const resp = await fetch(`/api/friends/${encodeURIComponent(id)}/respond`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(data.error || "Could not update request.");
        return;
      }
      setNotice(action === "accept" ? "Friend request accepted." : "Request declined.");
      onFriendsChanged();
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      const resp = await fetch(`/api/friends/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (resp.ok) onFriendsChanged();
    } finally {
      setBusyId(null);
    }
  };

  const createGroup = async () => {
    setError(null);
    setNotice(null);
    if (selectedIds.length < 2) {
      setError("Pick at least 2 members to start a group message.");
      return;
    }
    setBusyId("group");
    try {
      const resp = await fetch("/api/dms/group", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim() || "Group Chat",
          participantIds: selectedIds,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        dm?: DirectMessageChannel;
        error?: string;
      };
      if (!resp.ok || !data.dm) {
        setError(data.error || "Could not create group message.");
        return;
      }
      onGroupCreated(data.dm);
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ModalFrame
      title="Friends & Group Messages"
      subtitle="Manage connections, friend requests, and multi-member private chats."
      onClose={onClose}
    >
      <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            ["friends", `Friends (${accepted.length})`, Users],
            ["pending", `Pending (${incoming.length + outgoing.length})`, UserCheck],
            ["add", "Find Members", Search],
            ["group", "New Group DM", MessageSquarePlus],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setError(null);
              setNotice(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === id
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {tab === "friends" && (
        <div className="space-y-2">
          {accepted.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
              No friends added yet. Switch to Find Members to send a request.
            </p>
          ) : (
            accepted.map((f) => {
              const otherId = f.requesterId === me.id ? f.recipientId : f.requesterId;
              const u = userMap.get(otherId);
              if (!u) return null;
              const isOnline = onlineUserIds.has(u.id) && u.status !== "offline";
              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile(u.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <Avatar
                      name={u.displayName}
                      src={u.avatar}
                      frame={u.avatarFrame}
                      status={isOnline ? u.status : "offline"}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{u.displayName}</p>
                      <p className="truncate text-xs text-[var(--ink-muted)]">
                        @{u.username} · {isOnline ? u.status : "offline"}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenDm(u.id);
                        onClose();
                      }}
                      className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90"
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      disabled={busyId === f.id}
                      onClick={() => void remove(f.id)}
                      title="Remove friend"
                      className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:border-red-500/40 hover:text-red-300"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "pending" && (
        <div className="space-y-4">
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Incoming ({incoming.length})
            </h3>
            {incoming.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No incoming requests.</p>
            ) : (
              <div className="space-y-2">
                {incoming.map((f) => {
                  const u = userMap.get(f.requesterId);
                  if (!u) return null;
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={u.displayName} src={u.avatar} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{u.displayName}</p>
                          <p className="truncate text-xs text-[var(--ink-muted)]">@{u.username}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => void respond(f.id, "accept")}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyId === f.id}
                          onClick={() => void respond(f.id, "decline")}
                          className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Sent ({outgoing.length})
            </h3>
            {outgoing.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No outgoing requests.</p>
            ) : (
              <div className="space-y-2">
                {outgoing.map((f) => {
                  const u = userMap.get(f.recipientId);
                  if (!u) return null;
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={u.displayName} src={u.avatar} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{u.displayName}</p>
                          <p className="truncate text-xs text-[var(--ink-muted)]">Pending approval</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === f.id}
                        onClick={() => void remove(f.id)}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "add" && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search members by name or @username..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] py-2 pl-9 pr-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            {directory.map((u) => {
              const rel = statusFor(u.id);
              const isOnline = onlineUserIds.has(u.id) && u.status !== "offline";
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile(u.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <Avatar
                      name={u.displayName}
                      src={u.avatar}
                      status={isOnline ? u.status : "offline"}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{u.displayName}</p>
                      <p className="truncate text-xs text-[var(--ink-muted)]">@{u.username}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5">
                    {rel?.status === "accepted" ? (
                      <span className="text-xs font-medium text-emerald-400">Friends</span>
                    ) : rel?.status === "pending" ? (
                      <span className="text-xs text-[var(--ink-muted)]">Pending</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => void sendRequest(u.id)}
                        className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onOpenDm(u.id);
                        onClose();
                      }}
                      className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      DM
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "group" && (
        <div className="space-y-3">
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            maxLength={48}
            placeholder="Group name (e.g. Weekend Squad)"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <p className="text-xs text-[var(--ink-muted)]">
            Select 2–11 members ({selectedIds.length} selected).
          </p>
          <div className="max-h-60 space-y-1.5 overflow-y-auto">
            {users
              .filter((u) => u.id !== me.id)
              .map((u) => {
                const picked = selectedIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
                        picked ? prev.filter((id) => id !== u.id) : [...prev, u.id].slice(0, 11),
                      )
                    }
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                      picked
                        ? "border-[var(--accent)] bg-[var(--bg-active)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.displayName} src={u.avatar} size="xs" />
                      <span className="text-sm font-medium">{u.displayName}</span>
                      <span className="text-xs text-[var(--ink-muted)]">@{u.username}</span>
                    </div>
                    {picked && <Check className="h-4 w-4 text-[var(--accent)]" />}
                  </button>
                );
              })}
          </div>
          <button
            type="button"
            disabled={busyId === "group" || selectedIds.length < 2}
            onClick={() => void createGroup()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-50"
          >
            Create Group Message
          </button>
        </div>
      )}
    </ModalFrame>
  );
}

// ---------------------------------------------------------------- OPERON Shop 2.0
interface ShopModalProps {
  me: UserProfile;
  items: ShopItem[];
  users?: UserProfile[];
  dailyClaim?: { lastClaimDate: string; streak: number; canClaimToday: boolean };
  onDailyClaimed?: (dailyClaim: { lastClaimDate: string; streak: number; canClaimToday: boolean }) => void;
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
}

export function ShopModal({
  me,
  items,
  users = [],
  dailyClaim,
  onDailyClaimed,
  onClose,
  onUserUpdated,
}: ShopModalProps) {
  const [tab, setTab] = useState<"catalog" | "history">("catalog");
  const [collection, setCollection] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dailyBusy, setDailyBusy] = useState(false);
  const [giftItemId, setGiftItemId] = useState<string | null>(null);
  const [giftRecipientId, setGiftRecipientId] = useState<string>("");
  const [history, setHistory] = useState<PurchaseRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const otherUsers = useMemo(() => users.filter((u) => u.id !== me.id), [users, me.id]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const collections = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => {
      if (it.collection) set.add(it.collection);
    });
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(
    () => (collection === "all" ? items : items.filter((i) => i.collection === collection)),
    [items, collection],
  );

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const resp = await fetch("/api/shop/history", { credentials: "include" });
      if (resp.ok) {
        const data = (await resp.json()) as { history?: PurchaseRecord[] };
        setHistory(data.history || []);
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  const claimDaily = async () => {
    setError(null);
    setNotice(null);
    setDailyBusy(true);
    try {
      const resp = await fetch("/api/shop/daily-reward", {
        method: "POST",
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as {
        user?: UserProfile;
        coinsAwarded?: number;
        xpAwarded?: number;
        dailyClaim?: { lastClaimDate: string; streak: number; canClaimToday: boolean };
        error?: string;
      };
      if (!resp.ok || !data.user) {
        setError(data.error || "Could not claim daily reward.");
        return;
      }
      onUserUpdated(data.user);
      if (data.dailyClaim && onDailyClaimed) onDailyClaimed(data.dailyClaim);
      setNotice(`Daily reward claimed: +${data.coinsAwarded ?? 0} coins and +${data.xpAwarded ?? 0} XP.`);
    } finally {
      setDailyBusy(false);
    }
  };

  const buy = async (itemId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(itemId);
    try {
      const resp = await fetch(`/api/shop/${encodeURIComponent(itemId)}/purchase`, {
        method: "POST",
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as { user?: UserProfile; error?: string };
      if (!resp.ok || !data.user) {
        setError(data.error || "Purchase failed.");
        return;
      }
      onUserUpdated(data.user);
      setNotice("Item unlocked and equipped to your profile.");
    } finally {
      setBusyId(null);
    }
  };

  const sendGift = async (itemId: string) => {
    if (!giftRecipientId) {
      setError("Choose a member to receive this gift.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusyId(`gift-${itemId}`);
    try {
      const resp = await fetch(`/api/shop/${encodeURIComponent(itemId)}/gift`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: giftRecipientId }),
      });
      const data = (await resp.json().catch(() => ({}))) as { user?: UserProfile; error?: string };
      if (!resp.ok || !data.user) {
        setError(data.error || "Could not send gift.");
        return;
      }
      onUserUpdated(data.user);
      setGiftItemId(null);
      setGiftRecipientId("");
      setNotice("Gift sent successfully.");
    } finally {
      setBusyId(null);
    }
  };

  const equip = async (itemId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(itemId);
    try {
      const resp = await fetch(`/api/shop/${encodeURIComponent(itemId)}/equip`, {
        method: "POST",
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as { user?: UserProfile; error?: string };
      if (!resp.ok || !data.user) {
        setError(data.error || "Could not equip item.");
        return;
      }
      onUserUpdated(data.user);
      setNotice("Equipped to your profile.");
    } finally {
      setBusyId(null);
    }
  };

  const isEquipped = (item: ShopItem) =>
    (item.category === "banner" && me.banner === item.previewValue) ||
    (item.category === "effect" && me.profileEffect === item.previewValue) ||
    (item.category === "frame" && me.avatarFrame === item.previewValue);

  return (
    <ModalFrame
      title="OPERON Shop"
      subtitle="Server-verified cosmetics using earned virtual coins only."
      onClose={onClose}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex items-center gap-3 text-sm">
          <ShoppingBag className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-medium tabular-nums">Inventory: {me.ownedShopItemIds.length} owned</span>
          {dailyClaim && (
            <span className="flex items-center gap-1 text-xs text-amber-300 tabular-nums">
              <Flame className="h-3.5 w-3.5" />
              {dailyClaim.streak}-day streak
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {dailyClaim?.canClaimToday && (
            <button
              type="button"
              disabled={dailyBusy}
              onClick={() => void claimDaily()}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {dailyBusy ? "Claiming..." : "Claim Daily Reward"}
            </button>
          )}
          <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-amber-400">
            <Coins className="h-4 w-4" />
            <span>{me.coins.toLocaleString()} coins</span>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab("catalog")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "catalog"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("history");
              void loadHistory();
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "history"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Purchase History</span>
          </button>
        </div>

        {tab === "catalog" && collections.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {["all", ...collections].map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setCollection(col)}
                className={`rounded-md px-2.5 py-1 text-xs transition ${
                  collection === col
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {col === "all" ? "All" : col}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {tab === "history" ? (
        historyLoading ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="skeleton-bar h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <p className="py-12 text-center text-sm text-[var(--ink-muted)]">
            No purchases or gifts recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {history.map((rec) => {
              const otherId = rec.buyerId === me.id ? rec.recipientId : rec.buyerId;
              const other = userMap.get(otherId);
              return (
                <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                  <div>
                    <p className="font-medium text-[var(--ink-primary)]">
                      {rec.itemName}
                      {rec.isGift ? ` · Gift ${rec.buyerId === me.id ? `to ${other?.displayName || "member"}` : `from ${other?.displayName || "member"}`}` : ""}
                    </p>
                    <p className="text-[var(--ink-muted)]">{new Date(rec.createdAt).toLocaleString()}</p>
                  </div>
                  <span className="font-mono tabular-nums text-amber-300">
                    {rec.buyerId === me.id ? `-${rec.priceCoins}` : "Received"} coins
                  </span>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {filteredItems.map((item) => {
            const owned = me.ownedShopItemIds.includes(item.id);
            const equipped = owned && isEquipped(item);
            const giftingThis = giftItemId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <div className="relative flex h-28 items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-[#10131b]">
                  {item.category === "banner" ? (
                    <img
                      src={item.previewValue}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : item.category === "effect" ? (
                    <div className={`relative flex h-full w-full items-center justify-center profile-effect-${item.previewValue}`}>
                      <span className="relative z-10 text-xs font-medium tracking-wider uppercase text-white/90">
                        {item.previewValue}
                      </span>
                    </div>
                  ) : (
                    <Avatar
                      name={me.displayName}
                      src={me.avatar}
                      frame={item.previewValue as UserProfile["avatarFrame"]}
                      size="lg"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold">{item.name}</h3>
                    <span className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                      {item.limited ? "Limited" : item.category}
                    </span>
                  </div>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {item.description}
                  </p>

                  {giftingThis && otherUsers.length > 0 && (
                    <div className="mt-2 space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                      <select
                        value={giftRecipientId}
                        onChange={(e) => setGiftRecipientId(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
                      >
                        <option value="">Select recipient...</option>
                        {otherUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.displayName} (@{u.username})
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={!giftRecipientId || busyId === `gift-${item.id}` || me.coins < item.priceCoins}
                          onClick={() => void sendGift(item.id)}
                          className="flex-1 rounded-lg bg-[var(--accent)] px-2 py-1 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
                        >
                          Send · {item.priceCoins}
                        </button>
                        <button
                          type="button"
                          onClick={() => setGiftItemId(null)}
                          className="rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--ink-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex gap-1.5 pt-2">
                    {owned ? (
                      <button
                        type="button"
                        disabled={equipped || busyId === item.id}
                        onClick={() => void equip(item.id)}
                        className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          equipped
                            ? "border border-[var(--border-strong)] bg-[var(--bg-active)] text-[var(--ink-muted)]"
                            : "bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-90"
                        }`}
                      >
                        {equipped ? "Equipped" : "Equip"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === item.id || me.coins < item.priceCoins}
                        onClick={() => void buy(item.id)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)] transition hover:opacity-90 disabled:opacity-50"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        <span>Buy · {item.priceCoins}</span>
                      </button>
                    )}
                    {otherUsers.length > 0 && !giftingThis && (
                      <button
                        type="button"
                        onClick={() => {
                          setGiftItemId(item.id);
                          setGiftRecipientId("");
                        }}
                        title="Gift to friend"
                        className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-2 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                      >
                        <Gift className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
}

// ---------------------------------------------------------------- Quests & Rewards 2.0
interface QuestsModalProps {
  me: UserProfile;
  quests: QuestDef[];
  dailyClaim?: { lastClaimDate: string; streak: number; canClaimToday: boolean };
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
}

export function QuestsModal({ me, quests, dailyClaim, onClose, onUserUpdated }: QuestsModalProps) {
  const [tab, setTab] = useState<"active" | "completed" | "leaderboard">("active");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const xpIntoLevel = me.xp % 250;
  const pct = Math.min(100, Math.round((xpIntoLevel / 250) * 100));

  const loadLeaderboard = async () => {
    setLbLoading(true);
    try {
      const resp = await fetch("/api/leaderboard", { credentials: "include" });
      if (resp.ok) {
        const data = (await resp.json()) as { entries?: LeaderboardEntry[] };
        setLeaderboard(data.entries || []);
      }
    } finally {
      setLbLoading(false);
    }
  };

  const claim = async (questId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(questId);
    try {
      const resp = await fetch(`/api/quests/${encodeURIComponent(questId)}/claim`, {
        method: "POST",
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as { user?: UserProfile; error?: string };
      if (!resp.ok || !data.user) {
        setError(data.error || "Could not claim reward.");
        return;
      }
      onUserUpdated(data.user);
      setNotice("Quest reward claimed.");
    } finally {
      setBusyId(null);
    }
  };

  const visibleQuests = quests.filter((q) => {
    const claimed = Boolean(me.questProgress[q.id]?.claimed);
    return tab === "completed" ? claimed : !claimed;
  });

  return (
    <ModalFrame
      title="Quests & Progression"
      subtitle="Complete daily, weekly, and milestone quests to earn XP and coins."
      onClose={onClose}
    >
      <div className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <p className="text-sm font-semibold tabular-nums">
                Level {me.level}
                {dailyClaim ? ` · ${dailyClaim.streak}-day streak` : ""}
              </p>
              <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                {me.xp} total XP · {250 - xpIntoLevel} XP to Level {me.level + 1}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-amber-400">
            <Coins className="h-4 w-4" />
            <span>{me.coins.toLocaleString()}</span>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-main)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mb-4 flex gap-1.5 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            ["active", "Active"],
            ["completed", "Completed"],
            ["leaderboard", "Leaderboard"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              if (id === "leaderboard") void loadLeaderboard();
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === id
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            {id === "leaderboard" && <Medal className="h-3.5 w-3.5" />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {tab === "leaderboard" ? (
        lbLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton-bar h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--ink-muted)]">No ranked members yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {leaderboard.map((entry, idx) => (
              <div key={entry.userId} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    #{idx + 1}
                  </span>
                  <Avatar name={entry.displayName} src={entry.avatar} size="xs" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {entry.displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      @{entry.username} · {entry.streak}-day streak
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                  Lvl {entry.level} · {entry.xp} XP
                </span>
              </div>
            ))}
          </div>
        )
      ) : visibleQuests.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
          {tab === "completed" ? "No claimed quests yet." : "All quests claimed. Nice work."}
        </p>
      ) : (
        <div className="space-y-3">
          {visibleQuests.map((q) => {
            const st = me.questProgress[q.id] ?? { progress: 0, claimed: false, claimedAt: null };
            const bar = Math.min(100, Math.round((st.progress / Math.max(1, q.target)) * 100));
            const ready = !st.claimed && st.progress >= q.target;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-sm font-semibold">{q.title}</h3>
                      {q.cadence && (
                        <span className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                          {q.cadence}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{q.description}</p>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-amber-300">
                    +{q.rewardXp} XP · +{q.rewardCoins} coins
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-main)]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        st.claimed ? "bg-emerald-500" : "bg-[var(--accent)]"
                      }`}
                      style={{ width: `${bar}%` }}
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    {Math.min(q.target, st.progress)}/{q.target}
                  </span>
                  <button
                    type="button"
                    disabled={!ready || busyId === q.id}
                    onClick={() => void claim(q.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      st.claimed
                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : ready
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-90"
                          : "border border-[var(--border-subtle)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {st.claimed ? "Claimed" : ready ? "Claim" : "In Progress"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
}

// ---------------------------------------------------------------- Notifications Center
interface NotificationsModalProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onUpdated: () => void;
  onJumpChannel: (serverId: string | null, channelId: string | null) => void;
}

export function NotificationsModal({
  notifications,
  onClose,
  onUpdated,
  onJumpChannel,
}: NotificationsModalProps) {
  const markRead = async (n: NotificationItem) => {
    if (!n.read) {
      await fetch(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
        method: "POST",
        credentials: "include",
      });
      onUpdated();
    }
    if (n.linkChannelId) {
      onJumpChannel(n.linkServerId ?? null, n.linkChannelId);
      onClose();
    }
  };

  const markAllRead = async () => {
    await fetch("/api/notifications/read-all", {
      method: "POST",
      credentials: "include",
    });
    onUpdated();
  };

  const clearAll = async () => {
    await fetch("/api/notifications", {
      method: "DELETE",
      credentials: "include",
    });
    onUpdated();
  };

  return (
    <ModalFrame
      title="Notifications"
      subtitle="Persistent alerts for mentions, friend requests, direct messages, and rewards."
      onClose={onClose}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs text-[var(--ink-muted)]">
          {notifications.filter((n) => !n.read).length} unread
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>
          <button
            type="button"
            onClick={() => void clearAll()}
            className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] hover:border-red-500/40 hover:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
          <Bell className="mx-auto mb-2 h-6 w-6 opacity-50" />
          You are all caught up.
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => void markRead(n)}
              className={`flex w-full items-start justify-between gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
                n.read
                  ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-75"
                  : "border-[var(--accent)]/40 bg-[var(--bg-active)]"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{n.body}</p>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />}
            </button>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}
