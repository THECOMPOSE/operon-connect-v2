import crypto from "node:crypto";
import {
  computeLevel,
  createNotification,
  getInternalState,
  isStaffRole,
  logAudit,
  recordQuestEvent,
  triggerPersist,
} from "./store.ts";
import type {
  BugReport,
  LabSuggestion,
  LfgListing,
  PlatformAnnouncement,
  PlatformConfig,
  PurchaseRecord,
  SocialPost,
  SupportTicket,
  UserV3Extras,
} from "./types.ts";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayKey(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function safeHttpsUrl(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:") return parsed.toString().slice(0, 300);
  } catch {
    return "";
  }
  return "";
}

function safeAssetUrl(value: unknown): string {
  const s = String(value ?? "").trim();
  if (!s) return "";
  if (s.startsWith("/api/uploads/") || s.startsWith("/src/assets/images/")) {
    return s.slice(0, 300);
  }
  return safeHttpsUrl(s);
}

function defaultExtras(): UserV3Extras {
  return {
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
  };
}

export function getUserExtras(userId: string): UserV3Extras {
  const st = getInternalState();
  const cur = st.userExtras[userId];
  return cur ? { ...defaultExtras(), ...cur } : defaultExtras();
}

export function updateUserExtras(userId: string, patch: Partial<UserV3Extras>): UserV3Extras {
  const st = getInternalState();
  const cur = getUserExtras(userId);
  const next: UserV3Extras = {
    favoriteGames: Array.isArray(patch.favoriteGames)
      ? patch.favoriteGames.map((g) => String(g).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : cur.favoriteGames,
    gamingStatus:
      typeof patch.gamingStatus === "string"
        ? patch.gamingStatus.trim().slice(0, 80)
        : cur.gamingStatus,
    robloxUrl:
      typeof patch.robloxUrl === "string"
        ? safeHttpsUrl(patch.robloxUrl)
        : cur.robloxUrl,
    profileMusicTitle:
      typeof patch.profileMusicTitle === "string"
        ? patch.profileMusicTitle.trim().slice(0, 80)
        : cur.profileMusicTitle,
    customProfileSlug:
      typeof patch.customProfileSlug === "string"
        ? patch.customProfileSlug.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32)
        : cur.customProfileSlug,
    creatorVerified: cur.creatorVerified,
    creatorApplied: cur.creatorApplied,
    customAccent:
      typeof patch.customAccent === "string" && /^#[0-9a-fA-F]{6}$/.test(patch.customAccent)
        ? patch.customAccent
        : patch.customAccent === ""
          ? ""
          : cur.customAccent,
    customBg:
      typeof patch.customBg === "string" && /^#[0-9a-fA-F]{6}$/.test(patch.customBg)
        ? patch.customBg
        : patch.customBg === ""
          ? ""
          : cur.customBg,
    animationIntensity:
      patch.animationIntensity === "full" ||
      patch.animationIntensity === "subtle" ||
      patch.animationIntensity === "none"
        ? patch.animationIntensity
        : cur.animationIntensity,
  };
  st.userExtras[userId] = next;
  triggerPersist();
  return next;
}

// ── Daily Reward & Streak ────────────────────────────────────────────────────

export function getDailyClaimStatus(userId: string) {
  const st = getInternalState();
  const entry = st.dailyClaims[userId];
  const today = todayKey();
  if (!entry) return { lastClaimDate: "", streak: 0, canClaimToday: true };
  const streakAlive = entry.lastClaimDate === today || entry.lastClaimDate === yesterdayKey();
  return {
    lastClaimDate: entry.lastClaimDate,
    streak: streakAlive ? entry.streak : 0,
    canClaimToday: entry.lastClaimDate !== today,
  };
}

export function claimDailyReward(userId: string) {
  const st = getInternalState();
  const user = st.users[userId];
  if (!user) return { ok: false as const, error: "User not found." };
  const today = todayKey();
  const cur = st.dailyClaims[userId];
  if (cur && cur.lastClaimDate === today) {
    return { ok: false as const, error: "Daily reward already claimed today." };
  }
  const streak = cur && cur.lastClaimDate === yesterdayKey() ? cur.streak + 1 : 1;
  const bonusCoins = Math.min(100, (streak - 1) * 10);
  const coinsAwarded = 50 + bonusCoins;
  const xpAwarded = 40;
  st.dailyClaims[userId] = { lastClaimDate: today, streak };
  user.coins = (user.coins || 0) + coinsAwarded;
  user.xp = (user.xp || 0) + xpAwarded;
  user.level = computeLevel(user.xp);
  recordQuestEvent(userId, "daily_checkin");
  triggerPersist();
  return {
    ok: true as const,
    coinsAwarded,
    xpAwarded,
    streak,
    user,
  };
}

