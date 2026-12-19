import { useEffect, useMemo, useRef, useState } from "react";
import {
  Compass,
  FlaskConical,
  Gamepad2,
  Hash,
  HelpCircle,
  Home,
  LayoutDashboard,
  MessageSquare,
  Palette,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { AppTheme, Channel, DirectMessageChannel, Server, UserProfile } from "../types.ts";

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  onRun: () => void;
}

interface CommandPaletteProps {
  servers: Server[];
  channels: Channel[];
  dms: DirectMessageChannel[];
  users: UserProfile[];
  meId: string;
  isStaff: boolean;
  onClose: () => void;
  onNavigateView: (view: string) => void;
  onSelectChannel: (serverId: string, channelId: string) => void;
  onSelectDm: (dmId: string) => void;
  onOpenDmWith: (userId: string) => void;
  onApplyTheme: (theme: AppTheme) => void;
  onOpenModal: (modal: "settings" | "friends" | "shop" | "quests" | "discovery" | "staff" | "info" | "support") => void;
}

const THEME_QUICK_LIST: Array<{ id: AppTheme; label: string }> = [
  { id: "operon", label: "OPERON Original" },
  { id: "midnight", label: "Midnight" },
  { id: "obsidian", label: "Obsidian" },
  { id: "arctic", label: "Arctic (Light)" },
  { id: "ocean", label: "Ocean" },
  { id: "crimson", label: "Crimson" },
  { id: "amoled", label: "AMOLED" },
  { id: "carbon", label: "Carbon" },
  { id: "frost", label: "Frost (Light)" },
  { id: "compiwer", label: "Compiwer Edition" },
];

export function CommandPalette({
  servers,
  channels,
  dms,
  users,
  meId,
  isStaff,
  onClose,
  onNavigateView,
  onSelectChannel,
  onSelectDm,
  onOpenDmWith,
  onApplyTheme,
  onOpenModal,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: "v-home", group: "Views", label: "Home Dashboard", hint: "Overview", icon: Home, onRun: () => onNavigateView("home") },
      { id: "v-chat", group: "Views", label: "Communities & Chat", hint: "Channels", icon: Hash, onRun: () => onNavigateView("server") },
      { id: "v-dm", group: "Views", label: "Direct Messages", hint: "Inbox", icon: MessageSquare, onRun: () => onNavigateView("dm") },
      { id: "v-social", group: "Views", label: "Social Feed", hint: "Posts", icon: Sparkles, onRun: () => onNavigateView("social") },
      { id: "v-gaming", group: "Views", label: "Gaming & LFG", hint: "Squads", icon: Gamepad2, onRun: () => onNavigateView("gaming") },
      { id: "v-labs", group: "Views", label: "OPERON Labs", hint: "Beta", icon: FlaskConical, onRun: () => onNavigateView("labs") },
      { id: "v-creator", group: "Views", label: "Creator Dashboard", hint: "Stats", icon: LayoutDashboard, onRun: () => onNavigateView("creator") },
      { id: "m-friends", group: "Actions", label: "Friends & Group DMs", icon: UserPlus, onRun: () => onOpenModal("friends") },
      { id: "m-shop", group: "Actions", label: "Open Shop", icon: ShoppingBag, onRun: () => onOpenModal("shop") },
      { id: "m-quests", group: "Actions", label: "Open Quests & Leaderboard", icon: Trophy, onRun: () => onOpenModal("quests") },
      { id: "m-discovery", group: "Actions", label: "Discover Communities", icon: Compass, onRun: () => onOpenModal("discovery") },
      { id: "m-settings", group: "Actions", label: "Settings & Appearance", icon: Settings, onRun: () => onOpenModal("settings") },
      { id: "m-support", group: "Actions", label: "Support Tickets", icon: HelpCircle, onRun: () => onOpenModal("support") },
      { id: "m-info", group: "Actions", label: "Help, Status & Policies", icon: HelpCircle, onRun: () => onOpenModal("info") },
      {
        id: "m-staff",
        group: "Actions",
        label: isStaff ? "Owner / Staff Control Center" : "Owner Access Console",
        icon: Shield,
        onRun: () => onOpenModal("staff"),
      },
    ];

    const srvMap = new Map(servers.map((s) => [s.id, s.name]));
    for (const ch of channels.slice(0, 40)) {
      base.push({
        id: `ch-${ch.id}`,
        group: "Channels",
        label: `#${ch.name}`,
        hint: srvMap.get(ch.serverId) || "Community",
        icon: Hash,
        onRun: () => onSelectChannel(ch.serverId, ch.id),
      });
    }

    for (const dm of dms.slice(0, 20)) {
      const label = dm.isGroup
        ? dm.name || "Group Conversation"
        : users.find((u) => u.id !== meId && dm.participantIds.includes(u.id))?.displayName || "Direct Message";
      base.push({
        id: `dm-${dm.id}`,
        group: "Conversations",
        label,
        hint: dm.isGroup ? `${dm.participantIds.length} members` : "DM",
        icon: dm.isGroup ? Users : MessageSquare,
        onRun: () => onSelectDm(dm.id),
      });
    }

    for (const u of users.filter((x) => x.id !== meId).slice(0, 20)) {
      base.push({
        id: `u-${u.id}`,
        group: "Members",
        label: u.displayName,
        hint: `@${u.username}`,
        icon: Users,
        onRun: () => onOpenDmWith(u.id),
      });
    }

    for (const t of THEME_QUICK_LIST) {
      base.push({
        id: `theme-${t.id}`,
        group: "Themes",
        label: `Switch theme: ${t.label}`,
        icon: Palette,
        onRun: () => onApplyTheme(t.id),
      });
    }

    return base;
  }, [servers, channels, dms, users, meId, isStaff, onNavigateView, onSelectChannel, onSelectDm, onOpenDmWith, onApplyTheme, onOpenModal]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 24);
    return items
      .filter((i) => i.label.toLowerCase().includes(q) || (i.hint || "").toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
      .slice(0, 24);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const runItem = (item: CommandItem) => {
    onClose();
    item.onRun();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && filtered[activeIndex]) {
                e.preventDefault();
                runItem(filtered[activeIndex]);
              }
            }}
            placeholder="Jump to a view, channel, member, or theme..."
            className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-[var(--ink-muted)]">
              No matching commands, channels, or members.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                    active
                      ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="shrink-0 text-xs text-[var(--ink-muted)]">
                    {item.hint || item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2 text-[11px] text-[var(--ink-muted)]">
          <span>Use arrow keys to navigate · Enter to open</span>
          <span>Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
