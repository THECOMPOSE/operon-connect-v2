import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  AtSign,
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Crown,
  FileText,
  FlaskConical,
  Gamepad2,
  Hash,
  Headphones,
  HeadphoneOff,
  HelpCircle,
  Home,
  LifeBuoy,
  Loader2,
  Lock,
  MailCheck,
  Menu,
  MessageSquare,
  MessageSquareText,
  Mic,
  MicOff,
  PanelLeft,
  Paperclip,
  Pin,
  Plus,
  Search,
  SendHorizontal,
  Settings,
  Shield,
  ShoppingBag,
  Slash,
  Smile,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  Users,
  Volume2,
  X,
} from "lucide-react";
import operonIcon from "../assets/images/server_operon_icon_1797713048720.jpg";
import { Avatar } from "./Avatar.tsx";
import { EmojiPicker } from "./EmojiPicker.tsx";
import { ForumBoard } from "./ForumBoard.tsx";
import { MessageList } from "./MessageList.tsx";
import { ProfilePopout } from "./ProfilePopout.tsx";
import { SearchPanel } from "./SearchPanel.tsx";
import { SettingsModal } from "./SettingsModal.tsx";
import { VoiceRoom } from "./VoiceRoom.tsx";
import { StartupSplash } from "./StartupSplash.tsx";
import { CommandPalette } from "./CommandPalette.tsx";
import { HomeDashboard } from "./HomeDashboard.tsx";
import { GamingHubView, SocialFeedView } from "./SocialAndGamingViews.tsx";
import {
  CreatorDashboardView,
  InfoPagesModal,
  LabsView,
  SupportTicketsModal,
} from "./V3HubViews.tsx";
import { OfflineIndicator, PWAInstallButton, useOnlineStatus } from "./PWAControls.tsx";
import {
  FriendsModal,
  NotificationsModal,
  QuestsModal,
  ShopModal,
} from "./CommunityHubs.tsx";
import {
  ModApplicationModal,
  ReportModal,
  StaffDashboardModal,
} from "./GovernanceModals.tsx";
import {
  CreateChannelModal,
  DiscoveryModal,
  PollBuilderModal,
  ScheduleMessageModal,
  ServerCreateJoinModal,
  ServerSettingsModal,
} from "./Modals.tsx";
import { formatBytes, formatTimestamp } from "../lib/format.tsx";
import {
  clientHasPermission,
  getNameFontClass,
  getNameGradientStyle,
  isQuietHoursActive,
  matchesKeybind,
  playTone,
  resolveMemberPresentation,
} from "../lib/profileStyle.ts";
import { playRingtone, playSoundboardEffect } from "../lib/sounds.ts";
import {
  DEFAULT_KEYBINDS,
  type AppTheme,
  type Attachment,
  type AuthSource,
  type BackendStatusInfo,
  type BookmarkedMessage,
  type BootstrapResponse,
  type Channel,
  type ChannelType,
  type CompiwerDevice,
  type CompiwerIdentity,
  type CustomEmoji,
  type DirectMessageChannel,
  type FreeBanner,
  type FriendEntry,
  type MentionItem,
  type Message,
  type ModeratorApplication,
  type NotificationItem,
  type PasskeySummary,
  type PlatformAnnouncement,
  type PlatformConfig,
  type PollData,
  type QuestDef,
  type ReportTargetType,
  type ScheduledMessage,
  type SearchResult,
  type Server,
  type ShopItem,
  type UserProfile,
  type UserV3Extras,
  type VoiceParticipant,
} from "../types.ts";

interface WorkspaceProps {
  authSource: AuthSource;
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  initialPasskeys: PasskeySummary[];
  onLogout: () => void;
  onRevokeDevice: (deviceId: string) => Promise<void>;
}

type RightPanel =
  | "none"
  | "members"
  | "search"
  | "pins"
  | "mentions"
  | "thread"
  | "bookmarks"
  | "scheduled";

interface SlashEntry {
  cmd: string;
  label: string;
  description: string;
  source: "builtin" | "custom";
  response?: string;
}

const BUILTIN_SLASH_COMMANDS: SlashEntry[] = [
  { cmd: "poll", label: "/poll", description: "Open the interactive poll builder", source: "builtin" },
  { cmd: "remind", label: "/remind", description: "Schedule a message for later", source: "builtin" },
  { cmd: "me", label: "/me <action>", description: "Send an italicized action message", source: "builtin" },
  { cmd: "shrug", label: "/shrug [text]", description: "Append ¯\\_(ツ)_/¯ to your message", source: "builtin" },
  { cmd: "spoiler", label: "/spoiler <text>", description: "Wrap text in a spoiler tag", source: "builtin" },
  { cmd: "nick", label: "/nick <name>", description: "Set your nickname in this server", source: "builtin" },
  { cmd: "topic", label: "/topic <text>", description: "Update the channel topic (requires permission)", source: "builtin" },
  { cmd: "status", label: "/status <text>", description: "Update your custom status text", source: "builtin" },
  { cmd: "coin", label: "/coin", description: "Flip a fair coin", source: "builtin" },
  { cmd: "roll", label: "/roll [max]", description: "Roll a random number (default 1–100)", source: "builtin" },
  { cmd: "pin", label: "/pin", description: "Toggle the pinned messages drawer", source: "builtin" },
  { cmd: "help", label: "/help", description: "Show available slash commands", source: "builtin" },
];