// ── Shop 2.0: Gifting & Purchase History ─────────────────────────────────────

export function giftShopItem(buyerId: string, recipientId: string, itemId: string) {
  const st = getInternalState();
  const buyer = st.users[buyerId];
  const recipient = st.users[recipientId];
  if (!buyer || !recipient) return { ok: false as const, error: "Account not found." };
  if (buyerId === recipientId) return { ok: false as const, error: "Pick a different recipient to gift." };
  const item = st.shopItems.find((i) => i.id === itemId && i.available);
  if (!item) return { ok: false as const, error: "Shop item not found." };
  const owned = new Set(recipient.ownedShopItemIds || []);
  if (owned.has(item.id)) {
    return { ok: false as const, error: `${recipient.displayName} already owns this item.` };
  }
  if ((buyer.coins || 0) < item.priceCoins) {
    return { ok: false as const, error: "Insufficient coins for this gift." };
  }
  buyer.coins -= item.priceCoins;
  recipient.ownedShopItemIds = [...owned, item.id];
  const rec: PurchaseRecord = {
    id: `pur-${crypto.randomBytes(6).toString("hex")}`,
    buyerId,
    recipientId,
    itemId: item.id,
    itemName: item.name,
    priceCoins: item.priceCoins,
    isGift: true,
    createdAt: Date.now(),
  };
  st.purchaseHistory.unshift(rec);
  st.purchaseHistory = st.purchaseHistory.slice(0, 500);
  const notif = createNotification({
    userId: recipientId,
    kind: "gift",
    title: "You received a cosmetic gift",
    body: `${buyer.displayName} gifted you ${item.name}.`,
  });
  triggerPersist();
  return { ok: true as const, buyer, recipient, record: rec, notification: notif };
}

export function getUserPurchaseHistory(userId: string): PurchaseRecord[] {
  const st = getInternalState();
  return st.purchaseHistory.filter((p) => p.buyerId === userId || p.recipientId === userId).slice(0, 50);
}

// ── Leaderboard (real data only) ─────────────────────────────────────────────

export function getLeaderboard(limit = 25) {
  const st = getInternalState();
  return Object.values(st.users)
    .filter((u) => !u.suspended)
    .map((u) => ({
      userId: u.id,
      displayName: u.displayName,
      username: u.username,
      avatar: u.avatar,
      xp: u.xp || 0,
      level: u.level || computeLevel(u.xp || 0),
      streak: getDailyClaimStatus(u.id).streak,
      platformRole: u.platformRole || "member",
    }))
    .sort((a, b) => b.xp - a.xp || b.streak - a.streak)
    .slice(0, limit);
}

// ── OPERON Social ────────────────────────────────────────────────────────────

export function listSocialPosts(viewerId: string, mode: "all" | "following" | "trending" | "saved" = "all") {
  const st = getInternalState();
  const now = Date.now();
  const following = new Set(st.follows[viewerId] || []);
  const saved = new Set(st.savedPostIds[viewerId] || []);
  let posts = Object.values(st.socialPosts).filter((p) => {
    if (p.scheduledFor && p.scheduledFor > now && p.authorId !== viewerId) return false;
    if (p.visibility === "followers" && p.authorId !== viewerId && !following.has(p.authorId)) return false;
    return true;
  });
  if (mode === "following") {
    posts = posts.filter((p) => p.authorId === viewerId || following.has(p.authorId));
  } else if (mode === "saved") {
    posts = posts.filter((p) => saved.has(p.id));
  }
  if (mode === "trending") {
    posts.sort((a, b) => b.likes.length * 2 + b.comments.length - (a.likes.length * 2 + a.comments.length) || b.createdAt - a.createdAt);
  } else {
    posts.sort((a, b) => b.createdAt - a.createdAt);
  }
  return posts.slice(0, 80);
}

