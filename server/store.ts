import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ALL_PERMISSIONS,
  DEFAULT_KEYBINDS,
  DEFAULT_USER_SETTINGS,
  type AppTheme,
  type Attachment,
  type AuthorOverride,
  type AvatarFrame,
  type Channel,
  type CustomCommand,
  type DirectMessageChannel,
  type DmPolicy,
  type ForumMeta,
  type Message,
  type NameFont,
  type PasskeyRecord,
  type PersistedState,
  type PollData,
  type PresenceStatus,
  type ProfileBadge,
  type ProfileEffect,
  type Role,
  type RolePermission,
  type ScheduledMessage,
  type Server,
  type SocialLink,
  type UserProfile,
  type UserSettings,
  type WebhookConfig,
} from "./types.ts";
import { hashPassword, verifyPassword } from "./passkeys.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const MAX_MESSAGE_LENGTH = 4000;
const HQ_ICON = "/src/assets/images/server_hq_emblem_1797713585211.jpg";
const LAB_ICON = "/src/assets/images/server_lab_emblem_1797713584283.jpg";
const BANNER_SLATE = "/src/assets/images/banner_midnight_slate_1797713585433.jpg";
const BANNER_PINE = "/src/assets/images/banner_northern_pine_1797713586284.jpg";
const BANNER_COPPER = "/src/assets/images/banner_copper_dusk_1797713583806.jpg";

export const FREE_BANNERS = [
  { id: "midnight-slate", name: "Midnight Slate", url: BANNER_SLATE },
  { id: "northern-pine", name: "Northern Pine", url: BANNER_PINE },
  { id: "copper-dusk", name: "Copper Dusk", url: BANNER_COPPER },
];

export const DISCOVERY_CATEGORIES = [
  "General",
  "Technology",
  "Design",
  "Gaming",
  "Music",
  "Education",
  "Creator",
];

export const DEFAULT_FORUM_TAGS = ["Question", "Showcase", "Feedback", "Bug", "Guide", "Resolved"];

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

const DEFAULT_MEMBER_PERMS: RolePermission[] = ["create_polls", "pin_messages", "mention_everyone"];

function cloneDefaultSettings(): UserSettings {
  return {
    accessibility: { ...DEFAULT_USER_SETTINGS.accessibility },
    audioVideo: { ...DEFAULT_USER_SETTINGS.audioVideo },
    notifications: { ...DEFAULT_USER_SETTINGS.notifications },
    privacy: { ...DEFAULT_USER_SETTINGS.privacy },
    keybinds: { ...DEFAULT_KEYBINDS },
  };
}

function hydrateUser(user: UserProfile): UserProfile {
  return {
    ...user,
    nameGradientFrom: user.nameGradientFrom ?? "",
    nameGradientTo: user.nameGradientTo ?? "",
    nameGradientVia: user.nameGradientVia ?? "",
    nameFont: user.nameFont ?? "sans",
    profileEffect: user.profileEffect ?? "none",
    badges: Array.isArray(user.badges) ? user.badges : [],
    socialLinks: Array.isArray(user.socialLinks) ? user.socialLinks : [],
    showcaseNote: user.showcaseNote ?? "",
    nicknames: user.nicknames ?? {},
    serverProfiles: user.serverProfiles ?? {},
    bookmarks: Array.isArray(user.bookmarks) ? user.bookmarks : [],
    blockedUserIds: Array.isArray(user.blockedUserIds) ? user.blockedUserIds : [],
    settings: {
      accessibility: {
        ...DEFAULT_USER_SETTINGS.accessibility,
        ...(user.settings?.accessibility ?? {}),
      },
      audioVideo: {
        ...DEFAULT_USER_SETTINGS.audioVideo,
        ...(user.settings?.audioVideo ?? {}),
      },
      notifications: {
        ...DEFAULT_USER_SETTINGS.notifications,
        ...(user.settings?.notifications ?? {}),
      },
      privacy: {
        ...DEFAULT_USER_SETTINGS.privacy,
        ...(user.settings?.privacy ?? {}),
      },
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(user.settings?.keybinds ?? {}),
      },
    },
  };
}

function hydrateServer(srv: Server): Server {
  return {
    ...srv,
    isPublic: srv.isPublic ?? true,
    discoveryCategory: srv.discoveryCategory || "General",
    customCommands: Array.isArray(srv.customCommands) ? srv.customCommands : [],
    webhooks: Array.isArray(srv.webhooks) ? srv.webhooks : [],
    roles: (srv.roles || []).map((r) => ({
      ...r,
      permissions: Array.isArray(r.permissions)
        ? r.permissions
        : r.position >= 3
          ? [...ALL_PERMISSIONS]
          : r.position === 2
            ? ["manage_channels", "manage_messages", "pin_messages", "create_polls", "mention_everyone"]
            : [...DEFAULT_MEMBER_PERMS],
    })),
  };
}

