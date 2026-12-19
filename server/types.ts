export type PresenceStatus = "online" | "idle" | "dnd" | "offline";
export type ChannelType = "text" | "voice" | "forum";
export type AppTheme = "obsidian" | "midnight" | "forest" | "dusk" | "daylight";
export type AvatarFrame =
  | "none"
  | "cobalt"
  | "copper"
  | "forest"
  | "aurora"
  | "monolith"
  | "rose"
  | "amber"
  | "prism"
  | "obsidian";
export type NameFont = "sans" | "mono" | "serif" | "display";
export type ProfileEffect = "none" | "aurora" | "starlight" | "sheen" | "ember";
export type ChatDensity = "cozy" | "compact" | "spacious";
export type DmPolicy = "everyone" | "members" | "closed";
export type RolePermission =
  | "manage_server"
  | "manage_channels"
  | "manage_roles"
  | "manage_messages"
  | "pin_messages"
  | "create_polls"
  | "manage_webhooks"
  | "mention_everyone"
  | "kick_members";

export const ALL_PERMISSIONS: RolePermission[] = [
  "manage_server",
  "manage_channels",
  "manage_roles",
  "manage_messages",
  "pin_messages",
  "create_polls",
  "manage_webhooks",
  "mention_everyone",
  "kick_members",
];

export interface ProfileBadge {
  id: string;
  label: string;
  symbol: string;
  color: string;
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
}

export interface ServerProfileOverride {
  nickname?: string;
  avatar?: string;
  banner?: string;
  bio?: string;
  avatarFrame?: AvatarFrame;
  themeAccent?: string;
}

export interface KeybindMap {
  quickSwitcher: string;
  search: string;
  toggleMute: string;
  toggleDeafen: string;
  openSettings: string;
  openBookmarks: string;
  closeModal: string;
}

export interface UserSettings {
  accessibility: {
    fontScale: number; // 12..18
    density: ChatDensity;
    reducedMotion: boolean;
    highContrast: boolean;
    alwaysUnderlineLinks: boolean;
  };
  audioVideo: {
    micDeviceId: string;
    speakerDeviceId: string;
    cameraDeviceId: string;
    noiseSuppression: boolean;
    echoCancellation: boolean;
    noiseGateThreshold: number; // 4..60
    defaultStreamQuality: "1080p60" | "1440p60" | "4k60";
  };
  notifications: {
    dmSounds: boolean;
    mentionSounds: boolean;
    messageSounds: boolean;
    voiceSounds: boolean;
    desktopNotifications: boolean;
    quietHoursEnabled: boolean;
    quietHoursStart: string; // "22:00"
    quietHoursEnd: string; // "08:00"
  };
  privacy: {
    dmPolicy: DmPolicy;
    showTyping: boolean;
    blurMedia: boolean;
  };
  keybinds: KeybindMap;
}

export const DEFAULT_KEYBINDS: KeybindMap = {
  quickSwitcher: "Ctrl+K",
  search: "Ctrl+F",
  toggleMute: "Ctrl+M",
  toggleDeafen: "Ctrl+Shift+D",
  openSettings: "Ctrl+,",
  openBookmarks: "Ctrl+B",
  closeModal: "Escape",
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  accessibility: {
    fontScale: 14,
    density: "cozy",
    reducedMotion: false,
    highContrast: false,
    alwaysUnderlineLinks: false,
  },
  audioVideo: {
    micDeviceId: "",
    speakerDeviceId: "",
    cameraDeviceId: "",
    noiseSuppression: true,
    echoCancellation: true,
    noiseGateThreshold: 14,
    defaultStreamQuality: "4k60",
  },
  notifications: {
    dmSounds: true,
    mentionSounds: true,
    messageSounds: false,
    voiceSounds: true,
    desktopNotifications: false,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "08:00",
  },
  privacy: {
    dmPolicy: "everyone",
    showTyping: true,
    blurMedia: false,
  },
  keybinds: { ...DEFAULT_KEYBINDS },
};

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatar: string;
  banner: string;
  bio: string;
  pronouns: string;
  statusText: string;
  statusEmoji: string;
  status: PresenceStatus;
  themePrimary: string;
  themeAccent: string;
  avatarFrame: AvatarFrame;
  appTheme: AppTheme;
  tag: string;
  nameGradientFrom: string;
  nameGradientTo: string;
  nameGradientVia: string;
  nameFont: NameFont;
  profileEffect: ProfileEffect;
  badges: ProfileBadge[];
  socialLinks: SocialLink[];
  showcaseNote: string;
  nicknames: Record<string, string>;
  serverProfiles: Record<string, ServerProfileOverride>;
  bookmarks: string[];
  blockedUserIds: string[];
  settings: UserSettings;
  authSource?: "compiwer" | "local";
  createdAt: number;
}

