import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Attachment,
  AvatarFrame,
  AppTheme,
  Channel,
  DirectMessageChannel,
  Message,
  PersistedState,
  PresenceStatus,
  Server,
  UserProfile,
} from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const MAX_MESSAGE_LENGTH = 4000;
const HQ_ICON = "/src/assets/images/server_hq_emblem_1797713585211.jpg";
const LAB_ICON = "/src/assets/images/server_lab_emblem_1797713584283.jpg";
const BANNER_SLATE = "/src/assets/images/banner_midnight_slate_1797713585433.jpg";
const BANNER_PINE = "/src/assets/images/banner_northern_pine_1797713586284.jpg";

export const FREE_BANNERS = [
  { id: "midnight-slate", name: "Midnight Slate", url: BANNER_SLATE },
  { id: "northern-pine", name: "Northern Pine", url: BANNER_PINE },
  { id: "copper-dusk", name: "Copper Dusk", url: "/src/assets/images/banner_copper_dusk_1797713583806.jpg" },
];

export const DEFAULT_EMOJIS = [
  { id: "em-wave", name: "wave", symbol: "👋", serverId: null },
  { id: "em-fire", name: "fire", symbol: "🔥", serverId: null },
  { id: "em-heart", name: "heart", symbol: "❤️", serverId: null },
  { id: "em-rocket", name: "rocket", symbol: "🚀", serverId: null },
  { id: "em-eyes", name: "eyes", symbol: "👀", serverId: null },
  { id: "em-check", name: "check", symbol: "✅", serverId: null },
  { id: "em-tada", name: "tada", symbol: "🎉", serverId: null },
  { id: "em-laugh", name: "laugh", symbol: "😂", serverId: null },
  { id: "em-think", name: "think", symbol: "🤔", serverId: null },
  { id: "em-plus1", name: "thumbsup", symbol: "👍", serverId: null },
  { id: "em-minus1", name: "thumbsdown", symbol: "👎", serverId: null },
  { id: "em-100", name: "hundred", symbol: "💯", serverId: null },
  { id: "em-zap", name: "zap", symbol: "⚡", serverId: null },
  { id: "em-star", name: "star", symbol: "⭐", serverId: null },
  { id: "em-clap", name: "clap", symbol: "👏", serverId: null },
  { id: "em-music", name: "music", symbol: "🎵", serverId: null },
  { id: "em-cpu", name: "cpu", symbol: "💻", serverId: null },
  { id: "em-coffee", name: "coffee", symbol: "☕", serverId: null },
  { id: "em-bulb", name: "idea", symbol: "💡", serverId: null },
  { id: "em-pin", name: "pin", symbol: "📌", serverId: null },
  { id: "em-lock", name: "lock", symbol: "🔒", serverId: null },
  { id: "em-gem", name: "gem", symbol: "💎", serverId: null },
  { id: "em-crown", name: "crown", symbol: "👑", serverId: null },
  { id: "em-moon", name: "moon", symbol: "🌙", serverId: null },
];