export function Workspace({
  authSource,
  identities,
  devices,
  initialPasskeys,
  onLogout,
  onRevokeDevice,
}: WorkspaceProps) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<UserProfile | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [dms, setDms] = useState<DirectMessageChannel[]>([]);
  const [emojis, setEmojis] = useState<CustomEmoji[]>([]);
  const [freeBanners, setFreeBanners] = useState<FreeBanner[]>([]);
  const [discoveryCategories, setDiscoveryCategories] = useState<string[]>([
    "General",
    "Engineering",
    "Design",
    "Gaming",
    "Music",
    "Community",
  ]);
  const [defaultForumTags, setDefaultForumTags] = useState<string[]>([
    "Discussion",
    "Question",
    "Showcase",
    "Idea",
    "Help",
  ]);
  const [bookmarks, setBookmarks] = useState<BookmarkedMessage[]>([]);
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [quests, setQuests] = useState<QuestDef[]>([]);
  const [myApplications, setMyApplications] = useState<ModeratorApplication[]>([]);
  const [backendStatus, setBackendStatus] = useState<BackendStatusInfo>({
    mode: "local-persistent",
    supabaseConfigured: false,
    ownerEnvConfigured: false,
    ownerClaimed: false,
    schemaPath: "supabase/schema.sql",
  });
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>(initialPasskeys);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [voiceParticipants, setVoiceParticipants] = useState<VoiceParticipant[]>([]);

  // V3 states
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>({
    maintenanceMode: false,
    maintenanceMessage: "",
    featureFlags: {},
  });
  const [dailyClaim, setDailyClaim] = useState<{
    lastClaimDate: string;
    streak: number;
    canClaimToday: boolean;
  }>({ lastClaimDate: "", streak: 0, canClaimToday: true });
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [userExtras, setUserExtras] = useState<UserV3Extras>({
    favoriteGames: [],
    gamingStatus: "",
    robloxUrl: "",
    profileMusicTitle: "",
    customProfileSlug: "",
    creatorVerified: false,
    creatorApplied: false,
    customAccent: "",
    customBg: "",
    animationIntensity: "full",
  });
  const isOnlineNet = useOnlineStatus();

  // Active navigation
  const [viewMode, setViewMode] = useState<
    "home" | "server" | "dm" | "social" | "gaming" | "labs" | "creator"
  >("home");
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [activeDmId, setActiveDmId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("operon_right_panel_width"));
      if (Number.isFinite(saved) && saved >= 220 && saved <= 420) return saved;
    } catch {
      // ignore storage errors
    }
    return 240;
  });

  // Messages for active channel / DM
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadCounts, setThreadCounts] = useState<Record<string, { count: number; lastAt: number }>>({});
  const [activeThreadRoot, setActiveThreadRoot] = useState<Message | null>(null);
  const [threadMessages, setThreadMessages] = useState<Message[]>([]);
  const [threadDraft, setThreadDraft] = useState("");

  // Composer state
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showComposerEmoji, setShowComposerEmoji] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [typingByChannel, setTypingByChannel] = useState<Record<string, Record<string, number>>>({});
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // Panels & modals
  const [rightPanel, setRightPanel] = useState<RightPanel>("members");
  const [searchSeed, setSearchSeed] = useState("");
  const [mentions, setMentions] = useState<MentionItem[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showServerCreate, setShowServerCreate] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [showChannelCreate, setShowChannelCreate] = useState<ChannelType | null>(null);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuickSwitcher, setShowQuickSwitcher] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStaffDashboard, setShowStaffDashboard] = useState(false);
  const [showModApp, setShowModApp] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [openCategory, setOpenCategory] = useState<
    "hub" | "chat" | "communities" | "rewards" | "system" | null
  >(null);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const categoryFlyoutRef = useRef<HTMLDivElement | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetUserId?: string | null;
    channelId?: string | null;
    targetLabel: string;
  } | null>(null);
  const [showStartupSplash, setShowStartupSplash] = useState(false);
  const [verifyDismissed, setVerifyDismissed] = useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = useState("");
  const [verifyShowCode, setVerifyShowCode] = useState(false);
  const [verifyPreviewCode, setVerifyPreviewCode] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [profileTarget, setProfileTarget] = useState<UserProfile | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const currentTargetChannelId = viewMode === "dm" ? activeDmId : activeChannelId;
  const activeChannelIdRef = useRef<string | null>(null);
  const activeThreadRootRef = useRef<string | null>(null);
  const meRef = useRef<UserProfile | null>(null);
  const viewModeRef = useRef<
    "home" | "server" | "dm" | "social" | "gaming" | "labs" | "creator"
  >("home");

  activeChannelIdRef.current = currentTargetChannelId;
  activeThreadRootRef.current = activeThreadRoot?.id || null;
  meRef.current = me;
  viewModeRef.current = viewMode;

  const usersMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks],
  );
  const blockedIds = useMemo(
    () => new Set(me?.blockedUserIds || []),
    [me?.blockedUserIds],
  );
  const activeServer = useMemo(
    () => (viewMode === "server" ? servers.find((s) => s.id === activeServerId) || null : null),
    [viewMode, servers, activeServerId],
  );
  const activeChannel = useMemo(
    () => (viewMode === "server" ? channels.find((c) => c.id === activeChannelId) || null : null),
    [viewMode, channels, activeChannelId],
  );
  const activeDm = useMemo(
    () => (viewMode === "dm" ? dms.find((d) => d.id === activeDmId) || null : null),
    [viewMode, dms, activeDmId],
  );
  const myVoiceState = useMemo(
    () => (me ? voiceParticipants.find((v) => v.userId === me.id) || null : null),
    [voiceParticipants, me],
  );
  const canManageChannels = useMemo(
    () => Boolean(me && activeServer && clientHasPermission(activeServer, me.id, "manage_channels")),
    [me, activeServer],
  );
  const canManageMessages = useMemo(
    () => Boolean(me && activeServer && clientHasPermission(activeServer, me.id, "manage_messages")),
    [me, activeServer],
  );
  const canCreatePolls = useMemo(
    () =>
      Boolean(
        viewMode === "dm" ||
          (me && activeServer && clientHasPermission(activeServer, me.id, "create_polls")),
      ),
    [viewMode, me, activeServer],
  );

  const slashCommands = useMemo<SlashEntry[]>(() => {
    const custom: SlashEntry[] = (activeServer?.customCommands || []).map((c) => ({
      cmd: c.name.toLowerCase(),
      label: `/${c.name}`,
      description: c.description || "Custom server command",
      source: "custom",
      response: c.response,
    }));
    return [...BUILTIN_SLASH_COMMANDS, ...custom];
  }, [activeServer?.customCommands]);

  const slashQuery = useMemo(() => {
    if (!draft.startsWith("/")) return null;
    if (draft.includes(" ") || draft.includes("\n")) return null;
    return draft.slice(1).toLowerCase();
  }, [draft]);

  const filteredSlash = useMemo(() => {
    if (slashQuery === null) return [];
    return slashCommands.filter(
      (item) =>
        item.cmd.includes(slashQuery) ||
        item.description.toLowerCase().includes(slashQuery),
    );
  }, [slashCommands, slashQuery]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  // Apply chosen theme & custom overrides to <html>
  useEffect(() => {
    const theme = me?.appTheme || "operon";
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    if (theme === "daylight" || theme === "arctic" || theme === "frost") {
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
    }
    if (userExtras.customAccent) {
      root.style.setProperty("--accent", userExtras.customAccent);
      root.style.setProperty("--accent-hover", userExtras.customAccent);
    } else {
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-hover");
    }
    if (userExtras.customBg) {
      root.style.setProperty("--bg-main", userExtras.customBg);
    } else {
      root.style.removeProperty("--bg-main");
    }
    root.setAttribute("data-motion", userExtras.animationIntensity || "full");
  }, [me?.appTheme, userExtras.customAccent, userExtras.customBg, userExtras.animationIntensity]);

  // Apply accessibility preferences to <html>
  useEffect(() => {
    const a11y = me?.settings?.accessibility;
    const root = document.documentElement;
    root.style.setProperty("--chat-font-size", `${Math.min(18, Math.max(12, a11y?.fontScale || 14))}px`);
    root.setAttribute("data-density", a11y?.density || "cozy");
    root.setAttribute("data-reduced-motion", a11y?.reducedMotion ? "true" : "false");
    root.setAttribute("data-high-contrast", a11y?.highContrast ? "true" : "false");
    root.setAttribute("data-underline-links", a11y?.alwaysUnderlineLinks ? "true" : "false");
  }, [me?.settings?.accessibility]);

  useEffect(() => {
    setPasskeys(initialPasskeys);
  }, [initialPasskeys]);

  const loadBootstrap = useCallback(async () => {
    const resp = await fetch("/api/bootstrap", { credentials: "include" });
    if (!resp.ok) throw new Error("Failed to load workspace.");
    const data = (await resp.json()) as BootstrapResponse;
    setMe(data.me);
    setUsers(data.users);
    setServers(data.servers);
    setChannels(data.channels);
    setDms(data.dms);
    setEmojis(data.emojis);
    setFreeBanners(data.freeBanners);
    if (Array.isArray(data.discoveryCategories) && data.discoveryCategories.length > 0) {
      setDiscoveryCategories(data.discoveryCategories);
    }
    if (Array.isArray(data.defaultForumTags) && data.defaultForumTags.length > 0) {
      setDefaultForumTags(data.defaultForumTags);
    }
    setBookmarks(data.bookmarks || []);
    setScheduledMessages(data.scheduledMessages || []);
    setFriends(data.friends || []);
    setNotifications(data.notifications || []);
    setShopItems(data.shopItems || []);
    setQuests(data.quests || []);
    setMyApplications(data.myApplications || []);
    if (data.backendStatus) setBackendStatus(data.backendStatus);
    if (Array.isArray(data.passkeys)) {
      setPasskeys(data.passkeys);
    }
    setOnlineUserIds(data.onlineUserIds);
    setVoiceParticipants(data.voiceParticipants);
    if (data.announcements) setAnnouncements(data.announcements);
    if (data.platformConfig) setPlatformConfig(data.platformConfig);
    if (data.dailyClaim) setDailyClaim(data.dailyClaim);
    if (data.followingIds) setFollowingIds(data.followingIds);
    if (data.savedPostIds) setSavedPostIds(data.savedPostIds);
    if (data.userExtras) setUserExtras(data.userExtras);

    // Show startup intro once per browser session when enabled
    try {
      const seen = sessionStorage.getItem("operon_startup_seen");
      if (!seen && (data.me.settings?.startup?.playAnimation ?? true)) {
        sessionStorage.setItem("operon_startup_seen", "1");
        setShowStartupSplash(true);
      }
    } catch {
      // Ignore storage errors inside restricted iframes
    }

    setActiveServerId((prev) => {
      if (prev && data.servers.some((s) => s.id === prev)) return prev;
      return data.servers[0]?.id || null;
    });
    setActiveChannelId((prev) => {
      if (prev && data.channels.some((c) => c.id === prev)) return prev;
      const firstSrv = data.servers[0]?.id;
      const firstText = data.channels.find((c) => c.serverId === firstSrv && c.type === "text");
      return firstText?.id || data.channels[0]?.id || null;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Load messages whenever active channel/DM changes
  useEffect(() => {
    if (!currentTargetChannelId) {
      setMessages([]);
      return;
    }
    if (viewMode === "server" && activeChannel?.type === "voice") {
      return;
    }
    let cancelled = false;
    fetch(`/api/channels/${encodeURIComponent(currentTargetChannelId)}/messages`, {
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { messages?: Message[]; threadCounts?: Record<string, { count: number; lastAt: number }> } | null) => {
        if (!cancelled && data) {
          setMessages(data.messages || []);
          setThreadCounts(data.threadCounts || {});
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [currentTargetChannelId, viewMode, activeChannel?.type]);

  // Load thread messages when opening a thread
  useEffect(() => {
    if (!activeThreadRoot) {
      setThreadMessages([]);
      return;
    }
    let cancelled = false;
    fetch(
      `/api/channels/${encodeURIComponent(activeThreadRoot.channelId)}/messages?threadParentId=${encodeURIComponent(activeThreadRoot.id)}`,
      { credentials: "include" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { messages?: Message[] } | null) => {
        if (!cancelled && data) setThreadMessages(data.messages || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeThreadRoot]);

  // WebSocket connection with exponential backoff reconnect
  useEffect(() => {
    if (!me) return;
    let closed = false;
    let retryMs = 1000;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        retryMs = 1000;
      };

      ws.onmessage = (evt) => {
        let parsed: { event?: string; payload?: Record<string, unknown> };
        try {
          parsed = JSON.parse(String(evt.data)) as { event?: string; payload?: Record<string, unknown> };
        } catch {
          return;
        }
        const { event, payload = {} } = parsed;

        if (event === "presence:update") {
          if (Array.isArray(payload["onlineUserIds"])) {
            setOnlineUserIds(payload["onlineUserIds"] as string[]);
          }
          if (Array.isArray(payload["voiceParticipants"])) {
            setVoiceParticipants(payload["voiceParticipants"] as VoiceParticipant[]);
          }
        } else if (event === "voice:state") {
          if (Array.isArray(payload["participants"])) {
            setVoiceParticipants(payload["participants"] as VoiceParticipant[]);
          }
        } else if (event === "soundboard:play") {
          if (payload["userId"] !== me.id && typeof payload["soundId"] === "string") {
            playSoundboardEffect(payload["soundId"]);
          }
        } else if (event === "typing:update") {
          const chId = payload["channelId"] as string;
          const uid = payload["userId"] as string;
          const isTyping = Boolean(payload["isTyping"]);
          if (!chId || !uid || uid === me.id) return;
          setTypingByChannel((prev) => {
            const copy = { ...prev };
            const inner = { ...(copy[chId] || {}) };
            if (isTyping) inner[uid] = Date.now() + 4000;
            else delete inner[uid];
            copy[chId] = inner;
            return copy;
          });
        } else if (event === "message:created") {
          const msg = payload["message"] as Message | undefined;
          if (!msg) return;
          if (msg.channelId === activeChannelIdRef.current) {
            if (!msg.threadParentId) {
              setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
            } else {
              setThreadCounts((prev) => {
                const cur = prev[msg.threadParentId!];
                return {
                  ...prev,
                  [msg.threadParentId!]: {
                    count: (cur?.count || 0) + 1,
                    lastAt: Math.max(cur?.lastAt || 0, msg.createdAt),
                  },
                };
              });
              if (msg.threadParentId === activeThreadRootRef.current) {
                setThreadMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
              }
            }
          }

          // Quiet-hours-aware sound & desktop notifications
          const currentMe = meRef.current;
          if (currentMe && msg.authorId !== currentMe.id) {
            const isBlocked = (currentMe.blockedUserIds || []).includes(msg.authorId);
            const notif = currentMe.settings?.notifications;
            const quiet = notif
              ? isQuietHoursActive(
                  notif.quietHoursEnabled,
                  notif.quietHoursStart,
                  notif.quietHoursEnd,
                )
              : false;
            const isActiveAndFocused =
              msg.channelId === activeChannelIdRef.current && document.hasFocus();
            const isDmMsg = !msg.serverId;
            const isMention =
              msg.content.includes("@everyone") ||
              msg.content.toLowerCase().includes(`@${currentMe.username.toLowerCase()}`) ||
              msg.content.toLowerCase().includes(`@${currentMe.displayName.toLowerCase()}`);

            if (!isBlocked && !quiet && !isActiveAndFocused && notif) {
              if (isDmMsg && notif.dmSounds) playTone("dm");
              else if (isMention && notif.mentionSounds) playTone("mention");
              else if (notif.messageSounds) playTone("message");

              if (
                notif.desktopNotifications &&
                typeof Notification !== "undefined" &&
                Notification.permission === "granted" &&
                (isDmMsg || isMention)
              ) {
                try {
                  new Notification(isDmMsg ? "New Direct Message" : "New Mention", {
                    body: msg.content.slice(0, 120) || "Sent an attachment",
                  });
                } catch {
                  // Ignore Notification errors inside restricted contexts
                }
              }
            }
          }
        } else if (event === "message:updated") {
          const msg = payload["message"] as Message | undefined;
          if (!msg) return;
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          setThreadMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          setActiveThreadRoot((cur) => (cur && cur.id === msg.id ? msg : cur));
          setBookmarks((prev) =>
            prev.map((b) => (b.id === msg.id ? { ...b, ...msg } : b)),
          );
        } else if (event === "message:deleted") {
          const messageId = payload["messageId"] as string;
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          setThreadMessages((prev) => prev.filter((m) => m.id !== messageId));
          setBookmarks((prev) => prev.filter((b) => b.id !== messageId));
          if (activeThreadRootRef.current === messageId) {
            setActiveThreadRoot(null);
            setRightPanel("members");
          }
        } else if (event === "member:updated") {
          const u = payload as unknown as UserProfile;
          if (!u?.id) return;
          // Preserve local private fields when receiving a public member broadcast
          setUsers((prev) =>
            prev.some((x) => x.id === u.id)
              ? prev.map((x) =>
                  x.id === u.id
                    ? u.id === me.id
                      ? {
                          ...x,
                          ...u,
                          email: x.email,
                          bookmarks: x.bookmarks,
                          blockedUserIds: x.blockedUserIds,
                          settings: x.settings,
                        }
                      : u
                    : x,
                )
              : [...prev, u],
          );
          setProfileTarget((cur) => (cur && cur.id === u.id ? { ...cur, ...u } : cur));
        } else if (event === "server:created") {
          const srv = payload["server"] as Server;
          const chs = payload["channels"] as Channel[];
          if (srv) {
            setServers((prev) => (prev.some((s) => s.id === srv.id) ? prev : [...prev, srv]));
          }
          if (Array.isArray(chs)) {
            setChannels((prev) => {
              const ids = new Set(prev.map((c) => c.id));
              return [...prev, ...chs.filter((c) => !ids.has(c.id))];
            });
          }
        } else if (event === "server:updated") {
          const srv = payload["server"] as Server;
          if (srv) {
            setServers((prev) => (prev.some((s) => s.id === srv.id) ? prev.map((s) => (s.id === srv.id ? srv : s)) : [...prev, srv]));
          }
        } else if (event === "server:kicked") {
          const kickedServerId = payload["serverId"] as string;
          if (!kickedServerId) return;
          setServers((prev) => prev.filter((s) => s.id !== kickedServerId));
          setChannels((prev) => prev.filter((c) => c.serverId !== kickedServerId));
          setActiveServerId((cur) => {
            if (cur === kickedServerId) {
              setActiveChannelId(null);
              setViewMode("dm");
              return null;
            }
            return cur;
          });
          showToast("You were removed from that server.");
        } else if (event === "bookmarks:updated") {
          const list = payload["bookmarks"] as BookmarkedMessage[] | undefined;
          const ids = payload["bookmarkIds"] as string[] | undefined;
          if (Array.isArray(list)) setBookmarks(list);
          if (Array.isArray(ids)) {
            setMe((prev) => (prev ? { ...prev, bookmarks: ids } : prev));
          }
        } else if (event === "passkeys:updated") {
          const list = payload["passkeys"] as PasskeySummary[] | undefined;
          if (Array.isArray(list)) setPasskeys(list);
        } else if (event === "scheduled:sent") {
          const scheduledId = payload["scheduledId"] as string | undefined;
          if (scheduledId) {
            setScheduledMessages((prev) => prev.filter((s) => s.id !== scheduledId));
          } else {
            fetch("/api/scheduled", { credentials: "include" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d: { scheduledMessages?: ScheduledMessage[] } | null) => {
                if (d?.scheduledMessages) setScheduledMessages(d.scheduledMessages);
              })
              .catch(() => {});
          }
          showToast("Scheduled message sent.");
        } else if (event === "channel:created") {
          const ch = payload["channel"] as Channel;
          if (ch) {
            setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
          }
        } else if (event === "channel:deleted") {
          const deletedId = payload["channelId"] as string;
          setChannels((prev) => prev.filter((c) => c.id !== deletedId));
          if (activeChannelIdRef.current === deletedId) {
            setActiveChannelId(null);
          }
        } else if (event === "dm:created") {
          const dm = payload["dm"] as DirectMessageChannel;
          if (dm) {
            setDms((prev) => (prev.some((d) => d.id === dm.id) ? prev : [dm, ...prev]));
          }
        } else if (event === "emoji:created") {
          const em = payload["emoji"] as CustomEmoji;
          if (em) {
            setEmojis((prev) => (prev.some((e) => e.id === em.id) ? prev : [...prev, em]));
          }
        } else if (event === "friend:updated") {
          const entry = payload["entry"] as FriendEntry | undefined;
          if (entry?.id) {
            setFriends((prev) =>
              prev.some((f) => f.id === entry.id)
                ? prev.map((f) => (f.id === entry.id ? entry : f))
                : [entry, ...prev],
            );
          }
        } else if (event === "friend:removed") {
          const fid = payload["friendshipId"] as string | undefined;
          if (fid) {
            setFriends((prev) => prev.filter((f) => f.id !== fid));
          }
        } else if (event === "notification:created") {
          const notif = payload["notification"] as NotificationItem | undefined;
          if (notif?.id) {
            setNotifications((prev) =>
              prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev].slice(0, 60),
            );
            const curMe = meRef.current;
            const ringtoneId = curMe?.settings?.startup?.ringtone || "minimal_chime";
            const ringVol = curMe?.settings?.startup?.ringtoneVolume ?? 0.35;
            const allowSound =
              curMe?.settings?.notifications?.mentionSounds !== false &&
              !isQuietHoursActive(
                Boolean(curMe?.settings?.notifications?.quietHoursEnabled),
                curMe?.settings?.notifications?.quietHoursStart || "22:00",
                curMe?.settings?.notifications?.quietHoursEnd || "08:00",
              );
            if (allowSound && (notif.kind === "dm" || notif.kind === "mention" || notif.kind === "friend_request")) {
              playRingtone(ringtoneId, ringVol);
            }
          }
        } else if (event === "me:updated") {
          const updated = payload["user"] as UserProfile | undefined;
          if (updated?.id) {
            setMe((cur) => (cur && cur.id === updated.id ? { ...cur, ...updated } : cur));
            setUsers((prev) =>
              prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)),
            );
          }
        } else if (event === "announcement:created") {
          const ann = payload["announcement"] as PlatformAnnouncement | undefined;
          if (ann?.id) {
            setAnnouncements((prev) => (prev.some((a) => a.id === ann.id) ? prev : [ann, ...prev]));
          }
        } else if (event === "platform:config_updated") {
          const cfg = payload["config"] as PlatformConfig | undefined;
          if (cfg) setPlatformConfig(cfg);
        }
      };

      ws.onclose = () => {
        if (closed) return;
        reconnectTimer = window.setTimeout(() => {
          retryMs = Math.min(retryMs * 1.8, 12_000);
          connect();
        }, retryMs);
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [me?.id, showToast]);

  // Custom keybinds from user settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const kb = me?.settings?.keybinds || DEFAULT_KEYBINDS;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (matchesKeybind(e, kb.closeModal)) {
        if (openCategory) setOpenCategory(null);
        else if (reportTarget) setReportTarget(null);
        else if (showInfo) setShowInfo(false);
        else if (showSupport) setShowSupport(false);
        else if (showModApp) setShowModApp(false);
        else if (showStaffDashboard) setShowStaffDashboard(false);
        else if (showNotifications) setShowNotifications(false);
        else if (showQuests) setShowQuests(false);
        else if (showShop) setShowShop(false);
        else if (showFriends) setShowFriends(false);
        else if (showPollBuilder) setShowPollBuilder(false);
        else if (showScheduleModal) setShowScheduleModal(false);
        else if (showDiscovery) setShowDiscovery(false);
        else if (showQuickSwitcher) setShowQuickSwitcher(false);
        else if (showSettings) setShowSettings(false);
        else if (showServerSettings) setShowServerSettings(false);
        else if (showServerCreate) setShowServerCreate(false);
        else if (showChannelCreate) setShowChannelCreate(null);
        else if (profileTarget) setProfileTarget(null);
        return;
      }

      const hasMod = e.ctrlKey || e.metaKey || e.altKey;
      if (isTyping && !hasMod) return;

      if (matchesKeybind(e, kb.quickSwitcher)) {
        e.preventDefault();
        setShowQuickSwitcher((v) => !v);
      } else if (matchesKeybind(e, kb.search)) {
        e.preventDefault();
        setSearchSeed("");
        setRightPanel((p) => (p === "search" ? (viewModeRef.current === "server" ? "members" : "none") : "search"));
      } else if (matchesKeybind(e, kb.openSettings)) {
        e.preventDefault();
        setShowSettings((v) => !v);
      } else if (matchesKeybind(e, kb.openBookmarks)) {
        e.preventDefault();
        setRightPanel((p) => (p === "bookmarks" ? (viewModeRef.current === "server" ? "members" : "none") : "bookmarks"));
      } else if (matchesKeybind(e, kb.toggleMute)) {
        e.preventDefault();
        if (myVoiceState) {
          sendWs("voice:update", { muted: !myVoiceState.muted });
        } else {
          showToast("Join a voice channel to mute.");
        }
      } else if (matchesKeybind(e, kb.toggleDeafen)) {
        e.preventDefault();
        if (myVoiceState) {
          sendWs("voice:update", { deafened: !myVoiceState.deafened });
        } else {
          showToast("Join a voice channel to deafen.");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    me?.settings?.keybinds,
    myVoiceState,
    openCategory,
    reportTarget,
    showInfo,
    showSupport,
    showModApp,
    showStaffDashboard,
    showNotifications,
    showQuests,
    showShop,
    showFriends,
    showPollBuilder,
    showScheduleModal,
    showDiscovery,
    showQuickSwitcher,
    showSettings,
    showServerSettings,
    showServerCreate,
    showChannelCreate,
    profileTarget,
    showToast,
  ]);

  // Expire stale typing indicators
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingByChannel((prev) => {
        let changed = false;
        const next: Record<string, Record<string, number>> = {};
        for (const [chId, map] of Object.entries(prev)) {
          const inner: Record<string, number> = {};
          for (const [uid, exp] of Object.entries(map)) {
            if (exp > now) inner[uid] = exp;
            else changed = true;
          }
          if (Object.keys(inner).length > 0) next[chId] = inner;
        }
        return changed ? next : prev;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const sendWs = useCallback((type: string, payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  const handleTyping = (value: string) => {
    setDraft(value);
    setSlashIndex(0);
    if (!currentTargetChannelId) return;
    if (me?.settings?.privacy?.showTyping === false) return;
    sendWs("typing", { channelId: currentTargetChannelId, isTyping: value.length > 0 });
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendWs("typing", { channelId: currentTargetChannelId, isTyping: false });
    }, 2800);
  };

  const uploadFile = useCallback(async (file: File): Promise<Attachment | null> => {
    if (file.size > 25 * 1024 * 1024) {
      showToast("File exceeds 25 MB limit.");
      return null;
    }
    const resp = await fetch("/api/uploads", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
      },
      body: file,
    });
    if (!resp.ok) {
      showToast("Upload failed.");
      return null;
    }
    const data = (await resp.json()) as { attachment: Attachment };
    return data.attachment;
  }, [showToast]);

  const handleAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: Attachment[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const att = await uploadFile(file);
        if (att) uploaded.push(att);
      }
      if (uploaded.length > 0) {
        setPendingAttachments((prev) => [...prev, ...uploaded]);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentTargetChannelId) return;
    const raw = draft.trim();
    if (!raw && pendingAttachments.length === 0) return;

    let finalContent = raw;

    // Built-in & custom slash command handling
    if (raw.startsWith("/") && pendingAttachments.length === 0) {
      const spaceIdx = raw.indexOf(" ");
      const cmd = (spaceIdx === -1 ? raw.slice(1) : raw.slice(1, spaceIdx)).toLowerCase();
      const arg = spaceIdx === -1 ? "" : raw.slice(spaceIdx + 1).trim();

      if (cmd === "poll") {
        setDraft("");
        if (!canCreatePolls) {
          showToast("You do not have permission to create polls here.");
          return;
        }
        setShowPollBuilder(true);
        return;
      }
      if (cmd === "remind") {
        setDraft(arg);
        setShowScheduleModal(true);
        return;
      }
      if (cmd === "pin") {
        setDraft("");
        setRightPanel((p) => (p === "pins" ? "members" : "pins"));
        return;
      }
      if (cmd === "help") {
        setDraft("");
        const names = slashCommands.map((c) => `/${c.cmd}`).join(", ");
        showToast(`Commands: ${names}`);
        return;
      }
      if (cmd === "nick") {
        setDraft("");
        if (!activeServer) {
          showToast("Join a server channel to set a nickname.");
          return;
        }
        await handleSaveProfile({
          nicknames: { ...(me?.nicknames || {}), [activeServer.id]: arg },
        });
        showToast(arg ? `Nickname set to ${arg}.` : "Nickname cleared.");
        return;
      }
      if (cmd === "status") {
        setDraft("");
        await handleSaveProfile({ statusText: arg });
        showToast("Status updated.");
        return;
      }
      if (cmd === "topic") {
        setDraft("");
        if (!activeServer || !activeChannel) {
          showToast("Open a server channel to update its topic.");
          return;
        }
        showToast("Channel topics can be set when creating a channel.");
        return;
      }
      if (cmd === "me") {
        finalContent = arg ? `*${arg}*` : "";
      } else if (cmd === "shrug") {
        finalContent = arg ? `${arg} ¯\\_(ツ)_/¯` : "¯\\_(ツ)_/¯";
      } else if (cmd === "spoiler") {
        finalContent = arg ? `||${arg}||` : "";
      } else if (cmd === "coin") {
        finalContent = `Flipped a coin: **${Math.random() < 0.5 ? "Heads" : "Tails"}**`;
      } else if (cmd === "roll") {
        const max = Math.min(100000, Math.max(2, Number(arg) || 100));
        finalContent = `Rolled **${Math.floor(Math.random() * max) + 1}** (1–${max})`;
      } else {
        const customCmd = activeServer?.customCommands?.find(
          (c) => c.name.toLowerCase() === cmd,
        );
        if (customCmd) {
          finalContent = customCmd.response;
        }
      }
      if (!finalContent) {
        setDraft("");
        return;
      }
    }

    const payload = {
      channelId: currentTargetChannelId,
      content: finalContent,
      attachmentIds: pendingAttachments.map((a) => a.id),
      replyToId: replyTo?.id || null,
    };

    setDraft("");
    setPendingAttachments([]);
    setReplyTo(null);
    sendWs("typing", { channelId: currentTargetChannelId, isTyping: false });

    const resp = await fetch("/api/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      const { message } = (await resp.json()) as { message: Message };
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    } else {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Message could not be sent.");
    }
  };

  const handleCreatePoll = async (poll: PollData) => {
    if (!currentTargetChannelId) return;
    const resp = await fetch("/api/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: currentTargetChannelId,
        content: "",
        poll,
      }),
    });
    if (resp.ok) {
      const { message } = (await resp.json()) as { message: Message };
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      showToast("Poll posted.");
    } else {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Could not create poll.");
    }
  };

  const handleVotePoll = async (messageId: string, optionId: string) => {
    const resp = await fetch(`/api/messages/${encodeURIComponent(messageId)}/vote`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId }),
    });
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Could not submit vote.");
    }
  };

  const handleCreateForumPost = async (input: { title: string; content: string; tags: string[] }) => {
    if (!activeChannel || activeChannel.type !== "forum") return;
    const resp = await fetch("/api/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: activeChannel.id,
        content: input.content,
        forumMeta: {
          title: input.title,
          tags: input.tags,
          locked: false,
          archived: false,
        },
      }),
    });
    if (resp.ok) {
      const { message } = (await resp.json()) as { message: Message };
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [message, ...prev]));
      showToast("Forum post published.");
    } else {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Could not publish post.");
    }
  };

  const handleUpdateForumMeta = async (
    postId: string,
    patch: { locked?: boolean; archived?: boolean; tags?: string[] },
  ) => {
    const resp = await fetch(`/api/messages/${encodeURIComponent(postId)}/forum`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      const { message } = (await resp.json()) as { message: Message };
      setMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
      setActiveThreadRoot((cur) => (cur && cur.id === message.id ? message : cur));
    } else {
      showToast("You cannot modify this post.");
    }
  };

  const handleScheduleMessage = async (content: string, deliverAt: number) => {
    if (!currentTargetChannelId) throw new Error("Select a channel first.");
    const resp = await fetch("/api/scheduled", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId: currentTargetChannelId, content, deliverAt }),
    });
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || "Could not schedule message.");
    }
    const { scheduledMessage } = (await resp.json()) as { scheduledMessage: ScheduledMessage };
    setScheduledMessages((prev) =>
      [...prev, scheduledMessage].sort((a, b) => a.deliverAt - b.deliverAt),
    );
    setDraft("");
    showToast("Message scheduled.");
  };

  const handleSendScheduledNow = async (id: string) => {
    const resp = await fetch(`/api/scheduled/${encodeURIComponent(id)}/send-now`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) {
      setScheduledMessages((prev) => prev.filter((s) => s.id !== id));
    } else {
      showToast("Could not send scheduled message.");
    }
  };

  const handleCancelScheduled = async (id: string) => {
    const resp = await fetch(`/api/scheduled/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (resp.ok) {
      setScheduledMessages((prev) => prev.filter((s) => s.id !== id));
      showToast("Scheduled message canceled.");
    }
  };

  const handleToggleBookmark = async (messageId: string) => {
    const resp = await fetch(`/api/messages/${encodeURIComponent(messageId)}/bookmark`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        bookmarkIds: string[];
        bookmarks: BookmarkedMessage[];
      };
      setBookmarks(data.bookmarks);
      setMe((prev) => (prev ? { ...prev, bookmarks: data.bookmarkIds } : prev));
      const added = data.bookmarkIds.includes(messageId);
      showToast(added ? "Saved to bookmarks." : "Removed from bookmarks.");
    }
  };

  const handleToggleBlock = async (targetUserId: string) => {
    const resp = await fetch(`/api/users/${encodeURIComponent(targetUserId)}/block`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) {
      const data = (await resp.json()) as { blockedUserIds: string[] };
      setMe((prev) => (prev ? { ...prev, blockedUserIds: data.blockedUserIds } : prev));
      const blockedNow = data.blockedUserIds.includes(targetUserId);
      showToast(blockedNow ? "Member blocked." : "Member unblocked.");
    }
  };

  const handleJoinPublicServer = async (serverId: string) => {
    const resp = await fetch(`/api/servers/${encodeURIComponent(serverId)}/join-public`, {
      method: "POST",
      credentials: "include",
    });
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Could not join server.");
      return;
    }
    const data = (await resp.json()) as { server: Server; channels: Channel[] };
    setServers((prev) =>
      prev.some((s) => s.id === data.server.id)
        ? prev.map((s) => (s.id === data.server.id ? data.server : s))
        : [...prev, data.server],
    );
    setChannels((prev) => {
      const ids = new Set(prev.map((c) => c.id));
      return [...prev, ...data.channels.filter((c) => !ids.has(c.id))];
    });
    setViewMode("server");
    setActiveServerId(data.server.id);
    setActiveChannelId(
      data.channels.find((c) => c.type === "text")?.id || data.channels[0]?.id || null,
    );
    showToast(`Joined ${data.server.name}.`);
  };

  const handleSendThreadMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadRoot || !threadDraft.trim()) return;
    const text = threadDraft.trim();
    setThreadDraft("");
    const resp = await fetch("/api/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: activeThreadRoot.channelId,
        threadParentId: activeThreadRoot.id,
        content: text,
      }),
    });
    if (resp.ok) {
      const { message } = (await resp.json()) as { message: Message };
      setThreadMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
    } else {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Could not send reply.");
    }
  };

  const handleReact = async (messageId: string, emoji: string, isSuper = false) => {
    await fetch(`/api/messages/${encodeURIComponent(messageId)}/react`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, isSuper }),
    });
  };

  const handlePin = async (messageId: string) => {
    const resp = await fetch(`/api/messages/${encodeURIComponent(messageId)}/pin`, {
      method: "POST",
      credentials: "include",
    });
    if (!resp.ok) {
      showToast("You do not have permission to pin messages here.");
    }
  };

  const handleEdit = async (messageId: string, content: string) => {
    await fetch(`/api/messages/${encodeURIComponent(messageId)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  };

  const handleDelete = async (messageId: string) => {
    await fetch(`/api/messages/${encodeURIComponent(messageId)}`, {
      method: "DELETE",
      credentials: "include",
    });
  };

  const handleAddCustomEmoji = async (name: string, symbol: string) => {
    await fetch("/api/emojis", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, symbol, serverId: activeServerId }),
    });
  };

  const handleSaveProfile = async (patch: Record<string, unknown>) => {
    const resp = await fetch("/api/profile", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      const { user } = (await resp.json()) as { user: UserProfile };
      setMe(user);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
    }
  };

  const handleOpenDm = async (targetUserId: string) => {
    const resp = await fetch("/api/dms", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    if (resp.ok) {
      const { dm } = (await resp.json()) as { dm: DirectMessageChannel };
      setDms((prev) => (prev.some((d) => d.id === dm.id) ? prev : [dm, ...prev]));
      setViewMode("dm");
      setActiveDmId(dm.id);
      setActiveThreadRoot(null);
      setMobileNavOpen(false);
    } else {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || "Cannot open direct message with this user.");
    }
  };

  const handleOpenMentions = async () => {
    setRightPanel((p) => (p === "mentions" ? "members" : "mentions"));
    const resp = await fetch("/api/mentions", { credentials: "include" });
    if (resp.ok) {
      const data = (await resp.json()) as { mentions: MentionItem[] };
      setMentions(data.mentions || []);
    }
  };

  const handleJumpToMessage = (result: SearchResult) => {
    if (result.serverId) {
      setViewMode("server");
      setActiveServerId(result.serverId);
      setActiveChannelId(result.channelId);
    } else {
      setViewMode("dm");
      setActiveDmId(result.channelId);
    }
    setHighlightedMsgId(result.id);
    window.setTimeout(() => setHighlightedMsgId(null), 2400);
  };

  const handleSelectServer = (srvId: string) => {
    setViewMode("server");
    setActiveServerId(srvId);
    setActiveThreadRoot(null);
    const firstText = channels.find((c) => c.serverId === srvId && c.type === "text");
    setActiveChannelId(firstText?.id || channels.find((c) => c.serverId === srvId)?.id || null);
  };

  const handleDeleteChannel = async (channelId: string) => {
    const resp = await fetch(`/api/channels/${encodeURIComponent(channelId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!resp.ok) {
      showToast("Cannot delete the last text channel.");
    }
  };

  const handleCopyInvite = () => {
    if (!activeServer) return;
    void navigator.clipboard?.writeText(activeServer.inviteCode);
    setCopiedInvite(true);
    showToast(`Copied invite code: ${activeServer.inviteCode}`);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const refreshFriends = async () => {
    const resp = await fetch("/api/friends", { credentials: "include" });
    if (resp.ok) {
      const data = (await resp.json()) as { friends?: FriendEntry[] };
      if (Array.isArray(data.friends)) setFriends(data.friends);
    }
  };

  const refreshNotifications = async () => {
    const resp = await fetch("/api/notifications", { credentials: "include" });
    if (resp.ok) {
      const data = (await resp.json()) as { notifications?: NotificationItem[] };
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
    }
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    const resp = await fetch("/api/friends/request", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    const data = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      showToast(data.error || "Could not send friend request.");
      return;
    }
    showToast("Friend request sent.");
    void refreshFriends();
  };

  const handleCopyMessage = (content: string) => {
    void navigator.clipboard?.writeText(content);
    showToast("Message copied.");
  };

  const handleResendVerification = async () => {
    setVerifyBusy(true);
    try {
      const resp = await fetch("/api/auth/verification/resend", {
        method: "POST",
        credentials: "include",
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        previewCode?: string;
        alreadyVerified?: boolean;
      };
      if (!resp.ok) {
        showToast(data.error || "Could not send verification code.");
        return;
      }
      if (data.alreadyVerified) {
        setMe((cur) => (cur ? { ...cur, emailVerified: true } : cur));
        showToast("Your email is already verified.");
        return;
      }
      setVerifyShowCode(true);
      if (data.previewCode) setVerifyPreviewCode(data.previewCode);
      showToast(data.message || "Verification code sent.");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleConfirmVerification = async () => {
    if (!verifyCodeInput.trim()) return;
    setVerifyBusy(true);
    try {
      const resp = await fetch("/api/auth/verification/confirm", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: verifyCodeInput.trim() }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        user?: UserProfile;
      };
      if (!resp.ok) {
        showToast(data.error || "Invalid verification code.");
        return;
      }
      if (data.user) setMe(data.user);
      setVerifyShowCode(false);
      setVerifyCodeInput("");
      setVerifyPreviewCode(null);
      showToast("Email verified!");
    } finally {
      setVerifyBusy(false);
    }
  };

  const pendingIncomingFriends = useMemo(
    () =>
      me
        ? friends.filter((f) => f.status === "pending" && f.recipientId === me.id).length
        : 0,
    [friends, me],
  );
  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  const claimableQuestsCount = useMemo(
    () =>
      quests.filter((q) => {
        const prog = me?.questProgress?.[q.id];
        return prog && !prog.claimedAt && prog.progress >= q.target;
      }).length,
    [quests, me?.questProgress],
  );
  const acceptedFriendIds = useMemo(
    () =>
      me
        ? new Set(
            friends
              .filter((f) => f.status === "accepted")
              .map((f) => (f.requesterId === me.id ? f.recipientId : f.requesterId)),
          )
        : new Set<string>(),
    [friends, me],
  );

  const serverChannels = useMemo(
    () => (activeServer ? channels.filter((c) => c.serverId === activeServer.id) : []),
    [activeServer, channels],
  );
  const groupedCategories = useMemo(() => {
    const groups = new Map<string, Channel[]>();
    for (const ch of serverChannels) {
      const list = groups.get(ch.category) || [];
      list.push(ch);
      groups.set(ch.category, list);
    }
    return Array.from(groups.entries());
  }, [serverChannels]);

  const activeServerMembers = useMemo(() => {
    if (!activeServer) return [];
    return activeServer.memberIds
      .map((id) => usersMap.get(id))
      .filter((u): u is UserProfile => Boolean(u));
  }, [activeServer, usersMap]);

  const pinnedMessages = useMemo(() => messages.filter((m) => m.pinned), [messages]);
  const currentTypingNames = useMemo(() => {
    if (!currentTargetChannelId) return [];
    const map = typingByChannel[currentTargetChannelId] || {};
    return Object.keys(map)
      .map((uid) => usersMap.get(uid)?.displayName || "Someone")
      .slice(0, 3);
  }, [currentTargetChannelId, typingByChannel, usersMap]);

  const activeDmPeer = useMemo(() => {
    if (!activeDm || !me || activeDm.isGroup) return null;
    const otherId = activeDm.participantIds.find((id) => id !== me.id) || me.id;
    return usersMap.get(otherId) || null;
  }, [activeDm, me, usersMap]);

  const channelDisplayName =
    viewMode === "home"
      ? "Home"
      : viewMode === "social"
        ? "Social Feed"
        : viewMode === "gaming"
          ? "Gaming & LFG"
          : viewMode === "labs"
            ? "OPERON Labs"
            : viewMode === "creator"
              ? "Creator Dashboard"
              : viewMode === "dm"
                ? activeDm?.isGroup
                  ? activeDm.name || "Group Conversation"
                  : activeDmPeer?.displayName || "Direct Message"
                : activeChannel?.name || "general";
  const channelDisplayTopic =
    viewMode === "home"
      ? "Dashboard, announcements & quick actions"
      : viewMode === "social"
        ? "Community posts & updates"
        : viewMode === "gaming"
          ? "Squads & gaming profiles"
          : viewMode === "labs"
            ? "Experiments, votes & feedback"
            : viewMode === "creator"
              ? "Stats & scheduled posts"
              : viewMode === "dm"
                ? activeDm?.isGroup
                  ? `${activeDm.participantIds.length} members`
                  : activeDmPeer?.statusText || "Direct conversation"
                : activeChannel?.topic || "";

  const isChatView = viewMode === "server" || viewMode === "dm";
  const showSidebarPanel = isChatView && !sidebarCollapsed;

  const handleClaimDaily = async () => {
    const resp = await fetch("/api/shop/daily-reward", {
      method: "POST",
      credentials: "include",
    });
    const d = (await resp.json().catch(() => ({}))) as {
      user?: UserProfile;
      coinsAwarded?: number;
      dailyClaim?: { lastClaimDate: string; streak: number; canClaimToday: boolean };
      error?: string;
    };
    if (!resp.ok || !d.user) {
      showToast(d.error || "Could not claim daily reward.");
      return;
    }
    setMe(d.user);
    if (d.dailyClaim) setDailyClaim(d.dailyClaim);
    showToast(`Daily reward claimed: +${d.coinsAwarded ?? 0} coins.`);
  };

  const handleStartRightResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = rightPanelWidth;
    let latestWidth = startWidth;
    const onMove = (ev: MouseEvent) => {
      latestWidth = Math.min(420, Math.max(220, startWidth + (startX - ev.clientX)));
      setRightPanelWidth(latestWidth);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      try {
        localStorage.setItem("operon_right_panel_width", String(latestWidth));
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  if (loading || !me) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--bg-main)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-main)] text-[var(--ink-primary)]">
      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Click-outside backdrop for category flyout */}
      {openCategory && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setOpenCategory(null)}
        />
      )}

      {/* Left Category Rail + Flyout Drawer + Channel Sidebar */}
      <div
        ref={categoryFlyoutRef}
        className={`fixed inset-y-0 left-0 z-40 flex transition-transform duration-200 md:static md:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Clean 5-Category Icon Rail */}
        <aside className="relative z-40 flex w-[70px] shrink-0 flex-col items-center gap-2 border-r border-[var(--border-subtle)] bg-[var(--bg-rail)] py-3">
          {/* 1. Hub */}
          <button
            type="button"
            onClick={() => setOpenCategory((cur) => (cur === "hub" ? null : "hub"))}
            title="Hub (Home, Social, Gaming, Creator, Labs)"
            aria-expanded={openCategory === "hub"}
            className="group flex w-14 flex-col items-center gap-1 rounded-xl py-1 transition"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center overflow-hidden transition-all ${
                openCategory === "hub" ||
                viewMode === "home" ||
                viewMode === "social" ||
                viewMode === "gaming" ||
                viewMode === "labs" ||
                viewMode === "creator"
                  ? "rounded-2xl ring-2 ring-[var(--accent)]"
                  : "rounded-full group-hover:rounded-2xl"
              }`}
            >
              <img src={operonIcon} alt="Hub" className="h-full w-full object-cover" />
            </div>
            <span
              className={`text-[10px] font-medium ${
                openCategory === "hub" ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              }`}
            >
              Hub
            </span>
          </button>

          <div className="h-px w-8 bg-[var(--border-subtle)]" />

          {/* 2. Messages & Friends */}
          <button
            type="button"
            onClick={() => setOpenCategory((cur) => (cur === "chat" ? null : "chat"))}
            title="Messages, Friends & Notifications"
            aria-expanded={openCategory === "chat"}
            className="group flex w-14 flex-col items-center gap-1 rounded-xl py-1 transition"
          >
            <div
              className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                openCategory === "chat" || viewMode === "dm"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] group-hover:bg-[var(--bg-hover)] group-hover:text-[var(--ink-primary)]"
              }`}
            >
              <MessageSquare className="h-4.5 w-4.5" />
              {pendingIncomingFriends + unreadNotifsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-[var(--bg-rail)]">
                  {pendingIncomingFriends + unreadNotifsCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] font-medium ${
                openCategory === "chat" ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              }`}
            >
              Chat
            </span>
          </button>

          {/* 3. Communities */}
          <button
            type="button"
            onClick={() => setOpenCategory((cur) => (cur === "communities" ? null : "communities"))}
            title="Servers & Discovery"
            aria-expanded={openCategory === "communities"}
            className="group flex w-14 flex-col items-center gap-1 rounded-xl py-1 transition"
          >
            <div
              className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                openCategory === "communities" || viewMode === "server"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] group-hover:bg-[var(--bg-hover)] group-hover:text-[var(--ink-primary)]"
              }`}
            >
              <Compass className="h-4.5 w-4.5" />
            </div>
            <span
              className={`text-[10px] font-medium ${
                openCategory === "communities" ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              }`}
            >
              Servers
            </span>
          </button>

          {/* 4. Rewards & Shop */}
          <button
            type="button"
            onClick={() => setOpenCategory((cur) => (cur === "rewards" ? null : "rewards"))}
            title="Shop, Quests & Daily Rewards"
            aria-expanded={openCategory === "rewards"}
            className="group flex w-14 flex-col items-center gap-1 rounded-xl py-1 transition"
          >
            <div
              className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                openCategory === "rewards"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] group-hover:bg-[var(--bg-hover)] group-hover:text-[var(--ink-primary)]"
              }`}
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              {(claimableQuestsCount > 0 || dailyClaim.canClaimToday) && (
                <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[var(--bg-rail)]" />
              )}
            </div>
            <span
              className={`text-[10px] font-medium ${
                openCategory === "rewards" ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              }`}
            >
              Rewards
            </span>
          </button>

          <div className="mt-auto h-px w-8 bg-[var(--border-subtle)]" />

          {/* 5. System & Governance */}
          <button
            type="button"
            onClick={() => setOpenCategory((cur) => (cur === "system" ? null : "system"))}
            title="Tools, Support, Docs & Governance"
            aria-expanded={openCategory === "system"}
            className="group flex w-14 flex-col items-center gap-1 rounded-xl py-1 transition"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl transition ${
                openCategory === "system"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : me.platformRole === "owner"
                    ? "bg-amber-500/15 text-amber-300 group-hover:bg-amber-500/25"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] group-hover:bg-[var(--bg-hover)] group-hover:text-[var(--ink-primary)]"
              }`}
            >
              {me.platformRole === "owner" ? (
                <Crown className="h-4.5 w-4.5" />
              ) : (
                <Shield className="h-4.5 w-4.5" />
              )}
            </div>
            <span
              className={`text-[10px] font-medium ${
                openCategory === "system" ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
              }`}
            >
              More
            </span>
          </button>
        </aside>

        {/* Category Flyout Panel */}
        {openCategory && (
          <div className="absolute inset-y-0 left-[70px] z-50 flex w-64 flex-col border-r border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                {openCategory === "hub"
                  ? "Hub & Spaces"
                  : openCategory === "chat"
                    ? "Chat & Social"
                    : openCategory === "communities"
                      ? "Communities"
                      : openCategory === "rewards"
                        ? "Shop & Rewards"
                        : "Tools & Console"}
              </span>
              <button
                type="button"
                onClick={() => setOpenCategory(null)}
                aria-label="Close category menu"
                className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
              {openCategory === "hub" && (
                <>
                  {(
                    [
                      ["home", "Home Dashboard", "Overview & quick actions", Home],
                      ["social", "Social Feed", "Posts, comments & follows", Sparkles],
                      ["gaming", "Gaming & LFG", "Squads & gaming card", Gamepad2],
                      ["creator", "Creator Dashboard", "Stats & scheduled posts", BadgeCheck],
                      ["labs", "OPERON Labs", "Betas, votes & bugs", FlaskConical],
                    ] as const
                  ).map(([id, label, desc, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setViewMode(id);
                        setActiveThreadRoot(null);
                        setOpenCategory(null);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                        viewMode === id
                          ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{label}</p>
                        <p className="truncate text-[11px] text-[var(--ink-muted)]">{desc}</p>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {openCategory === "chat" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode("dm");
                      setActiveThreadRoot(null);
                      if (!activeDmId && dms[0]) setActiveDmId(dms[0].id);
                      setOpenCategory(null);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                      viewMode === "dm"
                        ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Direct Messages</p>
                      <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {dms.length} conversations
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void refreshFriends();
                      setShowFriends(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserPlus className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Friends & Group DMs</p>
                        <p className="text-[11px] text-[var(--ink-muted)]">Requests & member search</p>
                      </div>
                    </div>
                    {pendingIncomingFriends > 0 && (
                      <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                        {pendingIncomingFriends}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void refreshNotifications();
                      setShowNotifications(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Bell className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Notifications</p>
                        <p className="text-[11px] text-[var(--ink-muted)]">Mentions & alerts</p>
                      </div>
                    </div>
                    {unreadNotifsCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                        {unreadNotifsCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              {openCategory === "communities" && (
                <>
                  <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Your Servers ({servers.length})
                  </p>
                  {servers.map((srv) => {
                    const selected = viewMode === "server" && activeServerId === srv.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          handleSelectServer(srv.id);
                          setOpenCategory(null);
                        }}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition ${
                          selected
                            ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-surface)] text-xs font-semibold">
                          {srv.icon ? (
                            <img src={srv.icon} alt={srv.name} className="h-full w-full object-cover" />
                          ) : (
                            srv.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{srv.name}</p>
                          <p className="truncate text-[11px] text-[var(--ink-muted)] tabular-nums">
                            {srv.memberIds.length} members
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  <div className="my-2 h-px bg-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowDiscovery(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Compass className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <span className="text-sm font-medium">Discover Public Servers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowServerCreate(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[#2eb872] hover:bg-[var(--bg-hover)]"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span className="text-sm font-medium">Create or Join Server</span>
                  </button>
                </>
              )}

              {openCategory === "rewards" && (
                <>
                  {dailyClaim.canClaimToday && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleClaimDaily();
                        setOpenCategory(null);
                      }}
                      className="mb-1 flex w-full items-center justify-between rounded-lg bg-[var(--accent)] px-3 py-2.5 text-left text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      <span>Claim Daily Reward</span>
                      <span className="tabular-nums">{dailyClaim.streak}-day streak</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowShop(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">OPERON Shop</p>
                      <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {me.coins.toLocaleString()} coins available
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuests(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Quests & Progression</p>
                        <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                          Level {me.level} · {me.xp} XP
                        </p>
                      </div>
                    </div>
                    {claimableQuestsCount > 0 && (
                      <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-black">
                        {claimableQuestsCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              {openCategory === "system" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickSwitcher(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Search className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Command Palette</p>
                      <p className="text-[11px] text-[var(--ink-muted)]">Quick jump (Ctrl+K)</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSupport(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <LifeBuoy className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <span className="text-sm font-medium">Support Tickets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowInfo(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                    <span className="text-sm font-medium">About, Status & Docs</span>
                  </button>
                  {me.platformRole === "member" && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowModApp(true);
                        setOpenCategory(null);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                      <span className="text-sm font-medium">Apply for Moderator</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowStaffDashboard(true);
                      setOpenCategory(null);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-[var(--bg-hover)] ${
                      me.platformRole === "owner" ? "text-amber-300" : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {me.platformRole === "owner" ? (
                      <Crown className="h-4 w-4 shrink-0" />
                    ) : (
                      <Shield className="h-4 w-4 shrink-0" />
                    )}
                    <span className="text-sm font-medium">
                      {me.platformRole === "owner"
                        ? "Owner Control Center"
                        : me.platformRole !== "member"
                          ? "Staff Dashboard"
                          : "Owner / Staff Console"}
                    </span>
                  </button>
                  <div className="my-2 h-px bg-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettings(true);
                      setOpenCategory(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    <span className="text-sm font-medium">User Settings</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}


        {/* Channel / DM Sidebar */}
        <aside className={`${showSidebarPanel ? "flex" : "hidden"} w-60 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]`}>
          {viewMode === "server" && activeServer ? (
            <>
              <div className="relative h-20 shrink-0 overflow-hidden border-b border-[var(--border-subtle)]">
                {activeServer.banner && (
                  <img
                    src={activeServer.banner}
                    alt=""
                    className="h-full w-full object-cover opacity-80"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3.5 py-2.5">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-white">
                      {activeServer.name}
                    </h2>
                    <p className="text-[11px] text-white/70">Level 3 · All perks free</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      title="Copy invite code"
                      className="rounded-md bg-black/40 p-1.5 text-white/85 hover:bg-black/65"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowServerSettings(true)}
                      title="Server settings"
                      className="rounded-md bg-black/40 p-1.5 text-white/85 hover:bg-black/65"
                    >
                      <Settings className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-2 py-3">
                {groupedCategories.map(([cat, list]) => {
                  const firstType = list[0]?.type || "text";
                  const isCollapsed = Boolean(collapsedCategories[cat]);
                  return (
                    <div key={cat} className="mb-3">
                      <div className="mb-1 flex items-center justify-between px-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
                          }
                          aria-expanded={!isCollapsed}
                          className="flex min-w-0 flex-1 items-center gap-1 rounded py-0.5 text-left text-[11px] font-semibold tracking-wide text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-3 w-3 shrink-0" />
                          ) : (
                            <ChevronDown className="h-3 w-3 shrink-0" />
                          )}
                          <span className="truncate">{cat}</span>
                          <span className="ml-1 text-[10px] font-normal tabular-nums opacity-70">
                            {list.length}
                          </span>
                        </button>
                        {canManageChannels && (
                          <button
                            type="button"
                            onClick={() => setShowChannelCreate(firstType)}
                            title={`Add channel to ${cat}`}
                            className="rounded p-0.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {!isCollapsed && (
                      <div className="space-y-0.5">
                        {list.map((ch) => {
                          const isActive = activeChannelId === ch.id;
                          const voiceMembers =
                            ch.type === "voice"
                              ? voiceParticipants.filter((v) => v.channelId === ch.id)
                              : [];
                          return (
                            <div key={ch.id}>
                              <div className="group flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveChannelId(ch.id);
                                    setActiveThreadRoot(null);
                                    setMobileNavOpen(false);
                                  }}
                                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${
                                    isActive
                                      ? "bg-[var(--bg-active)] font-medium text-[var(--ink-primary)]"
                                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                                  }`}
                                >
                                  {ch.type === "voice" ? (
                                    <Volume2 className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                                  ) : ch.type === "forum" ? (
                                    <MessageSquareText className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                                  ) : (
                                    <Hash className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                                  )}
                                  <span className="truncate">{ch.name}</span>
                                </button>
                                {canManageChannels && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteChannel(ch.id)}
                                    title="Delete channel"
                                    className="rounded p-1 text-[var(--ink-muted)] opacity-0 transition hover:text-red-400 group-hover:opacity-100"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                              {voiceMembers.length > 0 && (
                                <div className="mt-0.5 space-y-1 pl-7 pr-2">
                                  {voiceMembers.map((vm) => {
                                    const vu = usersMap.get(vm.userId);
                                    return (
                                      <div
                                        key={vm.userId}
                                        className="flex items-center gap-2 py-0.5 text-xs text-[var(--ink-secondary)]"
                                      >
                                        <Avatar
                                          src={vu?.avatar}
                                          name={vu?.displayName || "Member"}
                                          size="xs"
                                        />
                                        <span className="truncate">{vu?.displayName || "Member"}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      )}
                    </div>
                  );
                })}
                {copiedInvite && (
                  <p className="px-2 text-xs text-[#2eb872]">Invite code copied</p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex h-12 shrink-0 items-center border-b border-[var(--border-subtle)] px-3">
                <button
                  type="button"
                  onClick={() => setShowQuickSwitcher(true)}
                  className="flex w-full items-center gap-2 rounded-lg bg-[var(--bg-rail)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="truncate">Find conversation...</span>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-2 py-3">
                <p className="mb-1.5 px-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                  Direct Messages
                </p>
                <div className="space-y-0.5">
                  {dms.map((dm) => {
                    const otherId = dm.participantIds.find((id) => id !== me.id) || me.id;
                    const peer = dm.isGroup ? null : usersMap.get(otherId);
                    const selected = activeDmId === dm.id;
                    const label = dm.isGroup
                      ? dm.name || "Group Conversation"
                      : peer?.displayName || "Member";
                    return (
                      <button
                        key={dm.id}
                        type="button"
                        onClick={() => {
                          setActiveDmId(dm.id);
                          setActiveThreadRoot(null);
                          setMobileNavOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition ${
                          selected
                            ? "bg-[var(--bg-active)] font-medium text-[var(--ink-primary)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        {dm.isGroup ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/20 text-[var(--accent-hover)]">
                            <Users className="h-4 w-4" />
                          </div>
                        ) : (
                          <Avatar
                            src={peer?.avatar}
                            name={label}
                            size="sm"
                            status={onlineSet.has(otherId) ? peer?.status || "online" : "offline"}
                            showStatus
                          />
                        )}
                        <div className="min-w-0 flex-1 text-left">
                          <span className="block truncate">{label}</span>
                          {dm.isGroup && (
                            <span className="block text-[10px] text-[var(--ink-muted)]">
                              {dm.participantIds.length} members
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  {dms.length === 0 && (
                    <p className="px-2 py-4 text-xs text-[var(--ink-muted)]">
                      Click any member in a server to start a DM.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Connected voice bar */}
          {myVoiceState && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-rail)] px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#2eb872]">Voice Connected</p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                  {channels.find((c) => c.id === myVoiceState.channelId)?.name || "Voice"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => sendWs("voice:leave", {})}
                className="rounded-md px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10"
              >
                Leave
              </button>
            </div>
          )}

          {/* Bottom User Bar */}
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-rail)] px-2.5">
            <button
              type="button"
              onClick={() => setProfileTarget(me)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left transition hover:bg-[var(--bg-hover)]"
            >
              <Avatar
                src={me.avatar}
                name={me.displayName}
                size="sm"
                frame={me.avatarFrame}
                status={me.status}
                showStatus
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                  {me.displayName}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                  {me.statusText || me.status}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() =>
                  myVoiceState
                    ? sendWs("voice:update", { muted: !myVoiceState.muted })
                    : showToast("Join a voice channel to mute.")
                }
                title="Toggle mute"
                className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                {myVoiceState?.muted ? <MicOff className="h-4 w-4 text-red-400" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  myVoiceState
                    ? sendWs("voice:update", { deafened: !myVoiceState.deafened })
                    : showToast("Join a voice channel to deafen.")
                }
                title="Toggle deafen"
                className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                {myVoiceState?.deafened ? <HeadphoneOff className="h-4 w-4 text-red-400" /> : <Headphones className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="User settings"
                className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Main Content Stage */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-main)]">
        {/* Top Header */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation"
              className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            {isChatView && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label="Toggle sidebar"
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] md:inline-flex"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}
            {viewMode === "home" ? (
              <Home className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "social" ? (
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "gaming" ? (
              <Gamepad2 className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "labs" ? (
              <FlaskConical className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "creator" ? (
              <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "server" && activeChannel?.type === "voice" ? (
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "server" && activeChannel?.type === "forum" ? (
              <MessageSquareText className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : viewMode === "dm" ? (
              <MessageSquare className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            ) : (
              <Hash className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            )}
            <h1 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
              {channelDisplayName}
            </h1>
            {channelDisplayTopic && (
              <span className="hidden truncate text-xs text-[var(--ink-muted)] lg:inline">
                · {channelDisplayTopic}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowQuickSwitcher(true)}
              title="Command Palette (Ctrl+K)"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1 text-xs text-[var(--ink-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ctrl+K</span>
            </button>
            {isChatView && (
              <button
                type="button"
                onClick={() => {
                  setSearchSeed("");
                  setRightPanel((p) => (p === "search" ? "members" : "search"));
                }}
                className="hidden items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1 text-xs text-[var(--ink-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:flex"
              >
                <span>Search</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRightPanel((p) => (p === "pins" ? "members" : "pins"))}
              title="Pinned messages"
              className={`rounded-lg p-1.5 transition ${
                rightPanel === "pins"
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Pin className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRightPanel((p) => (p === "bookmarks" ? "members" : "bookmarks"))}
              title="Saved bookmarks"
              className={`rounded-lg p-1.5 transition ${
                rightPanel === "bookmarks"
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Bookmark className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRightPanel((p) => (p === "scheduled" ? "members" : "scheduled"))}
              title="Scheduled messages"
              className={`relative rounded-lg p-1.5 transition ${
                rightPanel === "scheduled"
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Clock className="h-4 w-4" />
              {scheduledMessages.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-semibold tabular-nums text-white">
                  {scheduledMessages.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleOpenMentions()}
              title="Mentions & replies"
              className={`rounded-lg p-1.5 transition ${
                rightPanel === "mentions"
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <AtSign className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshNotifications();
                setShowNotifications(true);
              }}
              title="Notifications"
              className="relative rounded-lg p-1.5 text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-semibold tabular-nums text-white">
                  {unreadNotifsCount}
                </span>
              )}
            </button>
            {viewMode === "server" && (
              <button
                type="button"
                onClick={() => setRightPanel((p) => (p === "members" ? "none" : "members"))}
                title="Members"
                className={`rounded-lg p-1.5 transition ${
                  rightPanel === "members"
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Users className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Email verification banner */}
        {!me.emailVerified && !verifyDismissed && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <MailCheck className="h-4 w-4 shrink-0 text-amber-300" />
              <span>Verify your account email to secure your profile and earn full community access.</span>
              {verifyPreviewCode && (
                <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  Preview code: {verifyPreviewCode}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {verifyShowCode && (
                <>
                  <input
                    value={verifyCodeInput}
                    onChange={(e) => setVerifyCodeInput(e.target.value)}
                    placeholder="6-digit code"
                    maxLength={8}
                    className="w-24 rounded-md border border-amber-400/40 bg-black/30 px-2 py-1 font-mono text-[11px] text-white placeholder:font-sans placeholder:text-amber-200/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={verifyBusy}
                    onClick={() => void handleConfirmVerification()}
                    className="rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-amber-300 disabled:opacity-50"
                  >
                    Verify
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => void handleResendVerification()}
                className="rounded-md border border-amber-400/40 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/20 disabled:opacity-50"
              >
                {verifyShowCode ? "Resend" : "Send Code"}
              </button>
              <button
                type="button"
                onClick={() => setVerifyDismissed(true)}
                aria-label="Dismiss verification notice"
                className="rounded p-1 text-amber-200/80 hover:bg-black/20 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Offline / Maintenance Banner */}
        {!isOnlineNet && <OfflineIndicator />}
        {platformConfig.maintenanceMode && (
          <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-xs text-amber-100">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              {platformConfig.maintenanceMessage || "Scheduled maintenance is currently in progress."}
            </span>
          </div>
        )}

        {/* Main Workspace Body */}
        {viewMode === "home" ? (
          <HomeDashboard
            me={me}
            users={users}
            onlineSet={onlineSet}
            servers={servers}
            dms={dms}
            friends={friends}
            quests={quests}
            announcements={announcements}
            streak={dailyClaim.streak}
            canClaimDaily={dailyClaim.canClaimToday}
            onClaimDaily={handleClaimDaily}
            onOpenServer={(srvId) => handleSelectServer(srvId)}
            onOpenDm={(dmId) => {
              setViewMode("dm");
              setActiveDmId(dmId);
            }}
            onOpenProfile={(u) => setProfileTarget(u)}
            onNavigateView={(v) => {
              if (
                v === "home" ||
                v === "server" ||
                v === "dm" ||
                v === "social" ||
                v === "gaming" ||
                v === "labs" ||
                v === "creator"
              ) {
                setViewMode(v);
              }
            }}
            onOpenModal={(m) => {
              if (m === "friends") {
                void refreshFriends();
                setShowFriends(true);
              } else if (m === "shop") setShowShop(true);
              else if (m === "quests") setShowQuests(true);
              else if (m === "discovery") setShowDiscovery(true);
              else if (m === "settings") setShowSettings(true);
              else if (m === "support") setShowSupport(true);
              else if (m === "info") setShowInfo(true);
            }}
          />
        ) : viewMode === "social" ? (
          <SocialFeedView
            me={me}
            usersMap={usersMap}
            servers={servers}
            followingIds={followingIds}
            savedPostIds={savedPostIds}
            onFollowingChanged={setFollowingIds}
            onSavedChanged={setSavedPostIds}
            onSelectProfile={(uid) => {
              const target = usersMap.get(uid);
              if (target) setProfileTarget(target);
            }}
            onReportPost={(post) =>
              setReportTarget({
                targetType: "post",
                targetId: post.id,
                targetUserId: post.authorId,
                targetLabel: post.content.slice(0, 60) || "Social post",
              })
            }
            onUploadImage={async (file) => {
              const att = await uploadFile(file);
              return att ? att.url : null;
            }}
          />
        ) : viewMode === "gaming" ? (
          <GamingHubView
            me={me}
            usersMap={usersMap}
            userExtras={userExtras}
            onExtrasUpdated={setUserExtras}
            onSelectProfile={(uid) => {
              const target = usersMap.get(uid);
              if (target) setProfileTarget(target);
            }}
          />
        ) : viewMode === "labs" ? (
          <LabsView />
        ) : viewMode === "creator" ? (
          <CreatorDashboardView onExtrasUpdated={setUserExtras} />
        ) : viewMode === "server" && activeChannel?.type === "voice" ? (
          <VoiceRoom
            channel={activeChannel}
            participants={voiceParticipants.filter((v) => v.channelId === activeChannel.id)}
            usersMap={usersMap}
            meId={me.id}
            myState={myVoiceState}
            onJoin={(streamQuality) =>
              sendWs("voice:join", { channelId: activeChannel.id, streamQuality })
            }
            onLeave={() => sendWs("voice:leave", {})}
            onUpdateState={(patch) => sendWs("voice:update", patch as Record<string, unknown>)}
            onPlaySound={(soundId) => sendWs("soundboard:play", { soundId })}
          />
        ) : viewMode === "server" && activeChannel?.type === "forum" && activeServer ? (
          <ForumBoard
            channel={activeChannel}
            server={activeServer}
            posts={messages}
            threadCounts={threadCounts}
            usersMap={usersMap}
            meId={me.id}
            canModerate={canManageMessages}
            defaultTags={defaultForumTags}
            onCreatePost={handleCreateForumPost}
            onOpenPost={(post) => {
              setActiveThreadRoot(post);
              setRightPanel("thread");
            }}
            onUpdatePostMeta={handleUpdateForumMeta}
          />
        ) : currentTargetChannelId ? (
          <div
            className="flex flex-1 flex-col overflow-hidden"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleAttachFiles(e.dataTransfer.files);
            }}
          >
            <MessageList
              channelName={channelDisplayName}
              channelTopic={channelDisplayTopic}
              isDm={viewMode === "dm"}
              messages={messages}
              threadCounts={threadCounts}
              usersMap={usersMap}
              onlineSet={onlineSet}
              meId={me.id}
              server={activeServer}
              emojis={emojis}
              highlightedId={highlightedMsgId}
              bookmarkedIds={bookmarkedIds}
              blockedIds={blockedIds}
              blurMedia={me.settings?.privacy?.blurMedia ?? false}
              canDeleteAny={canManageMessages}
              onReply={(msg) => setReplyTo(msg)}
              onOpenThread={(msg) => {
                setActiveThreadRoot(msg);
                setRightPanel("thread");
              }}
              onReact={(id, em, isSuper) => void handleReact(id, em, isSuper)}
              onPin={(id) => void handlePin(id)}
              onBookmark={(id) => void handleToggleBookmark(id)}
              onVotePoll={(msgId, optId) => void handleVotePoll(msgId, optId)}
              onEdit={handleEdit}
              onDelete={(id) => void handleDelete(id)}
              onCopyMessage={handleCopyMessage}
              onReportMessage={(msg) =>
                setReportTarget({
                  targetType: "message",
                  targetId: msg.id,
                  targetUserId: msg.authorId,
                  channelId: msg.channelId,
                  targetLabel: msg.content.slice(0, 80) || "Message",
                })
              }
              onOpenProfile={(u) => setProfileTarget(u)}
              onAddCustomEmoji={handleAddCustomEmoji}
            />

            {/* Composer */}
            <div className="relative shrink-0 px-4 pb-4 pt-1 sm:px-6">
              {filteredSlash.length > 0 && (
                <div className="absolute bottom-full left-4 right-4 z-30 mb-1 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-1.5 shadow-2xl sm:left-6 sm:right-6">
                  {filteredSlash.map((item, idx) => (
                    <button
                      key={`${item.source}-${item.cmd}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setDraft(`/${item.cmd} `);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                        idx === slashIndex
                          ? "bg-[var(--accent)]/20 text-[var(--ink-primary)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-mono font-medium">
                        <Slash className="h-3 w-3 text-[var(--accent-hover)]" />
                        {item.label}
                      </span>
                      <span className="truncate text-[11px] text-[var(--ink-muted)]">
                        {item.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {replyTo && (
                <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-1.5 text-xs text-[var(--ink-secondary)]">
                  <span>
                    Replying to{" "}
                    <strong className="text-[var(--ink-primary)]">
                      {usersMap.get(replyTo.authorId)?.displayName || "Member"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {pendingAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2 border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-2">
                  {pendingAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                    >
                      <span className="max-w-36 truncate text-[var(--ink-primary)]">{att.name}</span>
                      <span className="tabular-nums text-[var(--ink-muted)]">{formatBytes(att.size)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="text-[var(--ink-muted)] hover:text-red-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => void handleSendMessage(e)}
                className={`relative flex items-end gap-2 border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 focus-within:border-[var(--border-strong)] ${
                  replyTo || pendingAttachments.length > 0 ? "rounded-b-xl" : "rounded-xl"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleAttachFiles(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  title="Upload files (up to 25 MB each)"
                  className="mb-0.5 rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                </button>

                <textarea
                  value={draft}
                  onChange={(e) => handleTyping(e.target.value)}
                  onKeyDown={(e) => {
                    if (filteredSlash.length > 0) {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSlashIndex((i) => (i + 1) % filteredSlash.length);
                        return;
                      }
                      if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSlashIndex((i) => (i - 1 + filteredSlash.length) % filteredSlash.length);
                        return;
                      }
                      if (e.key === "Tab") {
                        e.preventDefault();
                        const chosen = filteredSlash[slashIndex];
                        if (chosen) setDraft(`/${chosen.cmd} `);
                        return;
                      }
                    }
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  maxLength={4000}
                  rows={1}
                  placeholder={`Message ${viewMode === "dm" ? channelDisplayName : `#${channelDisplayName}`} · Type / for commands`}
                  className="max-h-40 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                />

                <div className="relative flex items-center gap-0.5">
                  {draft.length > 3200 && (
                    <span className="px-1 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {draft.length}/4000
                    </span>
                  )}
                  {canCreatePolls && (
                    <button
                      type="button"
                      onClick={() => setShowPollBuilder(true)}
                      title="Create poll"
                      className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <BarChart3 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    title="Schedule message"
                    className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Clock className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowComposerEmoji((v) => !v)}
                    title="Emoji picker"
                    className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={!draft.trim() && pendingAttachments.length === 0}
                    aria-label="Send message"
                    className="ml-0.5 rounded-lg bg-[var(--accent)] p-1.5 text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-40"
                  >
                    <SendHorizontal className="h-4 w-4" />
                  </button>

                  {showComposerEmoji && (
                    <div className="absolute bottom-11 right-0 z-30">
                      <EmojiPicker
                        emojis={emojis}
                        onSelect={(symbol) => setDraft((prev) => `${prev}${symbol}`)}
                        onAddCustomEmoji={handleAddCustomEmoji}
                        onClose={() => setShowComposerEmoji(false)}
                      />
                    </div>
                  )}
                </div>
              </form>

              <div className="mt-1 flex h-4 items-center justify-between px-1 text-[11px] text-[var(--ink-muted)]">
                <span>
                  {currentTypingNames.length > 0
                    ? `${currentTypingNames.join(", ")} ${currentTypingNames.length === 1 ? "is" : "are"} typing...`
                    : ""}
                </span>
                <span className="hidden tabular-nums sm:inline">
                  {draft.length > 0 ? `${draft.length} / 4,000` : "Markdown, /commands, polls & scheduling"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-[var(--ink-muted)]">
            Select a channel or open a direct message to start chatting.
          </div>
        )}
      </main>

      {/* Right Side Drawer */}
      {rightPanel === "search" && (
        <SearchPanel
          serverId={activeServerId}
          channelId={currentTargetChannelId}
          usersMap={usersMap}
          initialQuery={searchSeed}
          onClose={() => setRightPanel(viewMode === "server" ? "members" : "none")}
          onJumpToMessage={handleJumpToMessage}
        />
      )}

      {rightPanel === "thread" && activeThreadRoot && (() => {
        const isAuthorOrMod = activeThreadRoot.authorId === me.id || canManageMessages;
        const isLockedForMe = Boolean(activeThreadRoot.forumMeta?.locked && !canManageMessages);
        return (
          <aside className="flex h-full w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] sm:w-88 lg:w-96">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <h2 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {activeThreadRoot.forumMeta?.title || "Thread"}
              </h2>
              <div className="flex items-center gap-1">
                {activeThreadRoot.forumMeta && isAuthorOrMod && (
                  <>
                    <button
                      type="button"
                      title={activeThreadRoot.forumMeta.locked ? "Unlock thread" : "Lock thread"}
                      onClick={() =>
                        void handleUpdateForumMeta(activeThreadRoot.id, {
                          locked: !activeThreadRoot.forumMeta?.locked,
                        })
                      }
                      className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      {activeThreadRoot.forumMeta.locked ? (
                        <Unlock className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={activeThreadRoot.forumMeta.archived ? "Restore post" : "Archive post"}
                      onClick={() =>
                        void handleUpdateForumMeta(activeThreadRoot.id, {
                          archived: !activeThreadRoot.forumMeta?.archived,
                        })
                      }
                      className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadRoot(null);
                    setRightPanel("members");
                  }}
                  className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-main)]/60 p-3.5 text-xs text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                {usersMap.get(activeThreadRoot.authorId)?.displayName || "Member"}
              </p>
              <p className="mt-0.5 line-clamp-3">{activeThreadRoot.content}</p>
              {activeThreadRoot.forumMeta?.tags && activeThreadRoot.forumMeta.tags.length > 0 && (
                <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                  {activeThreadRoot.forumMeta.tags.join(" · ")}
                </p>
              )}
            </div>
            <MessageList
              channelName="thread"
              channelTopic=""
              isDm={false}
              compact
              messages={threadMessages}
              threadCounts={{}}
              usersMap={usersMap}
              onlineSet={onlineSet}
              meId={me.id}
              server={activeServer}
              emojis={emojis}
              highlightedId={null}
              bookmarkedIds={bookmarkedIds}
              blockedIds={blockedIds}
              blurMedia={me.settings?.privacy?.blurMedia ?? false}
              canDeleteAny={canManageMessages}
              onReply={() => {}}
              onOpenThread={() => {}}
              onReact={(id, em, isSuper) => void handleReact(id, em, isSuper)}
              onPin={(id) => void handlePin(id)}
              onBookmark={(id) => void handleToggleBookmark(id)}
              onVotePoll={(msgId, optId) => void handleVotePoll(msgId, optId)}
              onEdit={handleEdit}
              onDelete={(id) => void handleDelete(id)}
              onCopyMessage={handleCopyMessage}
              onReportMessage={(msg) =>
                setReportTarget({
                  targetType: "message",
                  targetId: msg.id,
                  targetUserId: msg.authorId,
                  channelId: msg.channelId,
                  targetLabel: msg.content.slice(0, 80) || "Thread reply",
                })
              }
              onOpenProfile={(u) => setProfileTarget(u)}
              onAddCustomEmoji={handleAddCustomEmoji}
            />
            <form
              onSubmit={(e) => void handleSendThreadMessage(e)}
              className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-3"
            >
              <input
                value={threadDraft}
                onChange={(e) => setThreadDraft(e.target.value)}
                disabled={isLockedForMe}
                maxLength={4000}
                placeholder={isLockedForMe ? "This thread is locked" : "Reply in thread..."}
                className="flex-1 rounded-lg bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isLockedForMe}
                className="rounded-lg bg-[var(--accent)] p-2 text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
              >
                <SendHorizontal className="h-3.5 w-3.5" />
              </button>
            </form>
          </aside>
        );
      })()}

      {rightPanel === "pins" && (
        <aside className="flex h-full w-80 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Pinned Messages</h2>
            <button
              type="button"
              onClick={() => setRightPanel("members")}
              className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {pinnedMessages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3"
              >
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {usersMap.get(msg.authorId)?.displayName || "Member"}
                  </span>
                  <span className="text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {formatTimestamp(msg.createdAt)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {msg.content || `${msg.attachments.length} attachment(s)`}
                </p>
              </div>
            ))}
            {pinnedMessages.length === 0 && (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                No pinned messages in this channel yet.
              </p>
            )}
          </div>
        </aside>
      )}

      {rightPanel === "mentions" && (
        <aside className="flex h-full w-80 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Mentions & Replies</h2>
            <button
              type="button"
              onClick={() => setRightPanel("members")}
              className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {mentions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  handleJumpToMessage({ ...item, authorName: usersMap.get(item.authorId)?.displayName || "Member" })
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-left hover:border-[var(--border-strong)]"
              >
                <p className="text-[11px] text-[var(--ink-muted)]">
                  #{item.channelName} · {item.serverName}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--ink-primary)]">
                  {item.content}
                </p>
              </button>
            ))}
            {mentions.length === 0 && (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                You&rsquo;re all caught up.
              </p>
            )}
          </div>
        </aside>
      )}

      {rightPanel === "bookmarks" && (
        <aside className="flex h-full w-80 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Saved Bookmarks</h2>
            <button
              type="button"
              onClick={() => setRightPanel(viewMode === "server" ? "members" : "none")}
              className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {bookmarks.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleJumpToMessage({
                        ...item,
                        authorName: usersMap.get(item.authorId)?.displayName || "Member",
                      })
                    }
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      #{item.channelName} · {item.serverName}
                    </p>
                    <p className="mt-1 line-clamp-3 text-xs text-[var(--ink-primary)]">
                      {item.content || (item.poll ? `Poll: ${item.poll.question}` : `${item.attachments.length} attachment(s)`)}
                    </p>
                  </button>
                  <button
                    type="button"
                    title="Remove bookmark"
                    onClick={() => void handleToggleBookmark(item.id)}
                    className="shrink-0 rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {bookmarks.length === 0 && (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                Bookmark any message to save it here.
              </p>
            )}
          </div>
        </aside>
      )}

      {rightPanel === "scheduled" && (
        <aside className="flex h-full w-80 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Scheduled Messages</h2>
            <button
              type="button"
              onClick={() => setRightPanel(viewMode === "server" ? "members" : "none")}
              className="rounded-lg p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {scheduledMessages.map((item) => {
              const chName = channels.find((c) => c.id === item.channelId)?.name || "DM";
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3"
                >
                  <p className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                    #{chName} · {new Date(item.deliverAt).toLocaleString()}
                  </p>
                  <p className="mt-1 line-clamp-3 text-xs text-[var(--ink-primary)]">
                    {item.content}
                  </p>
                  <div className="mt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSendScheduledNow(item.id)}
                      className="rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                    >
                      Send now
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCancelScheduled(item.id)}
                      className="rounded-md px-2 py-1 text-[11px] text-red-400 hover:bg-red-500/10"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            })}
            {scheduledMessages.length === 0 && (
              <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                No scheduled messages queued.
              </p>
            )}
          </div>
        </aside>
      )}

      {rightPanel === "members" && viewMode === "server" && activeServer && (
        <aside
          className="relative hidden h-full shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 lg:flex"
          style={{ width: `${rightPanelWidth}px` }}
        >
          <div
            onMouseDown={handleStartRightResize}
            title="Drag to resize"
            className="absolute inset-y-0 left-0 w-1 cursor-col-resize hover:bg-[var(--accent)]/60"
          />
          <p className="mb-2 px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
            Online — {activeServerMembers.filter((u) => onlineSet.has(u.id)).length}
          </p>
          <div className="space-y-1 overflow-y-auto">
            {activeServerMembers
              .filter((u) => onlineSet.has(u.id))
              .map((member) => {
                const pres = resolveMemberPresentation(member, activeServer.id);
                const roleColor = activeServer.roles.find((r) =>
                  (activeServer.memberRoles[member.id] || []).includes(r.id),
                )?.color;
                const blocked = blockedIds.has(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setProfileTarget(member)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-hover)] ${
                      blocked ? "opacity-45" : ""
                    }`}
                  >
                    <Avatar
                      src={pres.avatar}
                      name={pres.displayName}
                      size="sm"
                      frame={pres.avatarFrame}
                      status={member.status}
                      showStatus
                    />
                    <div className="min-w-0">
                      <p
                        style={getNameGradientStyle(member, roleColor)}
                        className={`truncate text-xs font-medium ${getNameFontClass(member.nameFont)}`}
                      >
                        {pres.displayName}
                      </p>
                      {member.statusText && (
                        <p className="truncate text-[10px] text-[var(--ink-muted)]">
                          {member.statusEmoji} {member.statusText}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>

          {activeServerMembers.some((u) => !onlineSet.has(u.id)) && (
            <>
              <p className="mb-2 mt-5 px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                Offline — {activeServerMembers.filter((u) => !onlineSet.has(u.id)).length}
              </p>
              <div className="space-y-1 overflow-y-auto opacity-65">
                {activeServerMembers
                  .filter((u) => !onlineSet.has(u.id))
                  .map((member) => {
                    const pres = resolveMemberPresentation(member, activeServer.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setProfileTarget(member)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-hover)]"
                      >
                        <Avatar
                          src={pres.avatar}
                          name={pres.displayName}
                          size="sm"
                          status="offline"
                          showStatus
                        />
                        <span className={`truncate text-xs text-[var(--ink-secondary)] ${getNameFontClass(member.nameFont)}`}>
                          {pres.displayName}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </>
          )}
        </aside>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] px-4 py-2.5 text-xs font-medium text-[var(--ink-primary)] shadow-xl">
          {toast}
        </div>
      )}

      {/* Modals */}
      {showServerCreate && (
        <ServerCreateJoinModal
          discoveryCategories={discoveryCategories}
          onClose={() => setShowServerCreate(false)}
          onCreate={async (input) => {
            const resp = await fetch("/api/servers", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(input),
            });
            if (!resp.ok) throw new Error("Could not create server.");
            const data = (await resp.json()) as { server: Server; channels: Channel[] };
            setServers((prev) => (prev.some((s) => s.id === data.server.id) ? prev : [...prev, data.server]));
            setChannels((prev) => {
              const ids = new Set(prev.map((c) => c.id));
              return [...prev, ...data.channels.filter((c) => !ids.has(c.id))];
            });
            setViewMode("server");
            setActiveServerId(data.server.id);
            setActiveChannelId(data.channels[0]?.id || null);
          }}
          onJoin={async (inviteCode) => {
            const resp = await fetch("/api/servers/join", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ inviteCode }),
            });
            if (!resp.ok) throw new Error("Invite code not found.");
            const data = (await resp.json()) as { server: Server; channels: Channel[] };
            setServers((prev) => (prev.some((s) => s.id === data.server.id) ? prev : [...prev, data.server]));
            setChannels((prev) => {
              const ids = new Set(prev.map((c) => c.id));
              return [...prev, ...data.channels.filter((c) => !ids.has(c.id))];
            });
            setViewMode("server");
            setActiveServerId(data.server.id);
            setActiveChannelId(data.channels.find((c) => c.type === "text")?.id || data.channels[0]?.id || null);
          }}
        />
      )}

      {showDiscovery && (
        <DiscoveryModal
          joinedServerIds={new Set(servers.map((s) => s.id))}
          categories={discoveryCategories}
          onClose={() => setShowDiscovery(false)}
          onJoinPublic={handleJoinPublicServer}
          onOpenJoined={(serverId) => handleSelectServer(serverId)}
        />
      )}

      {showChannelCreate && activeServer && (
        <CreateChannelModal
          serverName={activeServer.name}
          initialType={showChannelCreate}
          defaultForumTags={defaultForumTags}
          onClose={() => setShowChannelCreate(null)}
          onCreate={async (input) => {
            const resp = await fetch(`/api/servers/${encodeURIComponent(activeServer.id)}/channels`, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(input),
            });
            if (resp.ok) {
              const { channel } = (await resp.json()) as { channel: Channel };
              setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]));
              setActiveChannelId(channel.id);
            } else {
              const err = (await resp.json().catch(() => ({}))) as { error?: string };
              showToast(err.error || "Could not create channel.");
            }
          }}
        />
      )}

      {showServerSettings && activeServer && (
        <ServerSettingsModal
          server={activeServer}
          channels={channels.filter((c) => c.serverId === activeServer.id)}
          users={users}
          meId={me.id}
          freeBanners={freeBanners}
          discoveryCategories={discoveryCategories}
          onClose={() => setShowServerSettings(false)}
          onSave={async (patch) => {
            const resp = await fetch(`/api/servers/${encodeURIComponent(activeServer.id)}`, {
              method: "PATCH",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (resp.ok) {
              const data = (await resp.json()) as { server?: Server };
              if (data.server) {
                setServers((prev) => prev.map((s) => (s.id === data.server!.id ? data.server! : s)));
              }
            }
          }}
          onServerUpdated={(srv) => {
            setServers((prev) => prev.map((s) => (s.id === srv.id ? srv : s)));
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          me={me}
          authSource={authSource}
          usersMap={usersMap}
          servers={servers}
          currentServer={activeServer}
          freeBanners={freeBanners}
          identities={identities}
          devices={devices}
          passkeys={passkeys}
          onClose={() => setShowSettings(false)}
          onSaveProfile={handleSaveProfile}
          onUploadImage={async (file) => {
            const att = await uploadFile(file);
            return att ? att.url : null;
          }}
          onToggleBlock={handleToggleBlock}
          onPasskeysChange={setPasskeys}
          onLogout={onLogout}
          onRevokeDevice={onRevokeDevice}
          userExtras={userExtras}
          onExtrasUpdated={setUserExtras}
          onPreviewRingtone={(id, vol) => playRingtone(id, vol)}
        />
      )}

      {showQuickSwitcher && (
        <CommandPalette
          servers={servers}
          channels={channels}
          dms={dms}
          users={users}
          meId={me.id}
          isStaff={me.platformRole !== "member"}
          onClose={() => setShowQuickSwitcher(false)}
          onNavigateView={(v) => {
            if (
              v === "home" ||
              v === "server" ||
              v === "dm" ||
              v === "social" ||
              v === "gaming" ||
              v === "labs" ||
              v === "creator"
            ) {
              setViewMode(v);
            }
          }}
          onSelectChannel={(srvId, chId) => {
            setViewMode("server");
            setActiveServerId(srvId);
            setActiveChannelId(chId);
          }}
          onSelectDm={(dmId) => {
            setViewMode("dm");
            setActiveDmId(dmId);
          }}
          onOpenDmWith={(uid) => void handleOpenDm(uid)}
          onApplyTheme={(t: AppTheme) => void handleSaveProfile({ appTheme: t })}
          onOpenModal={(m) => {
            if (m === "settings") setShowSettings(true);
            else if (m === "friends") {
              void refreshFriends();
              setShowFriends(true);
            } else if (m === "shop") setShowShop(true);
            else if (m === "quests") setShowQuests(true);
            else if (m === "discovery") setShowDiscovery(true);
            else if (m === "staff") setShowStaffDashboard(true);
            else if (m === "support") setShowSupport(true);
            else if (m === "info") setShowInfo(true);
          }}
        />
      )}

      {showPollBuilder && (
        <PollBuilderModal
          onClose={() => setShowPollBuilder(false)}
          onSubmit={handleCreatePoll}
        />
      )}

      {showScheduleModal && (
        <ScheduleMessageModal
          initialContent={draft}
          channelLabel={viewMode === "dm" ? channelDisplayName : `#${channelDisplayName}`}
          onClose={() => setShowScheduleModal(false)}
          onSchedule={handleScheduleMessage}
        />
      )}

      {profileTarget && (
        <ProfilePopout
          user={profileTarget}
          isOnline={onlineSet.has(profileTarget.id)}
          isSelf={profileTarget.id === me.id}
          isBlocked={blockedIds.has(profileTarget.id)}
          isFriend={acceptedFriendIds.has(profileTarget.id)}
          server={activeServer}
          onClose={() => setProfileTarget(null)}
          onStartDm={(uid) => void handleOpenDm(uid)}
          onToggleBlock={(uid) => void handleToggleBlock(uid)}
          onAddFriend={(uid) => void handleSendFriendRequest(uid)}
          onReportUser={(u) =>
            setReportTarget({
              targetType: "user",
              targetId: u.id,
              targetUserId: u.id,
              targetLabel: `${u.displayName} (@${u.username})`,
            })
          }
          onEditProfile={() => setShowSettings(true)}
        />
      )}

      {showFriends && (
        <FriendsModal
          me={me}
          users={users}
          onlineUserIds={onlineSet}
          friends={friends}
          onClose={() => setShowFriends(false)}
          onFriendsChanged={() => void refreshFriends()}
          onOpenDm={(uid) => {
            setShowFriends(false);
            void handleOpenDm(uid);
          }}
          onGroupCreated={(dm) => {
            setDms((prev) => (prev.some((d) => d.id === dm.id) ? prev : [dm, ...prev]));
            setViewMode("dm");
            setActiveDmId(dm.id);
            setShowFriends(false);
          }}
          onSelectProfile={(uid) => {
            const target = usersMap.get(uid);
            if (target) {
              setShowFriends(false);
              setProfileTarget(target);
            }
          }}
        />
      )}

      {showShop && (
        <ShopModal
          me={me}
          items={shopItems}
          users={users}
          dailyClaim={dailyClaim}
          onDailyClaimed={setDailyClaim}
          onClose={() => setShowShop(false)}
          onUserUpdated={(updated) => {
            setMe(updated);
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
          }}
        />
      )}

      {showQuests && (
        <QuestsModal
          me={me}
          quests={quests}
          dailyClaim={dailyClaim}
          onClose={() => setShowQuests(false)}
          onUserUpdated={(updated) => {
            setMe(updated);
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
          }}
        />
      )}

      {showNotifications && (
        <NotificationsModal
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
          onUpdated={() => void refreshNotifications()}
          onJumpChannel={(srvId, chId) => {
            if (srvId && chId) {
              setViewMode("server");
              setActiveServerId(srvId);
              setActiveChannelId(chId);
            } else if (chId) {
              setViewMode("dm");
              setActiveDmId(chId);
            }
            setShowNotifications(false);
          }}
        />
      )}

      {showStaffDashboard && (
        <StaffDashboardModal
          me={me}
          backendStatus={backendStatus}
          onClose={() => setShowStaffDashboard(false)}
          onUserUpdated={(updated) => {
            setMe(updated);
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
          }}
        />
      )}

      {showModApp && (
        <ModApplicationModal
          existing={myApplications}
          onClose={() => setShowModApp(false)}
          onSubmitted={(app) => {
            setMyApplications((prev) => [app, ...prev]);
            showToast("Moderator application submitted.");
          }}
        />
      )}

      {showSupport && <SupportTicketsModal me={me} onClose={() => setShowSupport(false)} />}

      {showInfo && (
        <InfoPagesModal
          backendStatus={backendStatus}
          platformConfig={platformConfig}
          onClose={() => setShowInfo(false)}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetUserId={reportTarget.targetUserId}
          channelId={reportTarget.channelId}
          targetLabel={reportTarget.targetLabel}
          onClose={() => setReportTarget(null)}
        />
      )}

      {showStartupSplash && (
        <StartupSplash
          playSound={me.settings?.startup?.playSound ?? true}
          volume={me.settings?.startup?.ringtoneVolume ?? 0.35}
          onFinish={() => setShowStartupSplash(false)}
        />
      )}
    </div>
  );
}