function createInitialState(): PersistedState {
  const now = Date.now();
  const hqId = "srv-operon-hq";
  const labId = "srv-design-craft";
  const openId = "srv-open-builders";

  const servers: Record<string, Server> = {
    [hqId]: {
      id: hqId,
      name: "Operon HQ",
      description:
        "Main community hub. All Level 3 perks, HD voice, 4K screen share, polls, forums, and full search are free for everyone.",
      icon: HQ_ICON,
      banner: BANNER_SLATE,
      ownerId: "system",
      inviteCode: "operon-hq",
      isPublic: true,
      discoveryCategory: "General",
      boostLevel: 3,
      boostCount: 14,
      roles: [
        { id: "role-founder", name: "Admin", color: "#8ba0ff", position: 3, permissions: [...ALL_PERMISSIONS] },
        {
          id: "role-mod",
          name: "Moderator",
          color: "#58b594",
          position: 2,
          permissions: ["manage_channels", "manage_messages", "pin_messages", "create_polls", "mention_everyone"],
        },
        { id: "role-member", name: "Member", color: "#b6bfd1", position: 1, permissions: [...DEFAULT_MEMBER_PERMS] },
      ],
      customCommands: [
        {
          id: "cmd-rules",
          name: "rules",
          description: "Post the quick community guidelines",
          response: "Be respectful, keep discussions constructive, and enjoy every feature free.",
          createdBy: "system",
        },
      ],
      webhooks: [],
      memberIds: [],
      memberRoles: {},
      createdAt: now,
    },
    [labId]: {
      id: labId,
      name: "Design & Craft",
      description: "Share builds, UI critiques, snippets, forum guides, and live screen shares in full quality.",
      icon: LAB_ICON,
      banner: BANNER_PINE,
      ownerId: "system",
      inviteCode: "design-craft",
      isPublic: true,
      discoveryCategory: "Design",
      boostLevel: 3,
      boostCount: 14,
      roles: [
        { id: "role-lab-admin", name: "Maintainer", color: "#79c2a6", position: 2, permissions: [...ALL_PERMISSIONS] },
        { id: "role-lab-member", name: "Builder", color: "#b6bfd1", position: 1, permissions: [...DEFAULT_MEMBER_PERMS] },
      ],
      customCommands: [],
      webhooks: [],
      memberIds: [],
      memberRoles: {},
      createdAt: now,
    },
    [openId]: {
      id: openId,
      name: "Open Builders",
      description: "Public creator space for engineering threads, webhook experiments, and live demos.",
      icon: "",
      banner: BANNER_COPPER,
      ownerId: "system",
      inviteCode: "open-builders",
      isPublic: true,
      discoveryCategory: "Technology",
      boostLevel: 3,
      boostCount: 14,
      roles: [
        { id: "role-ob-admin", name: "Host", color: "#d48255", position: 2, permissions: [...ALL_PERMISSIONS] },
        { id: "role-ob-member", name: "Member", color: "#b6bfd1", position: 1, permissions: [...DEFAULT_MEMBER_PERMS] },
      ],
      customCommands: [],
      webhooks: [],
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
      topic: "Open chat for everyone. Type / for commands, polls, and shortcuts.",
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
    "ch-hq-forum": {
      id: "ch-hq-forum",
      serverId: hqId,
      name: "ideas-board",
      topic: "Structured posts with tags, search, and threaded discussions.",
      type: "forum",
      category: "Forums",
      bitrateKbps: 384,
      forumTags: [...DEFAULT_FORUM_TAGS],
      position: 0,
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
      topic: "Threaded design critiques with tag organization.",
      type: "forum",
      category: "Spaces",
      bitrateKbps: 384,
      forumTags: ["UI", "Typography", "Layout", "Feedback", "Resolved"],
      position: 1,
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
    "ch-ob-general": {
      id: "ch-ob-general",
      serverId: openId,
      name: "general",
      topic: "Welcome to Open Builders. Share demos, webhooks, and projects.",
      type: "text",
      category: "Text Channels",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
    "ch-ob-forum": {
      id: "ch-ob-forum",
      serverId: openId,
      name: "build-logs",
      topic: "Progress threads and architecture notes.",
      type: "forum",
      category: "Forums",
      bitrateKbps: 384,
      forumTags: [...DEFAULT_FORUM_TAGS],
      position: 0,
      createdAt: now,
    },
    "ch-ob-voice": {
      id: "ch-ob-voice",
      serverId: openId,
      name: "Demo Room",
      topic: "Live demos and feedback.",
      type: "voice",
      category: "Voice Channels",
      bitrateKbps: 384,
      position: 0,
      createdAt: now,
    },
  };

  return {
    users: {},
    localAccounts: {},
    passkeys: {},
    servers,
    channels,
    dms: {},
    messages: {},
    scheduledMessages: {},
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
    const users: Record<string, UserProfile> = {};
    for (const [id, u] of Object.entries(parsed.users ?? {})) {
      users[id] = hydrateUser(u);
    }
    const servers: Record<string, Server> = {};
    const rawServers = parsed.servers && Object.keys(parsed.servers).length > 0 ? parsed.servers : initial.servers;
    for (const [id, s] of Object.entries(rawServers)) {
      servers[id] = hydrateServer(s);
    }
    return {
      users,
      localAccounts: parsed.localAccounts ?? {},
      passkeys: parsed.passkeys ?? {},
      servers,
      channels: parsed.channels && Object.keys(parsed.channels).length > 0 ? parsed.channels : initial.channels,
      dms: parsed.dms ?? {},
      messages: parsed.messages ?? {},
      scheduledMessages: parsed.scheduledMessages ?? {},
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

export function safeHttpsOrLocalAsset(url: string | undefined): string {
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

function safeHttpsExternal(url: string | undefined): string {
  if (!url) return "";
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function joinDefaultServers(userId: string): void {
  for (const srvId of ["srv-operon-hq", "srv-design-craft"]) {
    const srv = state.servers[srvId];
    if (srv && !srv.memberIds.includes(userId)) {
      srv.memberIds.push(userId);
      const defaultRole = srv.roles[srv.roles.length - 1];
      if (defaultRole) srv.memberRoles[userId] = [defaultRole.id];
    }
  }
}

function createBaseUser(init: {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatar: string;
  authSource: "compiwer" | "local";
}): UserProfile {
  return {
    id: init.id,
    username: init.username,
    displayName: init.displayName,
    email: init.email,
    avatar: safeHttpsOrLocalAsset(init.avatar),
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
    tag: "FREE",
    nameGradientFrom: "",
    nameGradientTo: "",
    nameGradientVia: "",
    nameFont: "sans",
    profileEffect: "none",
    badges: [],
    socialLinks: [],
    showcaseNote: "",
    nicknames: {},
    serverProfiles: {},
    bookmarks: [],
    blockedUserIds: [],
    settings: cloneDefaultSettings(),
    authSource: init.authSource,
    createdAt: Date.now(),
  };
}

export function upsertUserFromCompiwer(profile: {
  id: string;
  name?: string;
  email?: string;
  avatar?: string;
}): UserProfile {
  const existing = state.users[profile.id];
  const baseName = (profile.name || profile.email?.split("@")[0] || "Member").trim().slice(0, 40);
  const rawUsername =
    (profile.email?.split("@")[0] || baseName)
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "")
      .slice(0, 28) || `user-${profile.id.slice(0, 6)}`;

  let user: UserProfile;
  if (existing) {
    user = hydrateUser(existing);
    if (!user.email && profile.email) user.email = profile.email;
    if (!user.avatar && profile.avatar) user.avatar = safeHttpsOrLocalAsset(profile.avatar);
    state.users[user.id] = user;
  } else {
    user = createBaseUser({
      id: profile.id,
      username: rawUsername,
      displayName: baseName,
      email: profile.email || "",
      avatar: profile.avatar || "",
      authSource: "compiwer",
    });
    state.users[user.id] = user;
  }
  joinDefaultServers(user.id);
  scheduleSave();
  return user;
}

// ---------------------------------------------------------------- Local Accounts
export function registerLocalAccount(input: {
  username: string;
  password: string;
  displayName?: string;
}): { ok: true; user: UserProfile } | { ok: false; error: string } {
  const normalized = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,28}$/.test(normalized)) {
    return { ok: false, error: "Username must be 3–28 characters (letters, numbers, ., _, -)." };
  }
  if (input.password.length < 8 || input.password.length > 128) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  if (state.localAccounts[normalized]) {
    return { ok: false, error: "That username is already taken." };
  }

  const userId = makeId("usr");
  const { salt, hash } = hashPassword(input.password);
  const displayName = (input.displayName || input.username).trim().slice(0, 40) || normalized;
  const user = createBaseUser({
    id: userId,
    username: normalized,
    displayName,
    email: "",
    avatar: "",
    authSource: "local",
  });
  state.users[userId] = user;
  state.localAccounts[normalized] = {
    username: normalized,
    userId,
    salt,
    passwordHash: hash,
    createdAt: Date.now(),
  };
  joinDefaultServers(userId);
  scheduleSave();
  return { ok: true, user };
}

export function authenticateLocalAccount(
  username: string,
  password: string,
): { ok: true; user: UserProfile } | { ok: false; error: string } {
  const normalized = username.trim().toLowerCase();
  const record = state.localAccounts[normalized];
  if (!record || !verifyPassword(password, record.salt, record.passwordHash)) {
    return { ok: false, error: "Invalid username or password." };
  }
  const user = state.users[record.userId];
  if (!user) {
    return { ok: false, error: "Account profile missing." };
  }
  return { ok: true, user: hydrateUser(user) };
}

// ---------------------------------------------------------------- Passkeys
export function savePasskey(record: PasskeyRecord): void {
  state.passkeys[record.credentialId] = record;
  scheduleSave();
}

export function getPasskey(credentialId: string): PasskeyRecord | null {
  return state.passkeys[credentialId] ?? null;
}

export function getUserPasskeys(userId: string): Array<Omit<PasskeyRecord, "publicKeySpki">> {
  return Object.values(state.passkeys)
    .filter((p) => p.userId === userId)
    .map(({ publicKeySpki: _pk, ...rest }) => rest)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function updatePasskeyUsage(credentialId: string, newSignCount: number): void {
  const pk = state.passkeys[credentialId];
  if (!pk) return;
  pk.signCount = newSignCount;
  pk.lastUsedAt = Date.now();
  scheduleSave();
}

export function deletePasskey(userId: string, credentialId: string): boolean {
  const pk = state.passkeys[credentialId];
  if (!pk || pk.userId !== userId) return false;
  delete state.passkeys[credentialId];
  scheduleSave();
  return true;
}

export function getUser(userId: string): UserProfile | null {
  const u = state.users[userId];
  return u ? hydrateUser(u) : null;
}

export function getAllUsers(): UserProfile[] {
  return Object.values(state.users).map(hydrateUser);
}

// Public-safe projection for other members (strips private email/settings/bookmarks/blocks)
export function toPublicMember(u: UserProfile): UserProfile {
  return {
    ...hydrateUser(u),
    email: "",
    bookmarks: [],
    blockedUserIds: [],
    settings: cloneDefaultSettings(),
  };
}

const VALID_STATUSES = new Set<PresenceStatus>(["online", "idle", "dnd", "offline"]);
const VALID_THEMES = new Set<AppTheme>(["obsidian", "midnight", "forest", "dusk", "daylight"]);
const VALID_FRAMES = new Set<AvatarFrame>([
  "none",
  "cobalt",
  "copper",
  "forest",
  "aurora",
  "monolith",
  "rose",
  "amber",
  "prism",
  "obsidian",
]);
const VALID_FONTS = new Set<NameFont>(["sans", "mono", "serif", "display"]);
const VALID_EFFECTS = new Set<ProfileEffect>(["none", "aurora", "starlight", "sheen", "ember"]);
const VALID_DM_POLICIES = new Set<DmPolicy>(["everyone", "members", "closed"]);

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const t = value.trim();
  if (t === "") return "";
  return /^#[0-9a-fA-F]{6}$/.test(t) ? t : fallback;
}

export function updateUserProfile(
  userId: string,
  patch: Record<string, unknown>,
): UserProfile | null {
  const existing = state.users[userId];
  if (!existing) return null;
  const user = hydrateUser(existing);

  if (typeof patch["displayName"] === "string") {
    const val = patch["displayName"].trim().slice(0, 40);
    if (val) user.displayName = val;
  }
  if (typeof patch["bio"] === "string") user.bio = patch["bio"].slice(0, 500);
  if (typeof patch["pronouns"] === "string") user.pronouns = patch["pronouns"].trim().slice(0, 40);
  if (typeof patch["statusText"] === "string") user.statusText = patch["statusText"].trim().slice(0, 128);
  if (typeof patch["statusEmoji"] === "string") user.statusEmoji = patch["statusEmoji"].trim().slice(0, 8);
  if (typeof patch["tag"] === "string") user.tag = patch["tag"].trim().toUpperCase().slice(0, 6);
  if (typeof patch["showcaseNote"] === "string") user.showcaseNote = patch["showcaseNote"].trim().slice(0, 240);
  if (typeof patch["status"] === "string" && VALID_STATUSES.has(patch["status"] as PresenceStatus)) {
    user.status = patch["status"] as PresenceStatus;
  }
  if (typeof patch["appTheme"] === "string" && VALID_THEMES.has(patch["appTheme"] as AppTheme)) {
    user.appTheme = patch["appTheme"] as AppTheme;
  }
  if (typeof patch["avatarFrame"] === "string" && VALID_FRAMES.has(patch["avatarFrame"] as AvatarFrame)) {
    user.avatarFrame = patch["avatarFrame"] as AvatarFrame;
  }
  if (typeof patch["nameFont"] === "string" && VALID_FONTS.has(patch["nameFont"] as NameFont)) {
    user.nameFont = patch["nameFont"] as NameFont;
  }
  if (typeof patch["profileEffect"] === "string" && VALID_EFFECTS.has(patch["profileEffect"] as ProfileEffect)) {
    user.profileEffect = patch["profileEffect"] as ProfileEffect;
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
    user.themePrimary = sanitizeHexColor(patch["themePrimary"], user.themePrimary) || "#191e2a";
  }
  if (patch["themeAccent"] !== undefined) {
    user.themeAccent = sanitizeHexColor(patch["themeAccent"], user.themeAccent) || "#5b73e8";
  }
  if (patch["nameGradientFrom"] !== undefined) {
    user.nameGradientFrom = sanitizeHexColor(patch["nameGradientFrom"], user.nameGradientFrom);
  }
  if (patch["nameGradientVia"] !== undefined) {
    user.nameGradientVia = sanitizeHexColor(patch["nameGradientVia"], user.nameGradientVia);
  }
  if (patch["nameGradientTo"] !== undefined) {
    user.nameGradientTo = sanitizeHexColor(patch["nameGradientTo"], user.nameGradientTo);
  }

  if (Array.isArray(patch["badges"])) {
    const badges: ProfileBadge[] = [];
    for (const raw of patch["badges"].slice(0, 6)) {
      if (!raw || typeof raw !== "object") continue;
      const b = raw as Record<string, unknown>;
      const label = typeof b["label"] === "string" ? b["label"].trim().slice(0, 20) : "";
      if (!label) continue;
      badges.push({
        id: typeof b["id"] === "string" ? b["id"].slice(0, 32) : makeId("bdg"),
        label,
        symbol: typeof b["symbol"] === "string" ? b["symbol"].trim().slice(0, 4) : "★",
        color: sanitizeHexColor(b["color"], "#5b73e8") || "#5b73e8",
      });
    }
    user.badges = badges;
  }

  if (Array.isArray(patch["socialLinks"])) {
    const links: SocialLink[] = [];
    for (const raw of patch["socialLinks"].slice(0, 6)) {
      if (!raw || typeof raw !== "object") continue;
      const l = raw as Record<string, unknown>;
      const url = safeHttpsExternal(typeof l["url"] === "string" ? l["url"] : "");
      if (!url) continue;
      links.push({
        id: typeof l["id"] === "string" ? l["id"].slice(0, 32) : makeId("lnk"),
        label: (typeof l["label"] === "string" ? l["label"].trim().slice(0, 24) : "") || new URL(url).hostname,
        url,
      });
    }
    user.socialLinks = links;
  }

  if (typeof patch["nicknameServerId"] === "string" && typeof patch["nickname"] === "string") {
    const srvId = patch["nicknameServerId"];
    if (state.servers[srvId]) {
      const nick = patch["nickname"].trim().slice(0, 32);
      if (nick) user.nicknames[srvId] = nick;
      else delete user.nicknames[srvId];
    }
  }

  if (typeof patch["serverProfileId"] === "string" && patch["serverProfile"] && typeof patch["serverProfile"] === "object") {
    const srvId = patch["serverProfileId"];
    if (state.servers[srvId]) {
      const sp = patch["serverProfile"] as Record<string, unknown>;
      const prev = user.serverProfiles[srvId] || {};
      const next = { ...prev };
      if (typeof sp["nickname"] === "string") {
        const nick = sp["nickname"].trim().slice(0, 32);
        next.nickname = nick;
        if (nick) user.nicknames[srvId] = nick;
        else delete user.nicknames[srvId];
      }
      if (typeof sp["bio"] === "string") next.bio = sp["bio"].slice(0, 400);
      if (typeof sp["avatar"] === "string") {
        const safe = safeHttpsOrLocalAsset(sp["avatar"]);
        next.avatar = sp["avatar"] === "" ? "" : safe || prev.avatar;
      }
      if (typeof sp["banner"] === "string") {
        const safe = safeHttpsOrLocalAsset(sp["banner"]);
        next.banner = sp["banner"] === "" ? "" : safe || prev.banner;
      }
      if (typeof sp["avatarFrame"] === "string" && VALID_FRAMES.has(sp["avatarFrame"] as AvatarFrame)) {
        next.avatarFrame = sp["avatarFrame"] as AvatarFrame;
      }
      if (sp["themeAccent"] !== undefined) {
        next.themeAccent = sanitizeHexColor(sp["themeAccent"], prev.themeAccent || "");
      }
      user.serverProfiles[srvId] = next;
    }
  }

  if (patch["settings"] && typeof patch["settings"] === "object") {
    const s = patch["settings"] as Record<string, unknown>;
    if (s["accessibility"] && typeof s["accessibility"] === "object") {
      const a = s["accessibility"] as Record<string, unknown>;
      if (typeof a["fontScale"] === "number") {
        user.settings.accessibility.fontScale = Math.max(12, Math.min(18, Math.round(a["fontScale"])));
      }
      if (a["density"] === "cozy" || a["density"] === "compact" || a["density"] === "spacious") {
        user.settings.accessibility.density = a["density"];
      }
      if (typeof a["reducedMotion"] === "boolean") user.settings.accessibility.reducedMotion = a["reducedMotion"];
      if (typeof a["highContrast"] === "boolean") user.settings.accessibility.highContrast = a["highContrast"];
      if (typeof a["alwaysUnderlineLinks"] === "boolean") {
        user.settings.accessibility.alwaysUnderlineLinks = a["alwaysUnderlineLinks"];
      }
    }
    if (s["audioVideo"] && typeof s["audioVideo"] === "object") {
      const av = s["audioVideo"] as Record<string, unknown>;
      if (typeof av["micDeviceId"] === "string") user.settings.audioVideo.micDeviceId = av["micDeviceId"].slice(0, 128);
      if (typeof av["speakerDeviceId"] === "string") user.settings.audioVideo.speakerDeviceId = av["speakerDeviceId"].slice(0, 128);
      if (typeof av["cameraDeviceId"] === "string") user.settings.audioVideo.cameraDeviceId = av["cameraDeviceId"].slice(0, 128);
      if (typeof av["noiseSuppression"] === "boolean") user.settings.audioVideo.noiseSuppression = av["noiseSuppression"];
      if (typeof av["echoCancellation"] === "boolean") user.settings.audioVideo.echoCancellation = av["echoCancellation"];
      if (typeof av["noiseGateThreshold"] === "number") {
        user.settings.audioVideo.noiseGateThreshold = Math.max(4, Math.min(60, Math.round(av["noiseGateThreshold"])));
      }
      if (
        av["defaultStreamQuality"] === "1080p60" ||
        av["defaultStreamQuality"] === "1440p60" ||
        av["defaultStreamQuality"] === "4k60"
      ) {
        user.settings.audioVideo.defaultStreamQuality = av["defaultStreamQuality"];
      }
    }
    if (s["notifications"] && typeof s["notifications"] === "object") {
      const n = s["notifications"] as Record<string, unknown>;
      if (typeof n["dmSounds"] === "boolean") user.settings.notifications.dmSounds = n["dmSounds"];
      if (typeof n["mentionSounds"] === "boolean") user.settings.notifications.mentionSounds = n["mentionSounds"];
      if (typeof n["messageSounds"] === "boolean") user.settings.notifications.messageSounds = n["messageSounds"];
      if (typeof n["voiceSounds"] === "boolean") user.settings.notifications.voiceSounds = n["voiceSounds"];
      if (typeof n["desktopNotifications"] === "boolean") {
        user.settings.notifications.desktopNotifications = n["desktopNotifications"];
      }
      if (typeof n["quietHoursEnabled"] === "boolean") {
        user.settings.notifications.quietHoursEnabled = n["quietHoursEnabled"];
      }
      if (typeof n["quietHoursStart"] === "string" && /^\d{2}:\d{2}$/.test(n["quietHoursStart"])) {
        user.settings.notifications.quietHoursStart = n["quietHoursStart"];
      }
      if (typeof n["quietHoursEnd"] === "string" && /^\d{2}:\d{2}$/.test(n["quietHoursEnd"])) {
        user.settings.notifications.quietHoursEnd = n["quietHoursEnd"];
      }
    }
    if (s["privacy"] && typeof s["privacy"] === "object") {
      const p = s["privacy"] as Record<string, unknown>;
      if (typeof p["dmPolicy"] === "string" && VALID_DM_POLICIES.has(p["dmPolicy"] as DmPolicy)) {
        user.settings.privacy.dmPolicy = p["dmPolicy"] as DmPolicy;
      }
      if (typeof p["showTyping"] === "boolean") user.settings.privacy.showTyping = p["showTyping"];
      if (typeof p["blurMedia"] === "boolean") user.settings.privacy.blurMedia = p["blurMedia"];
    }
    if (s["keybinds"] && typeof s["keybinds"] === "object") {
      const kb = s["keybinds"] as Record<string, unknown>;
      for (const k of Object.keys(DEFAULT_KEYBINDS) as Array<keyof typeof DEFAULT_KEYBINDS>) {
        const val = kb[k];
        if (typeof val === "string" && val.trim().length > 0 && val.trim().length <= 32) {
          user.settings.keybinds[k] = val.trim();
        }
      }
    }
  }

  state.users[userId] = user;
  scheduleSave();
  return user;
}

export function toggleBookmark(userId: string, messageId: string): string[] | null {
  const user = getUser(userId);
  const msg = state.messages[messageId];
  if (!user || !msg || !canAccessChannel(userId, msg.channelId)) return null;
  const idx = user.bookmarks.indexOf(messageId);
  if (idx >= 0) user.bookmarks.splice(idx, 1);
  else user.bookmarks.unshift(messageId);
  user.bookmarks = user.bookmarks.slice(0, 200);
  state.users[userId] = user;
  scheduleSave();
  return user.bookmarks;
}

export function getBookmarkedMessages(userId: string): Array<Message & { channelName: string; serverName: string }> {
  const user = getUser(userId);
  if (!user) return [];
  const out: Array<Message & { channelName: string; serverName: string }> = [];
  for (const id of user.bookmarks) {
    const msg = state.messages[id];
    if (!msg || !canAccessChannel(userId, msg.channelId)) continue;
    const ch = state.channels[msg.channelId];
    const srv = msg.serverId ? state.servers[msg.serverId] : null;
    out.push({
      ...msg,
      channelName: ch ? ch.name : "Direct Message",
      serverName: srv ? srv.name : "Direct Messages",
    });
  }
  return out;
}

export function toggleBlockUser(userId: string, targetUserId: string): string[] | null {
  if (userId === targetUserId || !state.users[targetUserId]) return null;
  const user = getUser(userId);
  if (!user) return null;
  const idx = user.blockedUserIds.indexOf(targetUserId);
  if (idx >= 0) user.blockedUserIds.splice(idx, 1);
  else user.blockedUserIds.push(targetUserId);
  state.users[userId] = user;
  scheduleSave();
  return user.blockedUserIds;
}

// ---------------------------------------------------------------- RBAC & Permissions
export function hasPermission(userId: string, serverId: string, perm: RolePermission): boolean {
  const srv = state.servers[serverId];
  if (!srv || !srv.memberIds.includes(userId)) return false;
  if (srv.ownerId === userId || srv.ownerId === "system") return true;
  const roleIds = srv.memberRoles[userId] || [];
  for (const r of srv.roles) {
    if (roleIds.includes(r.id) && r.permissions.includes(perm)) return true;
  }
  return false;
}

export function getUserServers(userId: string): Server[] {
  return Object.values(state.servers)
    .filter((srv) => srv.memberIds.includes(userId))
    .map(sanitizeServerForClient);
}

// Never leak webhook token hashes to clients
export function sanitizeServerForClient(srv: Server): Server {
  const h = hydrateServer(srv);
  return {
    ...h,
    webhooks: h.webhooks.map((w) => ({ ...w, tokenHash: "" })),
  };
}

export function getPublicServers(query = "", category = ""): Array<Server & { memberCount: number }> {
  const q = query.trim().toLowerCase();
  const cat = category.trim().toLowerCase();
  return Object.values(state.servers)
    .map(hydrateServer)
    .filter((s) => s.isPublic)
    .filter((s) => !cat || cat === "all" || s.discoveryCategory.toLowerCase() === cat)
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.discoveryCategory.toLowerCase().includes(q),
    )
    .map((s) => ({ ...sanitizeServerForClient(s), memberCount: s.memberIds.length }))
    .sort((a, b) => b.memberCount - a.memberCount);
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
  return Boolean(dm && dm.participantIds.includes(userId));
}

export function createServer(
  ownerId: string,
  name: string,
  description = "",
  icon = "",
  isPublic = true,
  discoveryCategory = "General",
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
    isPublic,
    discoveryCategory: DISCOVERY_CATEGORIES.includes(discoveryCategory) ? discoveryCategory : "General",
    boostLevel: 3,
    boostCount: 14,
    roles: [
      { id: adminRoleId, name: "Owner", color: "#8ba0ff", position: 2, permissions: [...ALL_PERMISSIONS] },
      { id: memberRoleId, name: "Member", color: "#b6bfd1", position: 1, permissions: [...DEFAULT_MEMBER_PERMS] },
    ],
    customCommands: [],
    webhooks: [],
    memberIds: [ownerId],
    memberRoles: { [ownerId]: [adminRoleId] },
    createdAt: now,
  };
  state.servers[id] = server;

  const general: Channel = {
    id: makeId("ch"),
    serverId: id,
    name: "general",
    topic: `Welcome to ${cleanName}. All Level 3 perks are unlocked free.`,
    type: "text",
    category: "Text Channels",
    bitrateKbps: 384,
    position: 0,
    createdAt: now,
  };
  const forum: Channel = {
    id: makeId("ch"),
    serverId: id,
    name: "topics",
    topic: "Forum discussions and pinned guides.",
    type: "forum",
    category: "Forums",
    bitrateKbps: 384,
    forumTags: [...DEFAULT_FORUM_TAGS],
    position: 0,
    createdAt: now + 1,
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
    createdAt: now + 2,
  };
  state.channels[general.id] = general;
  state.channels[forum.id] = forum;
  state.channels[voice.id] = voice;

  scheduleSave();
  return { server: sanitizeServerForClient(server), channels: [general, forum, voice] };
}

export function updateServer(
  userId: string,
  serverId: string,
  patch: Record<string, unknown>,
): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_server")) return null;

  if (typeof patch["name"] === "string") {
    const val = patch["name"].trim().slice(0, 60);
    if (val) srv.name = val;
  }
  if (typeof patch["description"] === "string") srv.description = patch["description"].trim().slice(0, 240);
  if (typeof patch["isPublic"] === "boolean") srv.isPublic = patch["isPublic"];
  if (typeof patch["discoveryCategory"] === "string" && DISCOVERY_CATEGORIES.includes(patch["discoveryCategory"])) {
    srv.discoveryCategory = patch["discoveryCategory"];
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
  return sanitizeServerForClient(srv);
}

// Roles CRUD
export function saveServerRole(
  userId: string,
  serverId: string,
  input: { id?: string; name: string; color: string; permissions: string[] },
): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_roles")) return null;
  const cleanName = input.name.trim().slice(0, 32);
  if (!cleanName) return null;
  const color = sanitizeHexColor(input.color, "#8ba0ff") || "#8ba0ff";
  const perms = input.permissions.filter((p): p is RolePermission =>
    (ALL_PERMISSIONS as string[]).includes(p),
  );

  if (input.id) {
    const role = srv.roles.find((r) => r.id === input.id);
    if (!role) return null;
    role.name = cleanName;
    role.color = color;
    role.permissions = perms;
  } else {
    const maxPos = srv.roles.reduce((m, r) => Math.max(m, r.position), 0);
    const newRole: Role = {
      id: makeId("role"),
      name: cleanName,
      color,
      position: maxPos + 1,
      permissions: perms,
    };
    srv.roles.unshift(newRole);
  }
  scheduleSave();
  return sanitizeServerForClient(srv);
}

export function deleteServerRole(userId: string, serverId: string, roleId: string): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_roles")) return null;
  if (srv.roles.length <= 1) return null;
  srv.roles = srv.roles.filter((r) => r.id !== roleId);
  for (const uid of Object.keys(srv.memberRoles)) {
    srv.memberRoles[uid] = (srv.memberRoles[uid] || []).filter((id) => id !== roleId);
  }
  scheduleSave();
  return sanitizeServerForClient(srv);
}

export function setMemberRoles(
  userId: string,
  serverId: string,
  targetUserId: string,
  roleIds: string[],
): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_roles")) return null;
  if (!srv.memberIds.includes(targetUserId)) return null;
  const validRoleIds = new Set(srv.roles.map((r) => r.id));
  srv.memberRoles[targetUserId] = roleIds.filter((id) => validRoleIds.has(id));
  scheduleSave();
  return sanitizeServerForClient(srv);
}