function createInitialState(): PersistedState {
  const now = Date.now();
  const hqId = "srv-operon-hq";
  const labId = "srv-design-craft";

  const servers: Record<string, Server> = {
    [hqId]: {
      id: hqId,
      name: "Operon HQ",
      description: "Main community hub. All Boost Level 3 features, HD voice, 4K screen share, and full search are free for everyone.",
      icon: HQ_ICON,
      banner: BANNER_SLATE,
      ownerId: "system",
      inviteCode: "operon-hq",
      boostLevel: 3,
      boostCount: 14,
      roles: [
        { id: "role-founder", name: "Admin", color: "#8ba0ff", position: 3 },
        { id: "role-mod", name: "Moderator", color: "#58b594", position: 2 },
        { id: "role-member", name: "Member", color: "#b6bfd1", position: 1 },
      ],
      memberIds: [],
      memberRoles: {},
      createdAt: now,
    },
    [labId]: {
      id: labId,
      name: "Design & Craft",
      description: "Share builds, UI critiques, snippets, and live screen shares in full quality.",
      icon: LAB_ICON,
      banner: BANNER_PINE,
      ownerId: "system",
      inviteCode: "design-craft",
      boostLevel: 3,
      boostCount: 14,
      roles: [
        { id: "role-lab-admin", name: "Maintainer", color: "#79c2a6", position: 2 },
        { id: "role-lab-member", name: "Builder", color: "#b6bfd1", position: 1 },
      ],
      memberIds: [],
      memberRoles: {},
      createdAt: now,
    },
  };

  const channels: Record<string, Channel> = {
    "ch-hq-general": {
      id: "ch-hq-general",
      serverId: hqId,
      name: "general",
      topic: "Open chat for everyone. Up to 4,000 characters, threads, reactions, and full search included free.",
      type: "text",
      category: "Text Channels",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
    "ch-hq-announcements": {
      id: "ch-hq-announcements",
      serverId: hqId,
      name: "announcements",
      topic: "Workspace updates and pinned notes.",
      type: "text",
      category: "Text Channels",
      bitrateKbps: 384,
      position: 1,
      createdAt: now,
    },
    "ch-hq-media": {
      id: "ch-hq-media",
      serverId: hqId,
      name: "media-share",
      topic: "Share images, videos, audio clips, and files with zero paywalls.",
      type: "text",
      category: "Text Channels",
      bitrateKbps: 384,
      position: 2,
      createdAt: now,
    },
    "ch-hq-dev": {
      id: "ch-hq-dev",
      serverId: hqId,
      name: "dev-log",
      topic: "Code blocks, architecture threads, and shipped updates.",
      type: "text",
      category: "Text Channels",
      bitrateKbps: 384,
      position: 3,
      createdAt: now,
    },
    "ch-hq-lounge": {
      id: "ch-hq-lounge",
      serverId: hqId,
      name: "Lounge",
      topic: "HD voice, soundboard, and 4K 60fps screen share.",
      type: "voice",
      category: "Voice Channels",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
    "ch-hq-studio": {
      id: "ch-hq-studio",
      serverId: hqId,
      name: "Studio",
      topic: "Focused co-working and live walkthroughs.",
      type: "voice",
      category: "Voice Channels",
      bitrateKbps: 384,
      position: 1,
      createdAt: now,
    },
    "ch-lab-showcase": {
      id: "ch-lab-showcase",
      serverId: labId,
      name: "showcase",
      topic: "Post what you are building and drop screenshots or recordings.",
      type: "text",
      category: "Spaces",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
    "ch-lab-critique": {
      id: "ch-lab-critique",
      serverId: labId,
      name: "critique",
      topic: "Threads keep feedback organized.",
      type: "text",
      category: "Spaces",
      bitrateKbps: 384,
      position: 1,
      createdAt: now,
    },
    "ch-lab-resources": {
      id: "ch-lab-resources",
      serverId: labId,
      name: "resources",
      topic: "Helpful references, tools, and shared files.",
      type: "text",
      category: "Spaces",
      bitrateKbps: 384,
      position: 2,
      createdAt: now,
    },
    "ch-lab-room": {
      id: "ch-lab-room",
      serverId: labId,
      name: "Critique Room",
      topic: "Screen share at up to 4K 60fps.",
      type: "voice",
      category: "Voice Rooms",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
  };

  return {
    users: {},
    servers,
    channels,
    dms: {},
    messages: {},
    emojis: [...DEFAULT_EMOJIS],
    uploads: {},
  };
}

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function loadState(): PersistedState {
  ensureDirs();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialState();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const initial = createInitialState();
    return {
      users: parsed.users ?? initial.users,
      servers: parsed.servers && Object.keys(parsed.servers).length > 0 ? parsed.servers : initial.servers,
      channels: parsed.channels && Object.keys(parsed.channels).length > 0 ? parsed.channels : initial.channels,
      dms: parsed.dms ?? {},
      messages: parsed.messages ?? {},
      emojis: Array.isArray(parsed.emojis) && parsed.emojis.length > 0 ? parsed.emojis : initial.emojis,
      uploads: parsed.uploads ?? {},
    };
  } catch {
    return createInitialState();
  }
}

const globalStore = globalThis as typeof globalThis & {
  __operonState?: PersistedState;
  __operonSaveTimer?: ReturnType<typeof setTimeout> | null;
};

const state: PersistedState = (globalStore.__operonState ??= loadState());

function scheduleSave(): void {
  if (globalStore.__operonSaveTimer) return;
  globalStore.__operonSaveTimer = setTimeout(() => {
    globalStore.__operonSaveTimer = null;
    try {
      ensureDirs();
      const tmpPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state), "utf8");
      fs.renameSync(tmpPath, STORE_PATH);
    } catch (err) {
      console.error("Failed to persist store:", err);
    }
  }, 150);
}

export function getState(): PersistedState {
  return state;
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(8).toString("hex")}`;
}

export function sanitizeSlug(input: string, fallback = "channel"): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return cleaned || fallback;
}

function safeHttpsOrLocalAsset(url: string | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("/src/assets/images/") || trimmed.startsWith("/api/uploads/")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

export function upsertUserFromCompiwer(profile: {
  id: string;
  name?: string;
  email?: string;
  avatar?: string;
}): UserProfile {
  const existing = state.users[profile.id];
  const baseName = (profile.name || profile.email?.split("@")[0] || "Member").trim().slice(0, 40);
  const rawUsername = (profile.email?.split("@")[0] || baseName)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 28) || `user-${profile.id.slice(0, 6)}`;

  let user: UserProfile;
  if (existing) {
    user = existing;
    if (!user.email && profile.email) user.email = profile.email;
    if (!user.avatar && profile.avatar) user.avatar = safeHttpsOrLocalAsset(profile.avatar);
  } else {
    user = {
      id: profile.id,
      username: rawUsername,
      displayName: baseName,
      email: profile.email || "",
      avatar: safeHttpsOrLocalAsset(profile.avatar),
      banner: BANNER_SLATE,
      bio: "",
      pronouns: "",
      statusText: "",
      statusEmoji: "",
      status: "online",
      themePrimary: "#191e2a",
      themeAccent: "#5b73e8",
      avatarFrame: "cobalt",
      appTheme: "obsidian",
      tag: "PRO",
      nicknames: {},
      createdAt: Date.now(),
    };
    state.users[user.id] = user;
  }

  // Ensure every user is automatically in the default community servers
  for (const srvId of ["srv-operon-hq", "srv-design-craft"]) {
    const srv = state.servers[srvId];
    if (srv && !srv.memberIds.includes(user.id)) {
      srv.memberIds.push(user.id);
      if (srv.ownerId === "system") {
        srv.memberRoles[user.id] = srv.roles[srv.roles.length - 1]
          ? [srv.roles[srv.roles.length - 1].id]
          : [];
      }
    }
  }

  scheduleSave();
  return user;
}

export function getUser(userId: string): UserProfile | null {
  return state.users[userId] ?? null;
}

export function getAllUsers(): UserProfile[] {
  return Object.values(state.users);
}

const VALID_STATUSES = new Set<PresenceStatus>(["online", "idle", "dnd", "offline"]);
const VALID_THEMES = new Set<AppTheme>(["obsidian", "midnight", "forest", "dusk", "daylight"]);
const VALID_FRAMES = new Set<AvatarFrame>(["none", "cobalt", "copper", "forest", "aurora", "monolith"]);

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : fallback;
}

export function updateUserProfile(
  userId: string,
  patch: Record<string, unknown>,
): UserProfile | null {
  const user = state.users[userId];
  if (!user) return null;

  if (typeof patch["displayName"] === "string") {
    const val = patch["displayName"].trim().slice(0, 40);
    if (val) user.displayName = val;
  }
  if (typeof patch["bio"] === "string") {
    user.bio = patch["bio"].slice(0, 400);
  }
  if (typeof patch["pronouns"] === "string") {
    user.pronouns = patch["pronouns"].trim().slice(0, 40);
  }
  if (typeof patch["statusText"] === "string") {
    user.statusText = patch["statusText"].trim().slice(0, 128);
  }
  if (typeof patch["statusEmoji"] === "string") {
    user.statusEmoji = patch["statusEmoji"].trim().slice(0, 8);
  }
  if (typeof patch["tag"] === "string") {
    user.tag = patch["tag"].trim().toUpperCase().slice(0, 6);
  }
  if (typeof patch["status"] === "string" && VALID_STATUSES.has(patch["status"] as PresenceStatus)) {
    user.status = patch["status"] as PresenceStatus;
  }
  if (typeof patch["appTheme"] === "string" && VALID_THEMES.has(patch["appTheme"] as AppTheme)) {
    user.appTheme = patch["appTheme"] as AppTheme;
  }
  if (typeof patch["avatarFrame"] === "string" && VALID_FRAMES.has(patch["avatarFrame"] as AvatarFrame)) {
    user.avatarFrame = patch["avatarFrame"] as AvatarFrame;
  }
  if (typeof patch["banner"] === "string") {
    const safe = safeHttpsOrLocalAsset(patch["banner"]);
    user.banner = patch["banner"] === "" ? "" : safe || user.banner;
  }
  if (typeof patch["avatar"] === "string") {
    const safe = safeHttpsOrLocalAsset(patch["avatar"]);
    if (patch["avatar"] === "" || safe) user.avatar = safe;
  }
  if (patch["themePrimary"] !== undefined) {
    user.themePrimary = sanitizeHexColor(patch["themePrimary"], user.themePrimary);
  }
  if (patch["themeAccent"] !== undefined) {
    user.themeAccent = sanitizeHexColor(patch["themeAccent"], user.themeAccent);
  }
  if (typeof patch["nicknameServerId"] === "string" && typeof patch["nickname"] === "string") {
    const srvId = patch["nicknameServerId"];
    if (state.servers[srvId]) {
      const nick = patch["nickname"].trim().slice(0, 32);
      if (nick) {
        user.nicknames[srvId] = nick;
      } else {
        delete user.nicknames[srvId];
      }
    }
  }

  scheduleSave();
  return user;
}

export function getUserServers(userId: string): Server[] {
  return Object.values(state.servers).filter((srv) => srv.memberIds.includes(userId));
}

export function getServerChannels(serverId: string): Channel[] {
  return Object.values(state.channels)
    .filter((ch) => ch.serverId === serverId)
    .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt);
}

export function getUserDms(userId: string): DirectMessageChannel[] {
  return Object.values(state.dms)
    .filter((dm) => dm.participantIds.includes(userId))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function canAccessChannel(userId: string, channelId: string): boolean {
  const ch = state.channels[channelId];
  if (ch) {
    const srv = state.servers[ch.serverId];
    return Boolean(srv && srv.memberIds.includes(userId));
  }
  const dm = state.dms[channelId];
  if (dm) {
    return dm.participantIds.includes(userId);
  }
  return false;
}

export function createServer(
  ownerId: string,
  name: string,
  description = "",
  icon = "",
): { server: Server; channels: Channel[] } {
  const id = makeId("srv");
  const cleanName = name.trim().slice(0, 60) || "New Server";
  const inviteCode = `${sanitizeSlug(cleanName, "server").slice(0, 20)}-${crypto.randomBytes(2).toString("hex")}`;
  const adminRoleId = makeId("role");
  const memberRoleId = makeId("role");
  const now = Date.now();

  const server: Server = {
    id,
    name: cleanName,
    description: description.trim().slice(0, 240),
    icon: safeHttpsOrLocalAsset(icon),
    banner: BANNER_SLATE,
    ownerId,
    inviteCode,
    boostLevel: 3,
    boostCount: 14,
    roles: [
      { id: adminRoleId, name: "Owner", color: "#8ba0ff", position: 2 },
      { id: memberRoleId, name: "Member", color: "#b6bfd1", position: 1 },
    ],
    memberIds: [ownerId],
    memberRoles: { [ownerId]: [adminRoleId] },
    createdAt: now,
  };
  state.servers[id] = server;

  const general: Channel = {
    id: makeId("ch"),
    serverId: id,
    name: "general",
    topic: `Welcome to ${cleanName}. All premium perks are unlocked for free.`,
    type: "text",
    category: "Text Channels",
    bitrateKbps: 384,
    position: 0,
    createdAt: now,
  };
  const voice: Channel = {
    id: makeId("ch"),
    serverId: id,
    name: "General Voice",
    topic: "HD voice & 4K 60fps screen share.",
    type: "voice",
    category: "Voice Channels",
    bitrateKbps: 384,
    position: 0,
    createdAt: now + 1,
  };
  state.channels[general.id] = general;
  state.channels[voice.id] = voice;

  scheduleSave();
  return { server, channels: [general, voice] };
}

export function updateServer(
  userId: string,
  serverId: string,
  patch: Record<string, unknown>,
): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !srv.memberIds.includes(userId)) return null;
  if (srv.ownerId !== userId && srv.ownerId !== "system") return null;

  if (typeof patch["name"] === "string") {
    const val = patch["name"].trim().slice(0, 60);
    if (val) srv.name = val;
  }
  if (typeof patch["description"] === "string") {
    srv.description = patch["description"].trim().slice(0, 240);
  }
  if (typeof patch["banner"] === "string") {
    const safe = safeHttpsOrLocalAsset(patch["banner"]);
    if (patch["banner"] === "" || safe) srv.banner = safe;
  }
  if (typeof patch["icon"] === "string") {
    const safe = safeHttpsOrLocalAsset(patch["icon"]);
    if (patch["icon"] === "" || safe) srv.icon = safe;
  }
  if (typeof patch["inviteCode"] === "string") {
    const slug = sanitizeSlug(patch["inviteCode"], srv.inviteCode);
    const taken = Object.values(state.servers).some((s) => s.id !== srv.id && s.inviteCode === slug);
    if (!taken) srv.inviteCode = slug;
  }

  scheduleSave();
  return srv;
}

export function joinServerByInvite(userId: string, code: string): Server | null {
  const normalized = code.trim().toLowerCase().replace(/^https?:\/\/[^/]+\/invite\//, "");
  const srv = Object.values(state.servers).find((s) => s.inviteCode.toLowerCase() === normalized);
  if (!srv) return null;
  if (!srv.memberIds.includes(userId)) {
    srv.memberIds.push(userId);
    const defaultRole = srv.roles[srv.roles.length - 1];
    if (defaultRole) srv.memberRoles[userId] = [defaultRole.id];
    scheduleSave();
  }
  return srv;
}

export function createChannel(
  userId: string,
  serverId: string,
  input: { name: string; type?: string; category?: string; topic?: string },
): Channel | null {
  const srv = state.servers[serverId];
  if (!srv || !srv.memberIds.includes(userId)) return null;

  const type = input.type === "voice" ? "voice" : "text";
  const rawName = (input.name || "").trim();
  if (!rawName) return null;

  const name = type === "text" ? sanitizeSlug(rawName, "channel") : rawName.slice(0, 40);
  const category = (input.category || (type === "voice" ? "Voice Channels" : "Text Channels"))
    .trim()
    .slice(0, 32);
  const existingCount = Object.values(state.channels).filter(
    (c) => c.serverId === serverId && c.type === type,
  ).length;

  const channel: Channel = {
    id: makeId("ch"),
    serverId,
    name,
    topic: (input.topic || "").trim().slice(0, 200),
    type,
    category,
    bitrateKbps: 384,
    position: existingCount,
    createdAt: Date.now(),
  };
  state.channels[channel.id] = channel;
  scheduleSave();
  return channel;
}

export function deleteChannel(userId: string, channelId: string): { serverId: string; channelId: string } | null {
  const ch = state.channels[channelId];
  if (!ch) return null;
  const srv = state.servers[ch.serverId];
  if (!srv || !srv.memberIds.includes(userId)) return null;
  if (srv.ownerId !== userId && srv.ownerId !== "system") return null;

  const remaining = Object.values(state.channels).filter(
    (c) => c.serverId === ch.serverId && c.type === ch.type && c.id !== ch.id,
  );
  if (ch.type === "text" && remaining.length === 0) return null;

  delete state.channels[channelId];
  for (const [msgId, msg] of Object.entries(state.messages)) {
    if (msg.channelId === channelId) {
      delete state.messages[msgId];
    }
  }
  scheduleSave();
  return { serverId: ch.serverId, channelId };
}

export function openOrCreateDm(userId: string, targetUserId: string): DirectMessageChannel | null {
  if (!state.users[targetUserId] || userId === targetUserId) return null;
  const pair = [userId, targetUserId].sort();
  const existing = Object.values(state.dms).find(
    (dm) =>
      dm.participantIds.length === 2 &&
      dm.participantIds[0] === pair[0] &&
      dm.participantIds[1] === pair[1],
  );
  if (existing) return existing;

  const dm: DirectMessageChannel = {
    id: makeId("dm"),
    participantIds: pair,
    name: "",
    createdAt: Date.now(),
  };
  state.dms[dm.id] = dm;
  scheduleSave();
  return dm;
}

export function getChannelMessages(
  channelId: string,
  threadParentId: string | null = null,
  limit = 150,
): Message[] {
  const safeLimit = Math.max(1, Math.min(limit, 300));
  return Object.values(state.messages)
    .filter((m) => m.channelId === channelId && m.threadParentId === threadParentId)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-safeLimit);
}

export function getThreadCounts(channelId: string): Record<string, { count: number; lastAt: number }> {
  const counts: Record<string, { count: number; lastAt: number }> = {};
  for (const m of Object.values(state.messages)) {
    if (m.channelId === channelId && m.threadParentId) {
      const cur = counts[m.threadParentId];
      if (!cur) {
        counts[m.threadParentId] = { count: 1, lastAt: m.createdAt };
      } else {
        cur.count += 1;
        cur.lastAt = Math.max(cur.lastAt, m.createdAt);
      }
    }
  }
  return counts;
}

export function createMessage(input: {
  authorId: string;
  channelId: string;
  content: string;
  attachmentIds?: string[];
  replyToId?: string | null;
  threadParentId?: string | null;
}): Message | null {
  if (!canAccessChannel(input.authorId, input.channelId)) return null;

  const content = (input.content || "").trim().slice(0, MAX_MESSAGE_LENGTH);
  const attachments: Attachment[] = [];
  if (Array.isArray(input.attachmentIds)) {
    for (const id of input.attachmentIds.slice(0, 10)) {
      const u = state.uploads[id];
      if (u && u.uploaderId === input.authorId) {
        attachments.push({
          id: u.id,
          name: u.name,
          mimeType: u.mimeType,
          size: u.size,
          url: `/api/uploads/${encodeURIComponent(u.id)}`,
          kind: u.kind,
        });
      }
    }
  }

  if (!content && attachments.length === 0) return null;

  const ch = state.channels[input.channelId];
  const msg: Message = {
    id: makeId("msg"),
    channelId: input.channelId,
    serverId: ch ? ch.serverId : null,
    threadParentId:
      input.threadParentId && state.messages[input.threadParentId]?.channelId === input.channelId
        ? input.threadParentId
        : null,
    authorId: input.authorId,
    content,
    attachments,
    replyToId:
      input.replyToId && state.messages[input.replyToId]?.channelId === input.channelId
        ? input.replyToId
        : null,
    reactions: [],
    pinned: false,
    editedAt: null,
    createdAt: Date.now(),
  };

  state.messages[msg.id] = msg;
  scheduleSave();
  return msg;
}

export function editMessage(userId: string, messageId: string, content: string): Message | null {
  const msg = state.messages[messageId];
  if (!msg || msg.authorId !== userId) return null;
  const cleaned = content.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!cleaned && msg.attachments.length === 0) return null;
  msg.content = cleaned;
  msg.editedAt = Date.now();
  scheduleSave();
  return msg;
}

export function deleteMessage(userId: string, messageId: string): Message | null {
  const msg = state.messages[messageId];
  if (!msg) return null;
  const srv = msg.serverId ? state.servers[msg.serverId] : null;
  const canDelete = msg.authorId === userId || (srv && srv.ownerId === userId);
  if (!canDelete) return null;
  delete state.messages[messageId];
  // Remove replies inside its thread too
  for (const [id, m] of Object.entries(state.messages)) {
    if (m.threadParentId === messageId) {
      delete state.messages[id];
    }
  }
  scheduleSave();
  return msg;
}

export function toggleReaction(
  userId: string,
  messageId: string,
  emoji: string,
  isSuper = false,
): Message | null {
  const msg = state.messages[messageId];
  if (!msg || !canAccessChannel(userId, msg.channelId)) return null;
  const cleanEmoji = emoji.trim().slice(0, 16);
  if (!cleanEmoji) return null;

  let entry = msg.reactions.find((r) => r.emoji === cleanEmoji);
  if (!entry) {
    entry = { emoji: cleanEmoji, users: [userId], superCount: isSuper ? 1 : 0 };
    msg.reactions.push(entry);
  } else {
    const idx = entry.users.indexOf(userId);
    if (idx >= 0 && !isSuper) {
      entry.users.splice(idx, 1);
      if (entry.users.length === 0) {
        msg.reactions = msg.reactions.filter((r) => r.emoji !== cleanEmoji);
      }
    } else {
      if (idx < 0) entry.users.push(userId);
      if (isSuper) entry.superCount += 1;
    }
  }
  scheduleSave();
  return msg;
}

export function togglePin(userId: string, messageId: string): Message | null {
  const msg = state.messages[messageId];
  if (!msg || !canAccessChannel(userId, msg.channelId)) return null;
  msg.pinned = !msg.pinned;
  scheduleSave();
  return msg;
}

export function addCustomEmoji(name: string, symbol: string, serverId: string | null): { id: string; name: string; symbol: string; serverId: string | null } | null {
  const cleanName = sanitizeSlug(name, "emoji").slice(0, 24);
  const cleanSymbol = symbol.trim().slice(0, 8);
  if (!cleanSymbol) return null;
  const emoji = { id: makeId("em"), name: cleanName, symbol: cleanSymbol, serverId };
  state.emojis.push(emoji);
  scheduleSave();
  return emoji;
}

export interface SearchFilters {
  query: string;
  serverId?: string;
  channelId?: string;
  fromUser?: string;
  has?: Set<string>;
  before?: number;
  after?: number;
}

export function parseSearchQuery(raw: string): SearchFilters {
  const has = new Set<string>();
  let fromUser: string | undefined;
  let before: number | undefined;
  let after: number | undefined;
  let channelName: string | undefined;

  const textParts: string[] = [];
  const tokens = raw.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower.startsWith("from:")) {
      fromUser = token.slice(5).replace(/^@/, "").trim().toLowerCase();
    } else if (lower.startsWith("in:")) {
      channelName = token.slice(3).replace(/^#/, "").trim().toLowerCase();
    } else if (lower.startsWith("has:")) {
      has.add(lower.slice(4));
    } else if (lower.startsWith("before:")) {
      const ts = Date.parse(token.slice(7));
      if (!Number.isNaN(ts)) before = ts;
    } else if (lower.startsWith("after:")) {
      const ts = Date.parse(token.slice(6));
      if (!Number.isNaN(ts)) after = ts;
    } else {
      textParts.push(token.replace(/^"|"$/g, ""));
    }
  }

  return {
    query: textParts.join(" ").trim().toLowerCase(),
    fromUser,
    channelId: channelName,
    has,
    before,
    after,
  };
}

export function searchMessages(
  userId: string,
  rawQuery: string,
  scope: { serverId?: string; channelId?: string } = {},
): Array<Message & { channelName: string; serverName: string; authorName: string }> {
  const filters = parseSearchQuery(rawQuery);
  const results: Array<Message & { channelName: string; serverName: string; authorName: string }> = [];

  for (const msg of Object.values(state.messages)) {
    if (!canAccessChannel(userId, msg.channelId)) continue;
    if (scope.serverId && msg.serverId !== scope.serverId) continue;
    if (scope.channelId && msg.channelId !== scope.channelId) continue;

    const ch = state.channels[msg.channelId];
    const dm = state.dms[msg.channelId];
    const srv = msg.serverId ? state.servers[msg.serverId] : null;
    const author = state.users[msg.authorId];
    const channelName = ch ? ch.name : dm ? "Direct Message" : "chat";
    const serverName = srv ? srv.name : "Direct Messages";

    if (filters.channelId && !channelName.toLowerCase().includes(filters.channelId)) continue;
    if (filters.fromUser) {
      const uMatch =
        author?.username.toLowerCase().includes(filters.fromUser) ||
        author?.displayName.toLowerCase().includes(filters.fromUser);
      if (!uMatch) continue;
    }
    if (filters.before && msg.createdAt >= filters.before) continue;
    if (filters.after && msg.createdAt <= filters.after) continue;
    if (filters.has) {
      if (filters.has.has("file") && msg.attachments.length === 0) continue;
      if (filters.has.has("image") && !msg.attachments.some((a) => a.kind === "image")) continue;
      if (filters.has.has("video") && !msg.attachments.some((a) => a.kind === "video")) continue;
      if (filters.has.has("link") && !/https?:\/\/\S+/i.test(msg.content)) continue;
      if (filters.has.has("pin") && !msg.pinned) continue;
      if (filters.has.has("reaction") && msg.reactions.length === 0) continue;
    }
    if (filters.query && !msg.content.toLowerCase().includes(filters.query)) {
      const attachMatch = msg.attachments.some((a) => a.name.toLowerCase().includes(filters.query));
      if (!attachMatch) continue;
    }

    results.push({
      ...msg,
      channelName,
      serverName,
      authorName: author?.displayName || "Member",
    });
  }

  return results.sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
}

export function getMentionsForUser(userId: string): Array<Message & { channelName: string; serverName: string }> {
  const user = state.users[userId];
  if (!user) return [];
  const handle = user.username.toLowerCase();
  const display = user.displayName.toLowerCase();
  const out: Array<Message & { channelName: string; serverName: string }> = [];

  for (const msg of Object.values(state.messages)) {
    if (!canAccessChannel(userId, msg.channelId)) continue;
    const lower = msg.content.toLowerCase();
    const isMention =
      lower.includes(`@${handle}`) ||
      lower.includes(`@${display}`) ||
      lower.includes("@everyone") ||
      (msg.replyToId && state.messages[msg.replyToId]?.authorId === userId);
    if (!isMention || msg.authorId === userId) continue;

    const ch = state.channels[msg.channelId];
    const srv = msg.serverId ? state.servers[msg.serverId] : null;
    out.push({
      ...msg,
      channelName: ch ? ch.name : "Direct Message",
      serverName: srv ? srv.name : "Direct Messages",
    });
  }

  return out.sort((a, b) => b.createdAt - a.createdAt).slice(0, 60);
}

export function saveUploadMeta(meta: {
  id: string;
  diskName: string;
  name: string;
  mimeType: string;
  size: number;
  kind: Attachment["kind"];
  uploaderId: string;
}): Attachment {
  state.uploads[meta.id] = meta;
  scheduleSave();
  return {
    id: meta.id,
    name: meta.name,
    mimeType: meta.mimeType,
    size: meta.size,
    url: `/api/uploads/${encodeURIComponent(meta.id)}`,
    kind: meta.kind,
  };
}

export function getUploadMeta(uploadId: string) {
  return state.uploads[uploadId] ?? null;
}

export function isValidUploadId(value: string): boolean {
  return /^upl-[a-f0-9]{16}$/.test(value);
}
