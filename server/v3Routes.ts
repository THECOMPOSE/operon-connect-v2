import type { Express, Request, Response, NextFunction } from "express";
import { getUser, toPublicMember } from "./store.ts";
import {
  addPostComment,
  applyForCreatorVerification,
  claimDailyReward,
  createAnnouncement,
  createLfgListing,
  createSocialPost,
  createSupportTicket,
  deleteAnnouncement,
  deleteLfgListing,
  deleteSocialPost,
  exportUserData,
  getCreatorStats,
  getDailyClaimStatus,
  getFollowingIds,
  getLabsSnapshot,
  getLeaderboard,
  getPlatformConfig,
  getSavedPostIds,
  getServerErrorLogs,
  getUserExtras,
  getUserPurchaseHistory,
  giftShopItem,
  listAnnouncements,
  listLfgListings,
  listSocialPosts,
  listSupportTickets,
  replySupportTicket,
  submitBugReport,
  submitLabSuggestion,
  toggleFollow,
  toggleJoinLfg,
  toggleLabEnrollment,
  toggleLabVote,
  toggleLikePost,
  toggleSavePost,
  updatePlatformConfig,
  updateTicketStatus,
  updateUserExtras,
} from "./v3Store.ts";
import type { PlatformAnnouncement, SupportTicket, UserV3Extras } from "./types.ts";

interface V3RouteDeps {
  requireSameOrigin: (req: Request, res: Response, next: NextFunction) => void;
  requireUser: (req: Request, res: Response) => string | null;
  requireStaff: (req: Request, res: Response) => string | null;
  requireOwner: (req: Request, res: Response) => string | null;
  broadcastEvent: (event: string, payload: Record<string, unknown>) => void;
  sendToUser: (userId: string, event: string, payload: Record<string, unknown>) => void;
}