export function kickServerMember(userId: string, serverId: string, targetUserId: string): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "kick_members")) return null;
  if (targetUserId === srv.ownerId || targetUserId === userId) return null;
  srv.memberIds = srv.memberIds.filter((id) => id !== targetUserId);
  delete srv.memberRoles[targetUserId];
  scheduleSave();
  return sanitizeServerForClient(srv);
}

// Custom Slash Commands & Incoming Webhooks
export function addCustomCommand(
  userId: string,
  serverId: string,
  input: { name: string; description: string; response: string },
): { server: Server; command: CustomCommand } | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_webhooks")) return null;
  const name = sanitizeSlug(input.name.replace(/^\//, ""), "").slice(0, 24);
  const response = input.response.trim().slice(0, 1000);
  if (!name || !response) return null;
  const existingIdx = srv.customCommands.findIndex((c) => c.name === name);
  const command: CustomCommand = {
    id: makeId("cmd"),
    name,
    description: input.description.trim().slice(0, 100) || "Custom server command",
    response,
    createdBy: userId,
  };
  if (existingIdx >= 0) srv.customCommands[existingIdx] = command;
  else srv.customCommands.push(command);
  scheduleSave();
  return { server: sanitizeServerForClient(srv), command };
}

export function deleteCustomCommand(userId: string, serverId: string, cmdId: string): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_webhooks")) return null;
  srv.customCommands = srv.customCommands.filter((c) => c.id !== cmdId);
  scheduleSave();
  return sanitizeServerForClient(srv);
}

