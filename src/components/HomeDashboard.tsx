import { useState } from "react";
import {
  ArrowRight,
  Coins,
  Compass,
  Flame,
  Gamepad2,
  Hash,
  Megaphone,
  MessageSquare,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import type {
  DirectMessageChannel,
  FriendEntry,
  PlatformAnnouncement,
  QuestDef,
  Server,
  UserProfile,
} from "../types.ts";

interface HomeDashboardProps {
  me: UserProfile;
  users: UserProfile[];
  onlineSet: Set<string>;
  servers: Server[];
  dms: DirectMessageChannel[];
  friends: FriendEntry[];
  quests: QuestDef[];
  announcements: PlatformAnnouncement[];
  streak: number;
  canClaimDaily: boolean;
  onClaimDaily: () => Promise<void>;
  onOpenServer: (serverId: string) => void;
  onOpenDm: (dmId: string) => void;
  onOpenProfile: (user: UserProfile) => void;
  onNavigateView: (view: string) => void;
  onOpenModal: (modal: "friends" | "shop" | "quests" | "discovery" | "settings" | "support" | "info") => void;
}

type WidgetKey = "announcements" | "friends" | "communities" | "conversations" | "quests";

const DEFAULT_WIDGETS: Record<WidgetKey, boolean> = {
  announcements: true,
  friends: true,
  communities: true,
  conversations: true,
  quests: true,
};

function loadWidgets(): Record<WidgetKey, boolean> {
  try {
    const raw = localStorage.getItem("operon_home_widgets");
    if (!raw) return DEFAULT_WIDGETS;
    const parsed = JSON.parse(raw) as Partial<Record<WidgetKey, boolean>>;
    return { ...DEFAULT_WIDGETS, ...parsed };
  } catch {
    return DEFAULT_WIDGETS;
  }
}

export function HomeDashboard({
  me,
  users,
  onlineSet,
  servers,
  dms,
  friends,
  quests,
  announcements,
  streak,
  canClaimDaily,
  onClaimDaily,
  onOpenServer,
  onOpenDm,
  onOpenProfile,
  onNavigateView,
  onOpenModal,
}: HomeDashboardProps) {
  const [widgets, setWidgets] = useState<Record<WidgetKey, boolean>>(loadWidgets);
  const [customizing, setCustomizing] = useState(false);
  const [claimingDaily, setClaimingDaily] = useState(false);

  const toggleWidget = (key: WidgetKey) => {
    setWidgets((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("operon_home_widgets", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const acceptedFriendIds = new Set(
    friends
      .filter((f) => f.status === "accepted")
      .map((f) => (f.requesterId === me.id ? f.recipientId : f.requesterId)),
  );
  const friendProfiles = users.filter((u) => acceptedFriendIds.has(u.id));
  const usersMap = new Map(users.map((u) => [u.id, u]));
  const trendingServers = [...servers].sort((a, b) => b.memberIds.length - a.memberIds.length).slice(0, 6);
  const pendingQuests = quests
    .map((q) => ({ q, prog: me.questProgress?.[q.id] }))
    .filter(({ prog }) => !prog?.claimedAt)
    .slice(0, 4);

  const handleDaily = async () => {
    setClaimingDaily(true);
    try {
      await onClaimDaily();
    } finally {
      setClaimingDaily(false);
    }
  };

  return (
    <div className="view-enter flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Header */}
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <p className="text-xs text-[var(--ink-muted)]">
              Level {me.level} · <span className="tabular-nums">{me.xp} XP</span> ·{" "}
              <span className="tabular-nums">{me.coins} Coins</span>
              {streak > 0 && (
                <>
                  {" · "}
                  <span className="tabular-nums">{streak}-day streak</span>
                </>
              )}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Welcome back, {me.displayName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canClaimDaily && (
              <button
                type="button"
                disabled={claimingDaily}
                onClick={() => void handleDaily()}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{claimingDaily ? "Claiming..." : "Claim Daily Reward"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Customize</span>
            </button>
          </div>
        </section>

        {customizing && (
          <section className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-5">
            <span className="mr-2 text-xs text-[var(--ink-muted)]">Visible sections:</span>
            {(
              [
                ["announcements", "Announcements"],
                ["friends", "Friends"],
                ["communities", "Communities"],
                ["conversations", "Conversations"],
                ["quests", "Quests"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleWidget(key)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  widgets[key]
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </section>
        )}

        {/* Quick Actions Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Social Feed", icon: Sparkles, action: () => onNavigateView("social") },
            { label: "Gaming & LFG", icon: Gamepad2, action: () => onNavigateView("gaming") },
            { label: "Discover", icon: Compass, action: () => onOpenModal("discovery") },
            { label: "Friends", icon: UserPlus, action: () => onOpenModal("friends") },
            { label: "Shop", icon: ShoppingBag, action: () => onOpenModal("shop") },
            { label: "Quests", icon: Trophy, action: () => onOpenModal("quests") },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <Icon className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </section>

        {/* Announcements */}
        {widgets.announcements && announcements.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)]">
              <Megaphone className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
              <span>Platform Announcements</span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {announcements.slice(0, 3).map((ann) => (
                <div key={ann.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{ann.title}</h3>
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                      {ann.severity} · {new Date(ann.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">{ann.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Primary 2-Column Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            {/* Communities */}
            {widgets.communities && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Communities
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenModal("discovery")}
                    className="flex items-center gap-1 text-xs font-medium text-[var(--accent-hover)] hover:underline"
                  >
                    <span>Explore all</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                {trendingServers.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--ink-muted)]">
                    No communities yet. Discover or create one to start talking.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {trendingServers.map((srv) => (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => onOpenServer(srv.id)}
                        className="flex items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-main)] text-xs font-semibold text-[var(--ink-primary)]">
                          {srv.icon ? (
                            <img src={srv.icon} alt={srv.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                          ) : (
                            srv.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">{srv.name}</p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ink-secondary)]">
                            {srv.description || "Community workspace"}
                          </p>
                          <p className="mt-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
                            {srv.memberIds.length} member{srv.memberIds.length === 1 ? "" : "s"} · {srv.discoveryCategory}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Recent Conversations */}
            {widgets.conversations && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Recent Conversations
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigateView("dm")}
                    className="flex items-center gap-1 text-xs font-medium text-[var(--accent-hover)] hover:underline"
                  >
                    <span>Open Inbox</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                {dms.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                    No direct conversations yet. Click any member to send a message.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {dms.slice(0, 5).map((dm) => {
                      const peerId = dm.participantIds.find((id) => id !== me.id) || me.id;
                      const peer = usersMap.get(peerId);
                      const label = dm.isGroup
                        ? dm.name || "Group Conversation"
                        : peer?.displayName || "Direct Message";
                      return (
                        <button
                          key={dm.id}
                          type="button"
                          onClick={() => onOpenDm(dm.id)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-[var(--bg-hover)]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {dm.isGroup ? (
                              <Hash className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                            ) : (
                              <MessageSquare className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                            )}
                            <span className="truncate text-sm font-medium text-[var(--ink-primary)]">{label}</span>
                          </div>
                          <span className="shrink-0 text-xs text-[var(--ink-muted)] tabular-nums">
                            {dm.isGroup ? `${dm.participantIds.length} members` : onlineSet.has(peerId) ? "Online" : "Offline"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Column */}
          <div className="space-y-8">
            {/* Active Friends */}
            {widgets.friends && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Friends
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenModal("friends")}
                    className="text-xs font-medium text-[var(--accent-hover)] hover:underline"
                  >
                    Manage
                  </button>
                </div>
                {friendProfiles.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
                    Add friends from member profiles or the Friends directory.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {friendProfiles.slice(0, 6).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => onOpenProfile(u)}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[var(--bg-hover)]"
                      >
                        <Avatar
                          src={u.avatar}
                          name={u.displayName}
                          size="sm"
                          status={onlineSet.has(u.id) ? u.status : "offline"}
                          showStatus
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">{u.displayName}</p>
                          <p className="truncate text-[11px] text-[var(--ink-muted)]">
                            {onlineSet.has(u.id) ? u.statusText || "Online" : "Offline"}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Quests */}
            {widgets.quests && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Active Quests
                  </h3>
                  <button
                    type="button"
                    onClick={() => onOpenModal("quests")}
                    className="text-xs font-medium text-[var(--accent-hover)] hover:underline"
                  >
                    View all
                  </button>
                </div>
                {pendingQuests.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
                    All available quests claimed. Check back soon.
                  </div>
                ) : (
                  <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    {pendingQuests.map(({ q, prog }) => {
                      const val = Math.min(q.target, prog?.progress || 0);
                      const pct = Math.round((val / Math.max(1, q.target)) * 100);
                      return (
                        <div key={q.id} className="space-y-1">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-[var(--ink-primary)]">{q.title}</span>
                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                              {val}/{q.target}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-main)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                            <Coins className="h-3 w-3" />
                            <span>+{q.rewardCoins} coins · +{q.rewardXp} XP</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
