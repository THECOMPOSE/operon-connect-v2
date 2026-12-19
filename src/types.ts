export type PresenceStatus = "online" | "idle" | "dnd" | "offline";
export type ChannelType = "text" | "voice" | "forum";
export type AppTheme =
  | "operon"
  | "obsidian"
  | "midnight"
  | "arctic"
  | "ocean"
  | "crimson"
  | "amoled"
  | "carbon"
  | "frost"
  | "compiwer"
  | "forest"
  | "dusk"
  | "daylight";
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
export type PlatformRole = "member" | "moderator" | "admin" | "owner";
export type RingtoneId = "signal" | "warm_bell" | "minimal_chime" | "soft_arpeggio";
export type FriendRequestStatus = "pending" | "accepted" | "declined";
export type NotificationKind =
  | "mention"
  | "friend_request"
  | "friend_accept"
  | "dm"
  | "quest"
  | "shop"
  | "gift"
  | "social"
  | "gaming"
  | "announcement"
  | "ticket"
  | "moderation"
  | "staff"
  | "system";
export type ShopCategory = "banner" | "frame" | "effect" | "badge" | "nameplate" | "theme";
export type QuestMetric = "messages_sent" | "friends_or_dm" | "profile_updated" | "social_post" | "daily_checkin";
export type ReportTargetType = "user" | "message" | "post";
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

export const PERMISSION_LABELS: Record<RolePermission, { label: string; desc: string }> = {
  manage_server: { label: "Manage Server", desc: "Edit name, banner, invite code, and discovery settings." },
  manage_channels: { label: "Manage Channels", desc: "Create and delete text, voice, and forum channels." },
  manage_roles: { label: "Manage Roles", desc: "Create, edit, delete roles and assign them to members." },
  manage_messages: { label: "Manage Messages", desc: "Delete any message and lock/archive forum threads." },
  pin_messages: { label: "Pin Messages", desc: "Pin and unpin messages inside channels." },
  create_polls: { label: "Create Polls", desc: "Post interactive polls in channels." },
  manage_webhooks: { label: "Webhooks & Commands", desc: "Create incoming webhooks and custom / commands." },
  mention_everyone: { label: "Mention @everyone", desc: "Notify everyone in a channel at once." },
  kick_members: { label: "Kick Members", desc: "Remove members from this server." },
};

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
    fontScale: number;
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
    noiseGateThreshold: number;
    defaultStreamQuality: "1080p60" | "1440p60" | "4k60";
  };
  notifications: {
    dmSounds: boolean;
    mentionSounds: boolean;
    messageSounds: boolean;
    voiceSounds: boolean;
    desktopNotifications: boolean;
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  };
  privacy: {
    dmPolicy: DmPolicy;
    showTyping: boolean;
    blurMedia: boolean;
  };
  startup: {
    playAnimation: boolean;
    playSound: boolean;
    ringtone: RingtoneId;
    ringtoneVolume: number;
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
  startup: {
    playAnimation: true,
    playSound: true,
    ringtone: "signal",
    ringtoneVolume: 65,
  },
  keybinds: { ...DEFAULT_KEYBINDS },
};

export interface CompiwerIdentity {
  provider: string;
  email: string;
  username: string;
}

export interface CompiwerDevice {
  id: string;
  name: string;
  platform: string;
  created_at: number;
  last_seen: number;
  current?: boolean;
}

export interface PasskeySummary {
  credentialId: string;
  userId: string;
  alg: number;
  signCount: number;
  label: string;
  transports: string[];
  createdAt: number;
  lastUsedAt: number | null;
}

export interface PendingLogin {
  loginId: string;
  url: string;
  provider: string;
  link: boolean;
  interval: number;
  expiresAt: number;
}

export type AuthSource = "compiwer" | "local" | "passkey";

export interface AuthStatusResponse {
  reachable: boolean;
  providers: string[];
  accountsUrl: string;
  signedIn: boolean;
  authSource?: AuthSource | null;
  user: { id: string; name: string; email: string; avatar: string } | null;
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  passkeys?: PasskeySummary[];
  pendingLogin: PendingLogin | null;
}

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
  platformRole: PlatformRole;
  emailVerified: boolean;
  coins: number;
  xp: number;
  level: number;
  ownedShopItemIds: string[];
  questProgress: Record<string, UserQuestState>;
  suspended: boolean;
  suspendedReason: string;
  createdAt: number;
}

export interface FriendEntry {
  id: string;
  requesterId: string;
  recipientId: string;
  status: FriendRequestStatus;
  createdAt: number;
  updatedAt: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  linkChannelId?: string | null;
  linkServerId?: string | null;
  read: boolean;
  createdAt: number;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: ShopCategory;
  priceCoins: number;
  previewValue: string;
  accentColor: string;
  collection?: string;
  limited?: boolean;
  available: boolean;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  rewardXp: number;
  rewardCoins: number;
  cadence?: "daily" | "weekly" | "milestone";
}