export function createWebhook(
  userId: string,
  serverId: string,
  input: { name: string; channelId: string; avatar?: string },
): { server: Server; webhook: WebhookConfig; plainToken: string } | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_webhooks")) return null;
  const ch = state.channels[input.channelId];
  if (!ch || ch.serverId !== serverId || ch.type === "voice") return null;

  const plainToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(plainToken, "utf8").digest("hex");
  const webhook: WebhookConfig = {
    id: makeId("wh"),
    name: input.name.trim().slice(0, 40) || "Incoming Webhook",
    channelId: ch.id,
    serverId,
    avatar: safeHttpsOrLocalAsset(input.avatar),
    tokenHash,
    createdBy: userId,
    createdAt: Date.now(),
  };
  srv.webhooks.push(webhook);
  scheduleSave();
  return {
    server: sanitizeServerForClient(srv),
    webhook: { ...webhook, tokenHash: "" },
    plainToken,
  };
}

export function deleteWebhook(userId: string, serverId: string, webhookId: string): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_webhooks")) return null;
  srv.webhooks = srv.webhooks.filter((w) => w.id !== webhookId);
  scheduleSave();
  return sanitizeServerForClient(srv);
}

export function postWebhookMessage(
  webhookId: string,
  plainToken: string,
  payload: { content?: string; username?: string; avatar?: string },
): Message | null {
  if (!webhookId || !plainToken) return null;
  const providedHash = crypto.createHash("sha256").update(plainToken, "utf8").digest("hex");
  for (const srv of Object.values(state.servers)) {
    const wh = (srv.webhooks || []).find((w) => w.id === webhookId);
    if (!wh) continue;
    const bufA = Buffer.from(wh.tokenHash, "utf8");
    const bufB = Buffer.from(providedHash, "utf8");
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
    const content = (payload.content || "").trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!content) return null;
    const msg: Message = {
      id: makeId("msg"),
      channelId: wh.channelId,
      serverId: srv.id,
      threadParentId: null,
      authorId: `webhook:${wh.id}`,
      authorOverride: {
        name: (payload.username || wh.name).trim().slice(0, 40) || wh.name,
        avatar: safeHttpsOrLocalAsset(payload.avatar) || wh.avatar || undefined,
        isBot: true,
      },
      content,
      attachments: [],
      replyToId: null,
      reactions: [],
      pinned: false,
      editedAt: null,
      createdAt: Date.now(),
    };
    state.messages[msg.id] = msg;
    scheduleSave();
    return msg;
  }
  return null;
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
  return sanitizeServerForClient(srv);
}

