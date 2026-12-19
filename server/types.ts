export type PresenceStatus = "online" | "idle" | "dnd" | "offline";
export type ChannelType = "text" | "voice";
export type AppTheme = "obsidian" | "midnight" | "forest" | "dusk" | "daylight";
export type AvatarFrame = "none" | "cobalt" | "copper" | "forest" | "aurora" | "monolith";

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
  nicknames: Record<string, string>;
  createdAt: number;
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

export interface Message {
  id: string;
  channelId: string;
  serverId: string | null; // null for DMs
  threadParentId: string | null;
  authorId: string;
  content: string;
  attachments: Attachment[];
  replyToId: string | null;
  reactions: Reaction[];
  pinned: boolean;
  editedAt: number | null;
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
  position: number;
  createdAt: number;
}

export interface Role {
  id: string;
  name: string;
  color: string;
  position: number;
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
  boostLevel: number; // Always 3 (free for everyone!)
  boostCount: number;
  roles: Role[];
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
  servers: Record<string, Server>;
  channels: Record<string, Channel>;
  dms: Record<string, DirectMessageChannel>;
  messages: Record<string, Message>;
  emojis: CustomEmoji[];
  uploads: Record<string, { id: string; diskName: string; name: string; mimeType: string; size: number; kind: Attachment["kind"]; uploaderId: string }>;
}

export interface PublicSnapshot {
  me: UserProfile;
  users: UserProfile[];
  servers: Server[];
  channels: Channel[];
  dms: DirectMessageChannel[];
  emojis: CustomEmoji[];
  onlineUserIds: string[];
  voiceParticipants: VoiceParticipant[];
}