export function registerV3Routes(app: Express, deps: V3RouteDeps): void {
  const { requireSameOrigin, requireUser, requireStaff, requireOwner, broadcastEvent, sendToUser } = deps;

  // ── User V3 Extras (Gaming, Music, Slug, Custom Theme) ───────────────────
  app.get("/api/profile/extras", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ extras: getUserExtras(userId) });
  });

  app.get("/api/users/:userId/extras", (req, res) => {
    const viewerId = requireUser(req, res);
    if (!viewerId) return;
    const targetId = String(req.params["userId"] || "");
    const e = getUserExtras(targetId);
    res.json({
      extras: {
        favoriteGames: e.favoriteGames,
        gamingStatus: e.gamingStatus,
        robloxUrl: e.robloxUrl,
        profileMusicTitle: e.profileMusicTitle,
        customProfileSlug: e.customProfileSlug,
        creatorVerified: e.creatorVerified,
      },
    });
  });

  app.patch("/api/profile/extras", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const extras = updateUserExtras(userId, (req.body ?? {}) as Partial<UserV3Extras>);
    res.json({ extras });
  });

  // ── Shop 2.0: Daily Reward, Gift, Purchase History ───────────────────────
  app.get("/api/shop/daily-status", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ dailyClaim: getDailyClaimStatus(userId) });
  });

  app.post("/api/shop/daily-reward", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const result = claimDailyReward(userId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    sendToUser(userId, "me:updated", { user: result.user });
    res.json({
      ok: true,
      coinsAwarded: result.coinsAwarded,
      xpAwarded: result.xpAwarded,
      streak: result.streak,
      dailyClaim: getDailyClaimStatus(userId),
      user: result.user,
    });
  });

  app.post("/api/shop/:itemId/gift", requireSameOrigin, (req, res) => {
    const buyerId = requireUser(req, res);
    if (!buyerId) return;
    const itemId = String(req.params["itemId"] || "");
    const recipientId = String((req.body as { recipientId?: string } | undefined)?.recipientId || "");
    const result = giftShopItem(buyerId, recipientId, itemId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    sendToUser(buyerId, "me:updated", { user: result.buyer });
    sendToUser(recipientId, "me:updated", { user: result.recipient });
    sendToUser(recipientId, "notification:created", { notification: result.notification });
    res.json({ ok: true, user: result.buyer, record: result.record });
  });

  app.get("/api/shop/history", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ history: getUserPurchaseHistory(userId) });
  });

  // ── Leaderboard (real accounts only) ─────────────────────────────────────
  app.get("/api/leaderboard", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ entries: getLeaderboard(25) });
  });

  // ── OPERON Social ────────────────────────────────────────────────────────
  app.get("/api/social/posts", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const mode = String(req.query["mode"] || "all");
    const safeMode =
      mode === "following" || mode === "trending" || mode === "saved" ? mode : "all";
    res.json({
      posts: listSocialPosts(userId, safeMode),
      followingIds: getFollowingIds(userId),
      savedPostIds: getSavedPostIds(userId),
    });
  });

  app.post("/api/social/posts", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const body = (req.body ?? {}) as {
      content?: string;
      images?: string[];
      visibility?: "public" | "followers" | "community";
      communityId?: string | null;
      scheduledFor?: number | null;
    };
    const result = createSocialPost({
      authorId: userId,
      content: body.content || "",
      images: body.images,
      visibility: body.visibility,
      communityId: body.communityId,
      scheduledFor: body.scheduledFor,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const updatedUser = getUser(userId);
    if (updatedUser) sendToUser(userId, "me:updated", { user: updatedUser });
    broadcastEvent("social:post_created", { post: result.post });
    res.status(201).json({ post: result.post });
  });

  app.delete("/api/social/posts/:postId", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const postId = String(req.params["postId"] || "");
    if (!deleteSocialPost(userId, postId)) {
      res.status(404).json({ error: "Post not found or not authorized." });
      return;
    }
    res.json({ ok: true });
  });

  app.post("/api/social/posts/:postId/like", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const post = toggleLikePost(userId, String(req.params["postId"] || ""));
    if (!post) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    res.json({ post });
  });

  app.post("/api/social/posts/:postId/save", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const saved = toggleSavePost(userId, String(req.params["postId"] || ""));
    if (!saved) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    res.json({ savedPostIds: saved });
  });

  app.post("/api/social/posts/:postId/comments", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const content = String((req.body as { content?: string } | undefined)?.content || "");
    const result = addPostComment(userId, String(req.params["postId"] || ""), content);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ post: result.post, comment: result.comment });
  });

  app.post("/api/social/follow/:targetUserId", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const result = toggleFollow(userId, String(req.params["targetUserId"] || ""));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // ── Gaming LFG ───────────────────────────────────────────────────────────
  app.get("/api/gaming/lfg", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ listings: listLfgListings() });
  });

  app.post("/api/gaming/lfg", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const body = (req.body ?? {}) as {
      gameTitle?: string;
      region?: string;
      mode?: string;
      summary?: string;
      slotsTotal?: number;
    };
    const result = createLfgListing({
      creatorId: userId,
      gameTitle: body.gameTitle || "",
      region: body.region,
      mode: body.mode,
      summary: body.summary || "",
      slotsTotal: body.slotsTotal,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ listing: result.listing });
  });

  app.post("/api/gaming/lfg/:id/join", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const result = toggleJoinLfg(userId, String(req.params["id"] || ""));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ listing: result.listing });
  });

  app.delete("/api/gaming/lfg/:id", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    if (!deleteLfgListing(userId, String(req.params["id"] || ""))) {
      res.status(404).json({ error: "Listing not found or not authorized." });
      return;
    }
    res.json({ ok: true });
  });

  // ── OPERON Labs ──────────────────────────────────────────────────────────
  app.get("/api/labs", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json(getLabsSnapshot(userId));
  });

  app.post("/api/labs/features/:id/toggle", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const snap = toggleLabEnrollment(userId, String(req.params["id"] || ""));
    if (!snap) {
      res.status(404).json({ error: "Feature not found." });
      return;
    }
    res.json(snap);
  });

  app.post("/api/labs/features/:id/vote", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const snap = toggleLabVote(userId, String(req.params["id"] || ""));
    if (!snap) {
      res.status(404).json({ error: "Feature not found." });
      return;
    }
    res.json(snap);
  });

  app.post("/api/labs/suggestions", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const body = (req.body ?? {}) as { title?: string; details?: string };
    const result = submitLabSuggestion(userId, body.title || "", body.details || "");
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ suggestion: result.suggestion });
  });

  app.post("/api/labs/bugs", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const body = (req.body ?? {}) as {
      title?: string;
      steps?: string;
      severity?: "low" | "medium" | "high";
    };
    const result = submitBugReport(userId, body.title || "", body.steps || "", body.severity || "low");
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ bug: result.bug });
  });

  // ── Creator Dashboard ────────────────────────────────────────────────────
  app.get("/api/creator/stats", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json(getCreatorStats(userId));
  });

  app.post("/api/creator/verify", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const extras = applyForCreatorVerification(userId);
    res.json({ ok: true, extras });
  });

  // ── Support Tickets ──────────────────────────────────────────────────────
  app.get("/api/tickets", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ tickets: listSupportTickets(userId) });
  });

  app.post("/api/tickets", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const body = (req.body ?? {}) as {
      subject?: string;
      category?: SupportTicket["category"];
      message?: string;
    };
    const result = createSupportTicket(userId, body.subject || "", body.category || "other", body.message || "");
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ticket: result.ticket });
  });

  app.post("/api/tickets/:id/reply", requireSameOrigin, (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const msg = String((req.body as { message?: string } | undefined)?.message || "");
    const result = replySupportTicket(userId, String(req.params["id"] || ""), msg);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ticket: result.ticket });
  });

  app.patch("/api/tickets/:id/status", requireSameOrigin, (req, res) => {
    const staffId = requireStaff(req, res);
    if (!staffId) return;
    const status = String((req.body as { status?: string } | undefined)?.status || "") as SupportTicket["status"];
    const ticket = updateTicketStatus(staffId, String(req.params["id"] || ""), status);
    if (!ticket) {
      res.status(400).json({ error: "Could not update ticket status." });
      return;
    }
    res.json({ ticket });
  });

  // ── Announcements, Maintenance Mode & Feature Flags ──────────────────────
  app.get("/api/announcements", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json({ announcements: listAnnouncements() });
  });

  app.post("/api/announcements", requireSameOrigin, (req, res) => {
    const ownerId = requireOwner(req, res);
    if (!ownerId) return;
    const body = (req.body ?? {}) as {
      title?: string;
      body?: string;
      severity?: PlatformAnnouncement["severity"];
    };
    const result = createAnnouncement(ownerId, body.title || "", body.body || "", body.severity || "info");
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastEvent("announcement:created", { announcement: result.announcement });
    res.status(201).json({ announcement: result.announcement });
  });

  app.delete("/api/announcements/:id", requireSameOrigin, (req, res) => {
    const ownerId = requireOwner(req, res);
    if (!ownerId) return;
    if (!deleteAnnouncement(ownerId, String(req.params["id"] || ""))) {
      res.status(404).json({ error: "Announcement not found." });
      return;
    }
    res.json({ ok: true });
  });

  app.get("/api/owner/platform", (req, res) => {
    const staffId = requireStaff(req, res);
    if (!staffId) return;
    res.json({
      config: getPlatformConfig(),
      announcements: listAnnouncements(),
      errorLogs: getServerErrorLogs(),
    });
  });

  app.patch("/api/owner/platform", requireSameOrigin, (req, res) => {
    const ownerId = requireOwner(req, res);
    if (!ownerId) return;
    const config = updatePlatformConfig(ownerId, (req.body ?? {}) as Partial<{
      maintenanceMode: boolean;
      maintenanceMessage: string;
      featureFlags: Record<string, boolean>;
    }>);
    if (!config) {
      res.status(403).json({ error: "Owner access required." });
      return;
    }
    broadcastEvent("platform:config_updated", { config });
    res.json({ config });
  });

  // ── Personal Data Export ─────────────────────────────────────────────────
  app.get("/api/account/export", (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;
    const data = exportUserData(userId);
    if (!data) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.setHeader("Content-Disposition", 'attachment; filename="operon-account-export.json"');
    res.json(data);
  });

  // Keep toPublicMember referenced cleanly if needed
  void toPublicMember;
}