export function joinPublicServer(userId: string, serverId: string): Server | null {
  const srv = state.servers[serverId];
  if (!srv || !srv.isPublic) return null;
  if (!srv.memberIds.includes(userId)) {
    srv.memberIds.push(userId);
    const defaultRole = srv.roles[srv.roles.length - 1];
    if (defaultRole) srv.memberRoles[userId] = [defaultRole.id];
    scheduleSave();
  }
  return sanitizeServerForClient(srv);
}

export function createChannel(
  userId: string,
  serverId: string,
  input: { name: string; type?: string; category?: string; topic?: string; forumTags?: string[] },
): Channel | null {
  const srv = state.servers[serverId];
  if (!srv || !hasPermission(userId, serverId, "manage_channels")) return null;

  const type = input.type === "voice" ? "voice" : input.type === "forum" ? "forum" : "text";
  const rawName = (input.name || "").trim();
  if (!rawName) return null;

  const name = type === "voice" ? rawName.slice(0, 40) : sanitizeSlug(rawName, "channel");
  const defaultCat = type === "voice" ? "Voice Channels" : type === "forum" ? "Forums" : "Text Channels";
  const category = (input.category || defaultCat).trim().slice(0, 32);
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
    forumTags:
      type === "forum"
        ? (input.forumTags && input.forumTags.length > 0 ? input.forumTags.slice(0, 12) : [...DEFAULT_FORUM_TAGS])
        : undefined,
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
  if (!hasPermission(userId, ch.serverId, "manage_channels")) return null;

  const remaining = Object.values(state.channels).filter(
    (c) => c.serverId === ch.serverId && c.type === ch.type && c.id !== ch.id,
  );
  if (ch.type === "text" && remaining.length === 0) return null;

  delete state.channels[channelId];
  for (const [msgId, msg] of Object.entries(state.messages)) {
    if (msg.channelId === channelId) delete state.messages[msgId];
  }
  scheduleSave();
  return { serverId: ch.serverId, channelId };
}

