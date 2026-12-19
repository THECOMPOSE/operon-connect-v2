import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Copy,
  Hash,
  Headphones,
  HeadphoneOff,
  Loader2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Pin,
  Plus,
  Search,
  SendHorizontal,
  Settings,
  Smile,
  Trash2,
  Users,
  Volume2,
  X,
} from "lucide-react";
import operonIcon from "../assets/images/server_operon_icon_1797713048720.jpg";
import { Avatar } from "./Avatar.tsx";
import { EmojiPicker } from "./EmojiPicker.tsx";
import { MessageList } from "./MessageList.tsx";
import { ProfilePopout } from "./ProfilePopout.tsx";
import { SearchPanel } from "./SearchPanel.tsx";
import { SettingsModal } from "./SettingsModal.tsx";
import { VoiceRoom } from "./VoiceRoom.tsx";
import {
  CreateChannelModal,
  QuickSwitcherModal,
  ServerCreateJoinModal,
  ServerSettingsModal,
} from "./Modals.tsx";
import { formatBytes, formatTimestamp } from "../lib/format.tsx";
import { playSoundboardEffect } from "../lib/sounds.ts";
import type {
  Attachment,
  BootstrapResponse,
  Channel,
  CompiwerDevice,
  CompiwerIdentity,
  CustomEmoji,
  DirectMessageChannel,
  FreeBanner,
  MentionItem,
  Message,
  SearchResult,
  Server,
  UserProfile,
  VoiceParticipant,
} from "../types.ts";

interface WorkspaceProps {
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  onLogout: () => void;
  onRevokeDevice: (deviceId: string) => Promise<void>;
}

type RightPanel = "none" | "members" | "search" | "pins" | "mentions" | "thread";