export function createSocialPost(input: {
  authorId: string;
  content: string;
  images?: string[];
  visibility?: "public" | "followers" | "community";
  communityId?: string | null;
  scheduledFor?: number | null;
}) {
  const st = getInternalState();
  const content = String(input.content || "").trim().slice(0, 1500);
  if (!content) return { ok: false as const, error: "Post content cannot be empty." };
  const hashtags = Array.from(
    new Set(
      (content.match(/#[a-zA-Z0-9_]{2,24}/g) || []).map((t) => t.toLowerCase()),
    ),
  ).slice(0, 8);
  const images = Array.isArray(input.images)
    ? input.images.map(safeAssetUrl).filter(Boolean).slice(0, 4)
    : [];
  const post: SocialPost = {
    id: `post-${crypto.randomBytes(6).toString("hex")}`,
    authorId: input.authorId,
    content,
    images,
    hashtags,
    visibility:
      input.visibility === "followers" || input.visibility === "community"
        ? input.visibility
        : "public",
    communityId: input.communityId || null,
    likes: [],
    comments: [],
    scheduledFor:
      typeof input.scheduledFor === "number" && input.scheduledFor > Date.now()
        ? input.scheduledFor
        : null,
    createdAt: Date.now(),
  };
  st.socialPosts[post.id] = post;
  recordQuestEvent(input.authorId, "social_post");
  triggerPersist();
  return { ok: true as const, post };
}

export function deleteSocialPost(userId: string, postId: string) {
  const st = getInternalState();
  const post = st.socialPosts[postId];
  const actor = st.users[userId];
  if (!post || !actor) return false;
  if (post.authorId !== userId && !isStaffRole(actor.platformRole)) return false;
  delete st.socialPosts[postId];
  triggerPersist();
  return true;
}

export function toggleLikePost(userId: string, postId: string) {
  const st = getInternalState();
  const post = st.socialPosts[postId];
  if (!post) return null;
  const idx = post.likes.indexOf(userId);
  if (idx >= 0) post.likes.splice(idx, 1);
  else post.likes.push(userId);
  triggerPersist();
  return post;
}

export function toggleSavePost(userId: string, postId: string) {
  const st = getInternalState();
  if (!st.socialPosts[postId]) return null;
  const list = st.savedPostIds[userId] || [];
  const idx = list.indexOf(postId);
  if (idx >= 0) list.splice(idx, 1);
  else list.unshift(postId);
  st.savedPostIds[userId] = list.slice(0, 200);
  triggerPersist();
  return st.savedPostIds[userId];
}

export function addPostComment(userId: string, postId: string, rawContent: string) {
  const st = getInternalState();
  const post = st.socialPosts[postId];
  if (!post) return { ok: false as const, error: "Post not found." };
  const content = String(rawContent || "").trim().slice(0, 500);
  if (!content) return { ok: false as const, error: "Comment cannot be empty." };
  const comment = {
    id: `cmt-${crypto.randomBytes(5).toString("hex")}`,
    authorId: userId,
    content,
    createdAt: Date.now(),
  };
  post.comments.push(comment);
  triggerPersist();
  return { ok: true as const, post, comment };
}

export function toggleFollow(userId: string, targetUserId: string) {
  const st = getInternalState();
  if (userId === targetUserId || !st.users[targetUserId]) {
    return { ok: false as const, error: "Invalid user." };
  }
  const list = st.follows[userId] || [];
  const idx = list.indexOf(targetUserId);
  let following = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(targetUserId);
    following = true;
  }
  st.follows[userId] = list;
  triggerPersist();
  return { ok: true as const, following, followingIds: list };
}

export function getFollowingIds(userId: string): string[] {
  return [...(getInternalState().follows[userId] || [])];
}

export function getSavedPostIds(userId: string): string[] {
  return [...(getInternalState().savedPostIds[userId] || [])];
}

// ── Gaming LFG ───────────────────────────────────────────────────────────────

export function listLfgListings(): LfgListing[] {
  return Object.values(getInternalState().lfgListings).sort((a, b) => b.createdAt - a.createdAt);
}

export function createLfgListing(input: {
  creatorId: string;
  gameTitle: string;
  region?: string;
  mode?: string;
  summary: string;
  slotsTotal?: number;
}) {
  const st = getInternalState();
  const gameTitle = String(input.gameTitle || "").trim().slice(0, 60);
  const summary = String(input.summary || "").trim().slice(0, 240);
  if (!gameTitle || !summary) {
    return { ok: false as const, error: "Game title and summary are required." };
  }
  const slots = Math.min(16, Math.max(2, Number(input.slotsTotal) || 4));
  const listing: LfgListing = {
    id: `lfg-${crypto.randomBytes(5).toString("hex")}`,
    creatorId: input.creatorId,
    gameTitle,
    region: String(input.region || "Global").trim().slice(0, 24),
    mode: String(input.mode || "Casual").trim().slice(0, 32),
    summary,
    slotsTotal: slots,
    memberIds: [input.creatorId],
    startsAt: null,
    createdAt: Date.now(),
  };
  st.lfgListings[listing.id] = listing;
  triggerPersist();
  return { ok: true as const, listing };
}

export function toggleJoinLfg(userId: string, listingId: string) {
  const st = getInternalState();
  const l = st.lfgListings[listingId];
  if (!l) return { ok: false as const, error: "Listing not found." };
  const idx = l.memberIds.indexOf(userId);
  if (idx >= 0) {
    if (l.creatorId === userId) {
      return { ok: false as const, error: "Creators cannot leave their own listing. Delete it instead." };
    }
    l.memberIds.splice(idx, 1);
  } else {
    if (l.memberIds.length >= l.slotsTotal) {
      return { ok: false as const, error: "This squad is already full." };
    }
    l.memberIds.push(userId);
  }
  triggerPersist();
  return { ok: true as const, listing: l };
}

export function deleteLfgListing(userId: string, listingId: string) {
  const st = getInternalState();
  const l = st.lfgListings[listingId];
  const actor = st.users[userId];
  if (!l || !actor) return false;
  if (l.creatorId !== userId && !isStaffRole(actor.platformRole)) return false;
  delete st.lfgListings[listingId];
  triggerPersist();
  return true;
}

// ── OPERON Labs ──────────────────────────────────────────────────────────────

export function getLabsSnapshot(userId: string) {
  const st = getInternalState();
  return {
    features: st.labFeatures.map((f) => ({
      ...f,
      votes: (st.labVotes[f.id] || []).length,
      hasVoted: (st.labVotes[f.id] || []).includes(userId),
      enrolled: (st.labEnrolled[userId] || []).includes(f.id) || f.enabledByDefault,
    })),
    suggestions: st.labSuggestions.slice(0, 40),
    bugs: st.bugReports.slice(0, 40),
  };
}

export function toggleLabEnrollment(userId: string, featureId: string) {
  const st = getInternalState();
  if (!st.labFeatures.some((f) => f.id === featureId)) return null;
  const list = st.labEnrolled[userId] || [];
  const idx = list.indexOf(featureId);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(featureId);
  st.labEnrolled[userId] = list;
  triggerPersist();
  return getLabsSnapshot(userId);
}

export function toggleLabVote(userId: string, featureId: string) {
  const st = getInternalState();
  if (!st.labFeatures.some((f) => f.id === featureId)) return null;
  const votes = st.labVotes[featureId] || [];
  const idx = votes.indexOf(userId);
  if (idx >= 0) votes.splice(idx, 1);
  else votes.push(userId);
  st.labVotes[featureId] = votes;
  triggerPersist();
  return getLabsSnapshot(userId);
}

export function submitLabSuggestion(userId: string, title: string, details: string) {
  const st = getInternalState();
  const cleanTitle = String(title || "").trim().slice(0, 80);
  const cleanDetails = String(details || "").trim().slice(0, 600);
  if (!cleanTitle || !cleanDetails) return { ok: false as const, error: "Title and details required." };
  const s: LabSuggestion = {
    id: `sug-${crypto.randomBytes(5).toString("hex")}`,
    authorId: userId,
    title: cleanTitle,
    details: cleanDetails,
    status: "open",
    createdAt: Date.now(),
  };
  st.labSuggestions.unshift(s);
  triggerPersist();
  return { ok: true as const, suggestion: s };
}

export function submitBugReport(
  userId: string,
  title: string,
  steps: string,
  severity: "low" | "medium" | "high",
) {
  const st = getInternalState();
  const cleanTitle = String(title || "").trim().slice(0, 80);
  const cleanSteps = String(steps || "").trim().slice(0, 800);
  if (!cleanTitle || !cleanSteps) return { ok: false as const, error: "Title and reproduction steps required." };
  const b: BugReport = {
    id: `bug-${crypto.randomBytes(5).toString("hex")}`,
    authorId: userId,
    title: cleanTitle,
    steps: cleanSteps,
    severity: severity === "high" || severity === "medium" ? severity : "low",
    status: "open",
    createdAt: Date.now(),
  };
  st.bugReports.unshift(b);
  triggerPersist();
  return { ok: true as const, bug: b };
}

// ── Creator Dashboard ────────────────────────────────────────────────────────

export function getCreatorStats(userId: string) {
  const st = getInternalState();
  const myPosts = Object.values(st.socialPosts).filter((p) => p.authorId === userId);
  const totalLikes = myPosts.reduce((s, p) => s + p.likes.length, 0);
  const totalComments = myPosts.reduce((s, p) => s + p.comments.length, 0);
  const followers = Object.values(st.follows).filter((arr) => arr.includes(userId)).length;
  const scheduled = myPosts.filter((p) => p.scheduledFor && p.scheduledFor > Date.now());
  return {
    totalPosts: myPosts.length,
    totalLikes,
    totalComments,
    followers,
    scheduledPosts: scheduled,
    extras: getUserExtras(userId),
  };
}

export function applyForCreatorVerification(userId: string) {
  const st = getInternalState();
  const cur = getUserExtras(userId);
  cur.creatorApplied = true;
  st.userExtras[userId] = cur;
  triggerPersist();
  return cur;
}

// ── Support Tickets ──────────────────────────────────────────────────────────

export function listSupportTickets(userId: string): SupportTicket[] {
  const st = getInternalState();
  const actor = st.users[userId];
  const all = Object.values(st.supportTickets);
  const filtered = actor && isStaffRole(actor.platformRole)
    ? all
    : all.filter((t) => t.userId === userId);
  return filtered.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function createSupportTicket(
  userId: string,
  subject: string,
  category: SupportTicket["category"],
  message: string,
) {
  const st = getInternalState();
  const cleanSub = String(subject || "").trim().slice(0, 100);
  const cleanMsg = String(message || "").trim().slice(0, 1200);
  if (!cleanSub || !cleanMsg) return { ok: false as const, error: "Subject and message are required." };
  const now = Date.now();
  const ticket: SupportTicket = {
    id: `tkt-${crypto.randomBytes(5).toString("hex")}`,
    userId,
    subject: cleanSub,
    category: ["account", "billing", "safety", "bug", "other"].includes(category) ? category : "other",
    status: "open",
    assignedToId: null,
    replies: [
      {
        id: `tr-${crypto.randomBytes(4).toString("hex")}`,
        authorId: userId,
        isStaff: false,
        message: cleanMsg,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  st.supportTickets[ticket.id] = ticket;
  triggerPersist();
  return { ok: true as const, ticket };
}

export function replySupportTicket(userId: string, ticketId: string, rawMsg: string) {
  const st = getInternalState();
  const ticket = st.supportTickets[ticketId];
  const actor = st.users[userId];
  if (!ticket || !actor) return { ok: false as const, error: "Ticket not found." };
  const staff = isStaffRole(actor.platformRole);
  if (ticket.userId !== userId && !staff) {
    return { ok: false as const, error: "Not authorized for this ticket." };
  }
  const message = String(rawMsg || "").trim().slice(0, 1200);
  if (!message) return { ok: false as const, error: "Message cannot be empty." };
  const reply = {
    id: `tr-${crypto.randomBytes(4).toString("hex")}`,
    authorId: userId,
    isStaff: staff,
    message,
    createdAt: Date.now(),
  };
  ticket.replies.push(reply);
  ticket.updatedAt = Date.now();
  if (staff && ticket.status === "open") ticket.status = "in_progress";
  triggerPersist();
  return { ok: true as const, ticket };
}

export function updateTicketStatus(
  staffId: string,
  ticketId: string,
  status: SupportTicket["status"],
) {
  const st = getInternalState();
  const actor = st.users[staffId];
  const ticket = st.supportTickets[ticketId];
  if (!actor || !isStaffRole(actor.platformRole) || !ticket) return null;
  if (!["open", "in_progress", "resolved", "closed"].includes(status)) return null;
  ticket.status = status;
  ticket.assignedToId = ticket.assignedToId || staffId;
  ticket.updatedAt = Date.now();
  logAudit({
    actorId: staffId,
    action: "ticket.status",
    targetType: "ticket",
    targetId: ticketId,
    summary: `Set ticket "${ticket.subject}" status to ${status}`,
  });
  triggerPersist();
  return ticket;
}

// ── Owner Announcements, Config & Error Logs ─────────────────────────────────

export function listAnnouncements(): PlatformAnnouncement[] {
  return getInternalState().announcements.slice(0, 20);
}

export function createAnnouncement(
  ownerId: string,
  title: string,
  body: string,
  severity: PlatformAnnouncement["severity"],
) {
  const st = getInternalState();
  const actor = st.users[ownerId];
  if (!actor || actor.platformRole !== "owner") {
    return { ok: false as const, error: "Owner access required." };
  }
  const cleanTitle = String(title || "").trim().slice(0, 90);
  const cleanBody = String(body || "").trim().slice(0, 800);
  if (!cleanTitle || !cleanBody) {
    return { ok: false as const, error: "Title and body are required." };
  }
  const ann: PlatformAnnouncement = {
    id: `ann-${crypto.randomBytes(5).toString("hex")}`,
    authorId: ownerId,
    title: cleanTitle,
    body: cleanBody,
    severity: severity === "update" || severity === "maintenance" ? severity : "info",
    createdAt: Date.now(),
  };
  st.announcements.unshift(ann);
  st.announcements = st.announcements.slice(0, 30);
  logAudit({
    actorId: ownerId,
    action: "announcement.create",
    targetType: "platform",
    targetId: ann.id,
    summary: `Published global announcement: ${ann.title}`,
  });
  triggerPersist();
  return { ok: true as const, announcement: ann };
}

export function deleteAnnouncement(ownerId: string, announcementId: string) {
  const st = getInternalState();
  const actor = st.users[ownerId];
  if (!actor || actor.platformRole !== "owner") return false;
  const before = st.announcements.length;
  st.announcements = st.announcements.filter((a) => a.id !== announcementId);
  triggerPersist();
  return st.announcements.length < before;
}

export function getPlatformConfig(): PlatformConfig {
  return getInternalState().platformConfig;
}

export function updatePlatformConfig(ownerId: string, patch: Partial<PlatformConfig>) {
  const st = getInternalState();
  const actor = st.users[ownerId];
  if (!actor || actor.platformRole !== "owner") return null;
  if (typeof patch.maintenanceMode === "boolean") {
    st.platformConfig.maintenanceMode = patch.maintenanceMode;
  }
  if (typeof patch.maintenanceMessage === "string") {
    st.platformConfig.maintenanceMessage = patch.maintenanceMessage.trim().slice(0, 200);
  }
  if (patch.featureFlags && typeof patch.featureFlags === "object") {
    for (const [k, v] of Object.entries(patch.featureFlags)) {
      if (typeof v === "boolean" && /^[a-zA-Z0-9_]{2,32}$/.test(k)) {
        st.platformConfig.featureFlags[k] = v;
      }
    }
  }
  logAudit({
    actorId: ownerId,
    action: "platform.config",
    targetType: "platform",
    targetId: "config",
    summary: `Updated platform config (maintenance=${st.platformConfig.maintenanceMode})`,
  });
  triggerPersist();
  return st.platformConfig;
}

export function recordServerError(route: string, message: string) {
  const st = getInternalState();
  st.errorLogs.unshift({
    id: `err-${crypto.randomBytes(4).toString("hex")}`,
    route: String(route).slice(0, 120),
    message: String(message).slice(0, 300),
    createdAt: Date.now(),
  });
  st.errorLogs = st.errorLogs.slice(0, 100);
  triggerPersist();
}

export function getServerErrorLogs() {
  return getInternalState().errorLogs.slice(0, 50);
}

// ── Personal Data Export ─────────────────────────────────────────────────────

export function exportUserData(userId: string) {
  const st = getInternalState();
  const user = st.users[userId];
  if (!user) return null;
  return {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      bio: user.bio,
      pronouns: user.pronouns,
      coins: user.coins,
      xp: user.xp,
      level: user.level,
      createdAt: user.createdAt,
    },
    extras: getUserExtras(userId),
    messagesSentCount: Object.values(st.messages).filter((m) => m.authorId === userId).length,
    socialPosts: Object.values(st.socialPosts).filter((p) => p.authorId === userId),
    purchaseHistory: getUserPurchaseHistory(userId),
    supportTickets: Object.values(st.supportTickets).filter((t) => t.userId === userId),
    friendsCount: Object.values(st.friendships).filter(
      (f) => f.status === "accepted" && (f.requesterId === userId || f.recipientId === userId),
    ).length,
  };
}