export function openOrCreateDm(userId: string, targetUserId: string): { ok: true; dm: DirectMessageChannel } | { ok: false; error: string } {
  const target = getUser(targetUserId);
  const me = getUser(userId);
  if (!target || !me || userId === targetUserId) {
    return { ok: false, error: "User not found." };
  }
  if (target.blockedUserIds.includes(userId) || me.blockedUserIds.includes(targetUserId)) {
    return { ok: false, error: "Cannot message a blocked user." };
  }
  const policy = target.settings.privacy.dmPolicy;
  if (policy === "closed") {
    return { ok: false, error: "This user has disabled direct messages." };
  }
  if (policy === "members") {
    const sharesServer = Object.values(state.servers).some(
      (s) => s.memberIds.includes(userId) && s.memberIds.includes(targetUserId),
    );
    if (!sharesServer) {
      return { ok: false, error: "This user only accepts DMs from shared server members." };
    }
  }

  const pair = [userId, targetUserId].sort();
  const existing = Object.values(state.dms).find(
    (dm) => dm.participantIds.length === 2 && dm.participantIds[0] === pair[0] && dm.participantIds[1] === pair[1],
  );
  if (existing) return { ok: true, dm: existing };

  const dm: DirectMessageChannel = {
    id: makeId("dm"),
    participantIds: pair,
    name: "",
    createdAt: Date.now(),
  };
  state.dms[dm.id] = dm;
  scheduleSave();
  return { ok: true, dm };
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
      if (!cur) counts[m.threadParentId] = { count: 1, lastAt: m.createdAt };
      else {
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
  poll?: PollData | null;
  forumMeta?: ForumMeta | null;
  authorOverride?: AuthorOverride | null;
}): Message | null {
  if (!input.authorOverride && !canAccessChannel(input.authorId, input.channelId)) return null;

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

  let poll: PollData | null = null;
  if (input.poll && input.poll.question.trim() && Array.isArray(input.poll.options)) {
    const opts = input.poll.options
      .map((o) => o.text.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 10)
      .map((text) => ({ id: makeId("opt"), text, voterIds: [] }));
    if (opts.length >= 2) {
      poll = {
        question: input.poll.question.trim().slice(0, 200),
        options: opts,
        multiSelect: Boolean(input.poll.multiSelect),
        expiresAt:
          typeof input.poll.expiresAt === "number" && input.poll.expiresAt > Date.now()
            ? input.poll.expiresAt
            : null,
      };
    }
  }

  if (!content && attachments.length === 0 && !poll && !input.forumMeta?.title) return null;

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
    authorOverride: input.authorOverride || null,
    content,
    attachments,
    replyToId:
      input.replyToId && state.messages[input.replyToId]?.channelId === input.channelId
        ? input.replyToId
        : null,
    reactions: [],
    poll,
    forumMeta: input.forumMeta
      ? {
          title: input.forumMeta.title.trim().slice(0, 100),
          tags: (input.forumMeta.tags || []).slice(0, 5).map((t) => t.trim().slice(0, 20)).filter(Boolean),
          locked: Boolean(input.forumMeta.locked),
          archived: Boolean(input.forumMeta.archived),
        }
      : null,
    pinned: false,
    editedAt: null,
    createdAt: Date.now(),
  };

  // Prevent replies in locked forum posts
  if (msg.threadParentId) {
    const parent = state.messages[msg.threadParentId];
    if (parent?.forumMeta?.locked && !hasPermission(input.authorId, ch?.serverId || "", "manage_messages")) {
      return null;
    }
  }

  state.messages[msg.id] = msg;
  scheduleSave();
  return msg;
}