export interface LocalAccountRecord {
  username: string; // normalized lowercase
  userId: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

export interface PasskeyRecord {
  credentialId: string; // base64url
  userId: string;
  publicKeySpki: string; // base64 DER SPKI
  alg: number; // -7 ES256, -257 RS256
  signCount: number;
  label: string;
  transports: string[];
  createdAt: number;
  lastUsedAt: number | null;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  kind: "image" | "video" | "audio" | "file";
}

export interface Reaction {
  emoji: string;
  users: string[];
  superCount: number;
}

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
  multiSelect: boolean;
  expiresAt: number | null;
}

export interface AuthorOverride {
  name: string;
  avatar?: string;
  isBot: boolean;
}

export interface ForumMeta {
  title: string;
  tags: string[];
  locked: boolean;
  archived: boolean;
}

export interface Message {
  id: string;
  channelId: string;
  serverId: string | null;
  threadParentId: string | null;
  authorId: string;
  authorOverride?: AuthorOverride | null;
  content: string;
  attachments: Attachment[];
  replyToId: string | null;
  reactions: Reaction[];
  poll?: PollData | null;
  forumMeta?: ForumMeta | null;
  pinned: boolean;
  editedAt: number | null;
  createdAt: number;
}

export interface ScheduledMessage {
  id: string;
  authorId: string;
  channelId: string;
  serverId: string | null;
  content: string;
  deliverAt: number;
  createdAt: number;
}

export interface Channel {
  id: string;
  serverId: string;
  name: string;
  topic: string;
  type: ChannelType;
  category: string;
  bitrateKbps: number;
  forumTags?: string[];
  position: number;
  createdAt: number;
}

export interface Role {
  id: string;
  name: string;
  color: string;
  position: number;
  permissions: RolePermission[];
}

export interface CustomCommand {
  id: string;
  name: string; // without leading slash
  description: string;
  response: string;
  createdBy: string;
}

export interface WebhookConfig {
  id: string;
  name: string;
  channelId: string;
  serverId: string;
  avatar: string;
  tokenHash: string;
  createdBy: string;
  createdAt: number;
}

export interface CustomEmoji {
  id: string;
  name: string;
  symbol: string;
  serverId: string | null;
}

export interface Server {
  id: string;
  name: string;
  description: string;
  icon: string;
  banner: string;
  ownerId: string;
  inviteCode: string;
  isPublic: boolean;
  discoveryCategory: string;
  boostLevel: number;
  boostCount: number;
  roles: Role[];
  customCommands: CustomCommand[];
  webhooks: WebhookConfig[];
  memberIds: string[];
  memberRoles: Record<string, string[]>;
  createdAt: number;
}

export interface DirectMessageChannel {
  id: string;
  participantIds: string[];
  name: string;
  createdAt: number;
}

export interface VoiceParticipant {
  userId: string;
  channelId: string;
  serverId: string;
  muted: boolean;
  deafened: boolean;
  screenSharing: boolean;
  streamQuality: "1080p60" | "1440p60" | "4k60";
  cameraOn: boolean;
  joinedAt: number;
}

export interface PersistedState {
  users: Record<string, UserProfile>;
  localAccounts: Record<string, LocalAccountRecord>;
  passkeys: Record<string, PasskeyRecord>;
  servers: Record<string, Server>;
  channels: Record<string, Channel>;
  dms: Record<string, DirectMessageChannel>;
  messages: Record<string, Message>;
  scheduledMessages: Record<string, ScheduledMessage>;
  emojis: CustomEmoji[];
  uploads: Record<
    string,
    {
      id: string;
      diskName: string;
      name: string;
      mimeType: string;
      size: number;
      kind: Attachment["kind"];
      uploaderId: string;
    }
  >;
}