export function Workspace({
  identities,
  devices,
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
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [voiceParticipants, setVoiceParticipants] = useState<VoiceParticipant[]>([]);

  // Active navigation
  const [viewMode, setViewMode] = useState<"server" | "dm">("server");
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [activeDmId, setActiveDmId] = useState<string | null>(null);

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
  const [typingByChannel, setTypingByChannel] = useState<Record<string, Record<string, number>>>({});
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // Panels & modals
  const [rightPanel, setRightPanel] = useState<RightPanel>("members");
  const [searchSeed, setSearchSeed] = useState("");
  const [mentions, setMentions] = useState<MentionItem[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showServerCreate, setShowServerCreate] = useState(false);
  const [showChannelCreate, setShowChannelCreate] = useState<"text" | "voice" | null>(null);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuickSwitcher, setShowQuickSwitcher] = useState(false);
  const [profileTarget, setProfileTarget] = useState<UserProfile | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const currentTargetChannelId = viewMode === "dm" ? activeDmId : activeChannelId;
  const activeChannelIdRef = useRef<string | null>(null);
  const activeThreadRootRef = useRef<string | null>(null);

  activeChannelIdRef.current = currentTargetChannelId;
  activeThreadRootRef.current = activeThreadRoot?.id || null;

  const usersMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);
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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Apply chosen theme to <html>
  useEffect(() => {
    const theme = me?.appTheme || "obsidian";
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "daylight") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, [me?.appTheme]);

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
    setOnlineUserIds(data.onlineUserIds);
    setVoiceParticipants(data.voiceParticipants);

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
        } else if (event === "message:updated") {
          const msg = payload["message"] as Message | undefined;
          if (!msg) return;
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          setThreadMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
        } else if (event === "message:deleted") {
          const messageId = payload["messageId"] as string;
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          setThreadMessages((prev) => prev.filter((m) => m.id !== messageId));
          if (activeThreadRootRef.current === messageId) {
            setActiveThreadRoot(null);
            setRightPanel("members");
          }
        } else if (event === "member:updated") {
          const u = payload as unknown as UserProfile;
          if (!u?.id) return;
          setUsers((prev) => (prev.some((x) => x.id === u.id) ? prev.map((x) => (x.id === u.id ? u : x)) : [...prev, u]));
          if (u.id === me.id) setMe(u);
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
  }, [me?.id]);

  // Global Ctrl+K / Cmd+K Quick Switcher
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowQuickSwitcher((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
    if (!currentTargetChannelId) return;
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
    if (!draft.trim() && pendingAttachments.length === 0) return;

    const payload = {
      channelId: currentTargetChannelId,
      content: draft.trim(),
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
    }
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
    await fetch(`/api/messages/${encodeURIComponent(messageId)}/pin`, {
      method: "POST",
      credentials: "include",
    });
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
    if (!activeDm || !me) return null;
    const otherId = activeDm.participantIds.find((id) => id !== me.id) || me.id;
    return usersMap.get(otherId) || null;
  }, [activeDm, me, usersMap]);

  const channelDisplayName =
    viewMode === "dm"
      ? activeDmPeer?.displayName || "Direct Message"
      : activeChannel?.name || "general";
  const channelDisplayTopic =
    viewMode === "dm"
      ? activeDmPeer?.statusText || "Direct conversation"
      : activeChannel?.topic || "";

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

      {/* Left Server Rail + Channel Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-40 flex transition-transform duration-200 md:static md:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Server Rail */}
        <aside className="flex w-[70px] shrink-0 flex-col items-center gap-2.5 overflow-y-auto bg-[var(--bg-rail)] py-3">
          <button
            type="button"
            onClick={() => {
              setViewMode("dm");
              setActiveThreadRoot(null);
              if (!activeDmId && dms[0]) setActiveDmId(dms[0].id);
            }}
            title="Direct Messages"
            className={`group relative flex h-12 w-12 items-center justify-center overflow-hidden transition-all ${
              viewMode === "dm"
                ? "rounded-2xl ring-2 ring-[var(--accent)]"
                : "rounded-full hover:rounded-2xl"
            }`}
          >
            <img src={operonIcon} alt="Direct Messages" className="h-full w-full object-cover" />
          </button>

          <div className="h-px w-8 bg-[var(--border-subtle)]" />

          {servers.map((srv) => {
            const selected = viewMode === "server" && activeServerId === srv.id;
            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => handleSelectServer(srv.id)}
                title={`${srv.name} (Boost Level ${srv.boostLevel})`}
                className={`relative flex h-12 w-12 items-center justify-center overflow-hidden text-sm font-semibold transition-all ${
                  selected
                    ? "rounded-2xl bg-[var(--accent)] text-white ring-2 ring-[var(--accent)]"
                    : "rounded-full bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:rounded-2xl hover:bg-[var(--accent)] hover:text-white"
                }`}
              >
                {srv.icon ? (
                  <img src={srv.icon} alt={srv.name} className="h-full w-full object-cover" />
                ) : (
                  srv.name.slice(0, 2).toUpperCase()
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowServerCreate(true)}
            title="Create or join a server"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[#2eb872] transition-all hover:rounded-2xl hover:bg-[#2eb872] hover:text-white"
          >
            <Plus className="h-5 w-5" />
          </button>
        </aside>

        {/* Channel / DM Sidebar */}
        <aside className="flex w-60 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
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
                  return (
                    <div key={cat} className="mb-4">
                      <div className="mb-1 flex items-center justify-between px-2">
                        <span className="text-[11px] font-semibold tracking-wide text-[var(--ink-muted)]">
                          {cat}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowChannelCreate(firstType)}
                          title={`Add channel to ${cat}`}
                          className="rounded p-0.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
                                  ) : (
                                    <Hash className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                                  )}
                                  <span className="truncate">{ch.name}</span>
                                </button>
                                {(activeServer.ownerId === me.id || activeServer.ownerId === "system") && (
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
                    const peer = usersMap.get(otherId);
                    const selected = activeDmId === dm.id;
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
                        <Avatar
                          src={peer?.avatar}
                          name={peer?.displayName || "Member"}
                          size="sm"
                          status={onlineSet.has(otherId) ? peer?.status || "online" : "offline"}
                          showStatus
                        />
                        <span className="truncate">{peer?.displayName || "Member"}</span>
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
            {viewMode === "server" && activeChannel?.type === "voice" ? (
              <Volume2 className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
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
            <button
              type="button"
              onClick={() => {
                setSearchSeed("");
                setRightPanel((p) => (p === "search" ? "members" : "search"));
              }}
              className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1 text-xs text-[var(--ink-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>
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
              onClick={() => void handleOpenMentions()}
              title="Mentions & replies"
              className={`rounded-lg p-1.5 transition ${
                rightPanel === "mentions"
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Bell className="h-4 w-4" />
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

        {/* Main Workspace Body */}
        {viewMode === "server" && activeChannel?.type === "voice" ? (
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
              onReply={(msg) => setReplyTo(msg)}
              onOpenThread={(msg) => {
                setActiveThreadRoot(msg);
                setRightPanel("thread");
              }}
              onReact={(id, em, isSuper) => void handleReact(id, em, isSuper)}
              onPin={(id) => void handlePin(id)}
              onEdit={handleEdit}
              onDelete={(id) => void handleDelete(id)}
              onOpenProfile={(u) => setProfileTarget(u)}
              onAddCustomEmoji={handleAddCustomEmoji}
            />

            {/* Composer */}
            <div className="shrink-0 px-4 pb-4 pt-1 sm:px-6">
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
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  maxLength={4000}
                  rows={1}
                  placeholder={`Message ${viewMode === "dm" ? channelDisplayName : `#${channelDisplayName}`}`}
                  className="max-h-40 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                />

                <div className="relative flex items-center gap-1">
                  {draft.length > 3200 && (
                    <span className="px-1 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {draft.length}/4000
                    </span>
                  )}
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
                    className="rounded-lg bg-[var(--accent)] p-1.5 text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-40"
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
                  {draft.length > 0 ? `${draft.length} / 4,000` : "Markdown, spoilers ||text||, and Ctrl+K search"}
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

      {rightPanel === "thread" && activeThreadRoot && (
        <aside className="flex h-full w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] sm:w-88 lg:w-96">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Thread</h2>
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
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-main)]/60 p-3.5 text-xs text-[var(--ink-secondary)]">
            <p className="font-semibold text-[var(--ink-primary)]">
              {usersMap.get(activeThreadRoot.authorId)?.displayName || "Member"}
            </p>
            <p className="mt-0.5 line-clamp-3">{activeThreadRoot.content}</p>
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
            onReply={() => {}}
            onOpenThread={() => {}}
            onReact={(id, em, isSuper) => void handleReact(id, em, isSuper)}
            onPin={(id) => void handlePin(id)}
            onEdit={handleEdit}
            onDelete={(id) => void handleDelete(id)}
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
              maxLength={4000}
              placeholder="Reply in thread..."
              className="flex-1 rounded-lg bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] p-2 text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              <SendHorizontal className="h-3.5 w-3.5" />
            </button>
          </form>
        </aside>
      )}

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

      {rightPanel === "members" && viewMode === "server" && activeServer && (
        <aside className="hidden h-full w-56 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 lg:flex">
          <p className="mb-2 px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
            Online — {activeServerMembers.filter((u) => onlineSet.has(u.id)).length}
          </p>
          <div className="space-y-1 overflow-y-auto">
            {activeServerMembers
              .filter((u) => onlineSet.has(u.id))
              .map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setProfileTarget(member)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <Avatar
                    src={member.avatar}
                    name={member.displayName}
                    size="sm"
                    frame={member.avatarFrame}
                    status={member.status}
                    showStatus
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--ink-primary)]">
                      {member.nicknames[activeServer.id] || member.displayName}
                    </p>
                    {member.statusText && (
                      <p className="truncate text-[10px] text-[var(--ink-muted)]">
                        {member.statusEmoji} {member.statusText}
                      </p>
                    )}
                  </div>
                </button>
              ))}
          </div>

          {activeServerMembers.some((u) => !onlineSet.has(u.id)) && (
            <>
              <p className="mb-2 mt-5 px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                Offline — {activeServerMembers.filter((u) => !onlineSet.has(u.id)).length}
              </p>
              <div className="space-y-1 overflow-y-auto opacity-65">
                {activeServerMembers
                  .filter((u) => !onlineSet.has(u.id))
                  .map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setProfileTarget(member)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-hover)]"
                    >
                      <Avatar
                        src={member.avatar}
                        name={member.displayName}
                        size="sm"
                        status="offline"
                        showStatus
                      />
                      <span className="truncate text-xs text-[var(--ink-secondary)]">
                        {member.nicknames[activeServer.id] || member.displayName}
                      </span>
                    </button>
                  ))}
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
          onClose={() => setShowServerCreate(false)}
          onCreate={async (name, description) => {
            const resp = await fetch("/api/servers", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, description }),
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

      {showChannelCreate && activeServer && (
        <CreateChannelModal
          serverName={activeServer.name}
          initialType={showChannelCreate}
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
            }
          }}
        />
      )}

      {showServerSettings && activeServer && (
        <ServerSettingsModal
          server={activeServer}
          freeBanners={freeBanners}
          onClose={() => setShowServerSettings(false)}
          onSave={async (patch) => {
            await fetch(`/api/servers/${encodeURIComponent(activeServer.id)}`, {
              method: "PATCH",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          me={me}
          currentServer={activeServer}
          freeBanners={freeBanners}
          identities={identities}
          devices={devices}
          onClose={() => setShowSettings(false)}
          onSaveProfile={handleSaveProfile}
          onUploadImage={async (file) => {
            const att = await uploadFile(file);
            return att ? att.url : null;
          }}
          onLogout={onLogout}
          onRevokeDevice={onRevokeDevice}
        />
      )}

      {showQuickSwitcher && (
        <QuickSwitcherModal
          servers={servers}
          channels={channels}
          dms={dms}
          users={users}
          meId={me.id}
          onClose={() => setShowQuickSwitcher(false)}
          onSelectChannel={(srvId, chId) => {
            setViewMode("server");
            setActiveServerId(srvId);
            setActiveChannelId(chId);
          }}
          onOpenDmWith={(uid) => void handleOpenDm(uid)}
          onOpenSearch={(q) => {
            setSearchSeed(q);
            setRightPanel("search");
          }}
        />
      )}

      {profileTarget && (
        <ProfilePopout
          user={profileTarget}
          isOnline={onlineSet.has(profileTarget.id)}
          isSelf={profileTarget.id === me.id}
          server={activeServer}
          onClose={() => setProfileTarget(null)}
          onStartDm={(uid) => void handleOpenDm(uid)}
          onEditProfile={() => setShowSettings(true)}
        />
      )}
    </div>
  );
}