export function voteOnPoll(userId: string, messageId: string, optionId: string): Message | null {
  const msg = state.messages[messageId];
  if (!msg || !msg.poll || !canAccessChannel(userId, msg.channelId)) return null;
  if (msg.poll.expiresAt && msg.poll.expiresAt <= Date.now()) return null;

  const targetOpt = msg.poll.options.find((o) => o.id === optionId);
  if (!targetOpt) return null;

  const alreadyVoted = targetOpt.voterIds.includes(userId);
  if (!msg.poll.multiSelect) {
    for (const opt of msg.poll.options) {
      opt.voterIds = opt.voterIds.filter((id) => id !== userId);
    }
  }
  if (alreadyVoted) {
    targetOpt.voterIds = targetOpt.voterIds.filter((id) => id !== userId);
  } else {
    targetOpt.voterIds.push(userId);
  }
  scheduleSave();
  return msg;
}

export function updateForumMeta(
  userId: string,
  messageId: string,
  patch: { locked?: boolean; archived?: boolean; tags?: string[] },
): Message | null {
  const msg = state.messages[messageId];
  if (!msg || !msg.forumMeta) return null;
  const canMod =
    msg.authorId === userId || (msg.serverId ? hasPermission(userId, msg.serverId, "manage_messages") : false);
  if (!canMod) return null;
  if (typeof patch.locked === "boolean") msg.forumMeta.locked = patch.locked;
  if (typeof patch.archived === "boolean") msg.forumMeta.archived = patch.archived;
  if (Array.isArray(patch.tags)) {
    msg.forumMeta.tags = patch.tags.slice(0, 5).map((t) => t.trim().slice(0, 20)).filter(Boolean);
  }
  scheduleSave();
  return msg;
}