export interface UserQuestState {
  progress: number;
  claimed: boolean;
  claimedAt: number | null;
}

export interface ModeratorApplication {
  id: string;
  userId: string;
  motivation: string;
  experience: string;
  availability: string;
  status: "pending" | "approved" | "rejected";
  reviewerId: string | null;
  reviewNote: string;
  createdAt: number;
  reviewedAt: number | null;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string | null;
  channelId: string | null;
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  reviewerId: string | null;
  resolutionNote: string;
  createdAt: number;
  resolvedAt: number | null;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: number;
}

export interface BackendStatusInfo {
  mode: "supabase" | "local-persistent";
  supabaseConfigured: boolean;
  ownerEnvConfigured: boolean;
  ownerClaimed: boolean;
  schemaPath: string;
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

export interface SearchResult extends Message {
  channelName: string;
  serverName: string;
  authorName: string;
}

export interface MentionItem extends Message {
  channelName: string;
  serverName: string;
}

export interface BookmarkedMessage extends Message {
  channelName: string;
  serverName: string;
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
  name: string;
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

export interface PublicServer extends Server {
  memberCount: number;
}

export interface DirectMessageChannel {
  id: string;
  participantIds: string[];
  name: string;
  isGroup?: boolean;
  ownerId?: string | null;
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

export interface FreeBanner {
  id: string;
  name: string;
  url: string;
}

export interface BootstrapResponse {
  me: UserProfile;
  authSource: AuthSource;
  users: UserProfile[];
  servers: Server[];
  channels: Channel[];
  dms: DirectMessageChannel[];
  emojis: CustomEmoji[];
  freeBanners: FreeBanner[];
  discoveryCategories: string[];
  defaultForumTags: string[];
  allPermissions: RolePermission[];
  bookmarks: BookmarkedMessage[];
  scheduledMessages: ScheduledMessage[];
  passkeys: PasskeySummary[];
  onlineUserIds: string[];
  voiceParticipants: VoiceParticipant[];
  friends: FriendEntry[];
  notifications: NotificationItem[];
  shopItems: ShopItem[];
  quests: QuestDef[];
  myApplications: ModeratorApplication[];
  backendStatus: BackendStatusInfo;
  // V3 Bootstrap Fields
  announcements?: PlatformAnnouncement[];
  platformConfig?: PlatformConfig;
  dailyClaim?: { lastClaimDate: string; streak: number; canClaimToday: boolean };
  followingIds?: string[];
  savedPostIds?: string[];
  userExtras?: UserV3Extras;
}

export interface UserV3Extras {
  favoriteGames: string[];
  gamingStatus: string;
  robloxUrl: string;
  profileMusicTitle: string;
  customProfileSlug: string;
  creatorVerified: boolean;
  creatorApplied: boolean;
  customAccent: string;
  customBg: string;
  animationIntensity: "full" | "subtle" | "none";
}

export interface SocialComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: number;
}

export interface SocialPost {
  id: string;
  authorId: string;
  content: string;
  images: string[];
  hashtags: string[];
  visibility: "public" | "followers" | "community";
  communityId: string | null;
  likes: string[];
  comments: SocialComment[];
  scheduledFor: number | null;
  createdAt: number;
}

export interface LfgListing {
  id: string;
  creatorId: string;
  gameTitle: string;
  region: string;
  mode: string;
  summary: string;
  slotsTotal: number;
  memberIds: string[];
  startsAt: number | null;
  createdAt: number;
}

export interface PurchaseRecord {
  id: string;
  buyerId: string;
  recipientId: string;
  itemId: string;
  itemName: string;
  priceCoins: number;
  isGift: boolean;
  createdAt: number;
}

export interface LabFeature {
  id: string;
  title: string;
  description: string;
  stage: "prototype" | "beta" | "release-candidate";
  enabledByDefault: boolean;
}

export interface LabSuggestion {
  id: string;
  authorId: string;
  title: string;
  details: string;
  status: "open" | "planned" | "shipped";
  createdAt: number;
}

export interface BugReport {
  id: string;
  authorId: string;
  title: string;
  steps: string;
  severity: "low" | "medium" | "high";
  status: "open" | "triaged" | "resolved";
  createdAt: number;
}

export interface SupportTicketReply {
  id: string;
  authorId: string;
  isStaff: boolean;
  message: string;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: "account" | "billing" | "safety" | "bug" | "other";
  status: "open" | "in_progress" | "resolved" | "closed";
  assignedToId: string | null;
  replies: SupportTicketReply[];
  createdAt: number;
  updatedAt: number;
}

export interface PlatformAnnouncement {
  id: string;
  authorId: string;
  title: string;
  body: string;
  severity: "info" | "update" | "maintenance";
  createdAt: number;
}

export interface PlatformConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  featureFlags: Record<string, boolean>;
}

export interface ServerErrorLog {
  id: string;
  route: string;
  message: string;
  createdAt: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  username: string;
  avatar: string;
  xp: number;
  level: number;
  streak: number;
  platformRole: PlatformRole;
}