// ---------------------------------------------------------------- Scheduled Messages
export function scheduleMessage(input: {
  authorId: string;
  channelId: string;
  content: string;
  deliverAt: number;
}): ScheduledMessage | null {
  if (!canAccessChannel(input.authorId, input.channelId)) return null;
  const content = input.content.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!content) return null;
  const now = Date.now();
  if (!Number.isFinite(input.deliverAt) || input.deliverAt <= now + 1000) return null;
  const ch = state.channels[input.channelId];
  const entry: ScheduledMessage = {
    id: makeId("sch"),
    authorId: input.authorId,
    channelId: input.channelId,
    serverId: ch ? ch.serverId : null,
    content,
    deliverAt: input.deliverAt,
    createdAt: now,
  };
  state.scheduledMessages[entry.id] = entry;
  scheduleSave();
  return entry;
}

export function getUserScheduledMessages(userId: string): ScheduledMessage[] {
  return Object.values(state.scheduledMessages)
    .filter((s) => s.authorId === userId)
    .sort((a, b) => a.deliverAt - b.deliverAt);
}

export function deleteScheduledMessage(userId: string, id: string): ScheduledMessage | null {
  const entry = state.scheduledMessages[id];
  if (!entry || entry.authorId !== userId) return null;
  delete state.scheduledMessages[id];
  scheduleSave();
  return entry;
}

export function flushDueScheduledMessages(): Message[] {
  const now = Date.now();
  const delivered: Message[] = [];
  for (const entry of Object.values(state.scheduledMessages)) {
    if (entry.deliverAt <= now) {
      delete state.scheduledMessages[entry.id];
      const msg = createMessage({
        authorId: entry.authorId,
        channelId: entry.channelId,
        content: entry.content,
      });
      if (msg) delivered.push(msg);
    }
  }
  if (delivered.length > 0) scheduleSave();
  return delivered;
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
  const canDelete =
    msg.authorId === userId || (msg.serverId ? hasPermission(userId, msg.serverId, "manage_messages") : false);
  if (!canDelete) return null;
  delete state.messages[messageId];
  for (const [id, m] of Object.entries(state.messages)) {
    if (m.threadParentId === messageId) delete state.messages[id];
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

export function addCustomEmoji(name: string, symbol: string, serverId: string | null) {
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
    if (lower.startsWith("from:")) fromUser = token.slice(5).replace(/^@/, "").trim().toLowerCase();
    else if (lower.startsWith("in:")) channelName = token.slice(3).replace(/^#/, "").trim().toLowerCase();
    else if (lower.startsWith("has:")) has.add(lower.slice(4));
    else if (lower.startsWith("before:")) {
      const ts = Date.parse(token.slice(7));
      if (!Number.isNaN(ts)) before = ts;
    } else if (lower.startsWith("after:")) {
      const ts = Date.parse(token.slice(6));
      if (!Number.isNaN(ts)) after = ts;
    } else textParts.push(token.replace(/^"|"$/g, ""));
  }

  return { query: textParts.join(" ").trim().toLowerCase(), fromUser, channelId: channelName, has, before, after };
}

export function searchMessages(
  userId: string,
  rawQuery: string,
  scope: { serverId?: string; channelId?: string } = {},
) {
  const filters = parseSearchQuery(rawQuery);
  const blocked = new Set(getUser(userId)?.blockedUserIds || []);
  const results = [];

  for (const msg of Object.values(state.messages)) {
    if (!canAccessChannel(userId, msg.channelId)) continue;
    if (blocked.has(msg.authorId)) continue;
    if (scope.serverId && msg.serverId !== scope.serverId) continue;
    if (scope.channelId && msg.channelId !== scope.channelId) continue;

    const ch = state.channels[msg.channelId];
    const dm = state.dms[msg.channelId];
    const srv = msg.serverId ? state.servers[msg.serverId] : null;
    const author = state.users[msg.authorId];
    const channelName = ch ? ch.name : dm ? "Direct Message" : "chat";
    const serverName = srv ? srv.name : "Direct Messages";
    const authorName = msg.authorOverride?.name || author?.displayName || "Member";

    if (filters.channelId && !channelName.toLowerCase().includes(filters.channelId)) continue;
    if (filters.fromUser) {
      const uMatch =
        authorName.toLowerCase().includes(filters.fromUser) ||
        author?.username.toLowerCase().includes(filters.fromUser);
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
      if (filters.has.has("poll") && !msg.poll) continue;
      if (filters.has.has("reaction") && msg.reactions.length === 0) continue;
    }
    if (filters.query) {
      const textHit = msg.content.toLowerCase().includes(filters.query);
      const forumHit = msg.forumMeta?.title.toLowerCase().includes(filters.query);
      const pollHit = msg.poll?.question.toLowerCase().includes(filters.query);
      const attachHit = msg.attachments.some((a) => a.name.toLowerCase().includes(filters.query));
      if (!textHit && !forumHit && !pollHit && !attachHit) continue;
    }

    results.push({ ...msg, channelName, serverName, authorName });
  }

  return results.sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
}

export function getMentionsForUser(userId: string) {
  const user = getUser(userId);
  if (!user) return [];
  const blocked = new Set(user.blockedUserIds);
  const handle = user.username.toLowerCase();
  const display = user.displayName.toLowerCase();
  const out = [];

  for (const msg of Object.values(state.messages)) {
    if (!canAccessChannel(userId, msg.channelId)) continue;
    if (blocked.has(msg.authorId) || msg.authorId === userId) continue;
    const lower = msg.content.toLowerCase();
    const isMention =
      lower.includes(`@${handle}`) ||
      lower.includes(`@${display}`) ||
      lower.includes("@everyone") ||
      (msg.replyToId && state.messages[msg.replyToId]?.authorId === userId);
    if (!isMention) continue;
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
