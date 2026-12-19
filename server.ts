import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import { createServer as createViteServer } from "vite";
import {
  LOGIN_ID_COOKIE_NAME,
  LOGIN_NONCE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildCompiwerLoginUrl,
  callCompiwer,
  createSession,
  deletePendingLogin,
  deleteSession,
  fetchCompiwerHealth,
  getAccountsBaseUrl,
  getSession,
  getVerifiedPendingLogin,
  isAllowedRequestOrigin,
  isValidDeviceId,
  isValidLoginId,
  sanitizeProvider,
  savePendingLogin,
  setSessionOperonUser,
} from "./server/compiwerAuth.ts";
import {
  DISCOVERY_CATEGORIES,
  DEFAULT_FORUM_TAGS,
  FREE_BANNERS,
  UPLOADS_DIR,
  addCustomCommand,
  addCustomEmoji,
  authenticateLocalAccount,
  canAccessChannel,
  createChannel,
  createMessage,
  createServer,
  createWebhook,
  deleteChannel,
  deleteCustomCommand,
  deleteMessage,
  deletePasskey,
  deleteScheduledMessage,
  deleteServerRole,
  deleteWebhook,
  editMessage,
  flushDueScheduledMessages,
  getAllUsers,
  getBookmarkedMessages,
  getChannelMessages,
  getMentionsForUser,
  getPasskey,
  getPublicServers,
  getServerChannels,
  getState,
  getThreadCounts,
  getUploadMeta,
  getUser,
  getUserDms,
  getUserPasskeys,
  getUserScheduledMessages,
  getUserServers,
  hasPermission,
  isValidUploadId,
  joinPublicServer,
  joinServerByInvite,
  kickServerMember,
  makeId,
  openOrCreateDm,
  postWebhookMessage,
  registerLocalAccount,
  savePasskey,
  saveServerRole,
  saveUploadMeta,
  scheduleMessage,
  searchMessages,
  setMemberRoles,
  toPublicMember,
  toggleBlockUser,
  toggleBookmark,
  togglePin,
  toggleReaction,
  updateForumMeta,
  updatePasskeyUsage,
  updateServer,
  updateUserProfile,
  upsertUserFromCompiwer,
  claimOrVerifyOwner,
  claimQuestReward,
  clearUserNotifications,
  createEmailVerification,
  createGroupDm,
  createNotification,
  createPasswordResetRequest,
  equipShopItem,
  getAuditLogs,
  getUserNotifications,
  hasClaimedOwner,
  isStaffRole,
  listModeratorApplications,
  listReports,
  listUserFriends,
  markAllNotificationsRead,
  markNotificationRead,
  purchaseShopItem,
  removeFriendship,
  resetLocalPassword,
  resolveReport,
  respondFriendRequest,
  reviewModeratorApplication,
  sendFriendRequest,
  setPlatformRole,
  setUserSuspended,
  submitModeratorApplication,
  submitReport,
  verifyEmailWithCode,
  voteOnPoll,
} from "./server/store.ts";
import { getBackendStatus } from "./server/supabaseConfig.ts";
import { registerV3Routes } from "./server/v3Routes.ts";
import {
  getDailyClaimStatus,
  getFollowingIds,
  getPlatformConfig,
  getSavedPostIds,
  getUserExtras,
  listAnnouncements,
} from "./server/v3Store.ts";
import {
  WEBAUTHN_NONCE_COOKIE,
  consumeWebAuthnChallenge,
  createWebAuthnChallenge,
  parseAndVerifyClientData,
  resolveRpOrigin,
  validateSpkiPublicKey,
  verifyAssertionSignature,
} from "./server/passkeys.ts";
import {
  attachWebSocketServer,
  broadcastEvent,
  broadcastToChannel,
  getOnlineUserIds,
  getVoiceParticipants,
  sendToUser,
} from "./server/ws.ts";
import {
  ALL_PERMISSIONS,
  type Attachment,
  type ForumMeta,
  type PlatformRole,
  type PollData,
  type ReportTargetType,
} from "./server/types.ts";

const app = express();
app.set("trust proxy", 1);
app.use(cookieParser());

// Parse JSON on normal routes (skip raw upload endpoint)
app.use((req, res, next) => {
  if (req.path === "/api/uploads" && req.method === "POST") {
    next();
    return;
  }
  express.json({ limit: "128kb" })(req, res, next);
});

const SESSION_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  partitioned: true,
  path: "/",
};

const LOGIN_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  partitioned: true,
  path: "/api/auth",
};

const WEBAUTHN_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  partitioned: true,
  path: "/api/auth/passkey",
  maxAge: 5 * 60 * 1000,
};

function getSessionAuthInfo(req: Request) {
  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  return { sessionId, session: getSession(sessionId) };
}

function getForwardedHost(req: Request): string | undefined {
  return typeof req.headers["x-forwarded-host"] === "string"
    ? req.headers["x-forwarded-host"]
    : undefined;
}

const ALLOWED_MEDIA_MIMES: Record<string, Attachment["kind"]> = {
  "image/png": "image",
  "image/jpeg": "image",
  "image/webp": "image",
  "image/gif": "image",
  "video/mp4": "video",
  "video/webm": "video",
  "audio/mpeg": "audio",
  "audio/wav": "audio",
  "audio/ogg": "audio",
  "audio/webm": "audio",
};

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB real disk upload limit inside container

function clearLoginCookies(res: Response): void {
  res.clearCookie(LOGIN_ID_COOKIE_NAME, LOGIN_COOKIE_OPTS);
  res.clearCookie(LOGIN_NONCE_COOKIE_NAME, LOGIN_COOKIE_OPTS);
}

function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const val = cookies?.[name];
  return typeof val === "string" ? val : undefined;
}

function requireSameOrigin(req: Request, res: Response, next: NextFunction): void {
  const forwardedHost =
    typeof req.headers["x-forwarded-host"] === "string"
      ? req.headers["x-forwarded-host"]
      : undefined;
  if (!isAllowedRequestOrigin(req.headers.origin, forwardedHost, req.headers.host)) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }
  next();
}

function requireUser(req: Request, res: Response): string | null {
  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  const session = getSession(sessionId);
  const user = session?.operonUserId ? getUser(session.operonUserId) : null;
  if (!session || !session.operonUserId || !user) {
    res.status(401).json({ error: "Sign in required." });
    return null;
  }
  if (user.suspended) {
    res.status(403).json({
      error: user.suspendedReason
        ? `Account suspended: ${user.suspendedReason}`
        : "Your account is currently suspended.",
    });
    return null;
  }
  return session.operonUserId;
}

function requireStaff(req: Request, res: Response): string | null {
  const userId = requireUser(req, res);
  if (!userId) return null;
  const user = getUser(userId);
  if (!user || !isStaffRole(user.platformRole)) {
    res.status(403).json({ error: "Staff permissions required." });
    return null;
  }
  return userId;
}

function requireOwner(req: Request, res: Response): string | null {
  const userId = requireUser(req, res);
  if (!userId) return null;
  const user = getUser(userId);
  if (!user || user.platformRole !== "owner") {
    res.status(403).json({ error: "Owner permissions required." });
    return null;
  }
  return userId;
}

// ---------------------------------------------------------------- Compiwer Auth
app.get("/api/auth/status", async (req, res) => {
  const health = await fetchCompiwerHealth();
  const pendingEntry = getVerifiedPendingLogin(
    readCookie(req, LOGIN_ID_COOKIE_NAME),
    readCookie(req, LOGIN_NONCE_COOKIE_NAME),
  );
  const pendingLogin = pendingEntry
    ? {
        loginId: pendingEntry.loginId,
        url: pendingEntry.url,
        provider: pendingEntry.provider,
        link: pendingEntry.link,
        interval: pendingEntry.interval,
        expiresAt: pendingEntry.expiresAt,
      }
    : null;

  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  const session = getSession(sessionId);
  if (!session) {
    if (sessionId) {
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
    }
    res.json({
      ...health,
      signedIn: false,
      user: null,
      identities: [],
      devices: [],
      pendingLogin,
    });
    return;
  }

  if (session.authType === "local" || session.authType === "passkey") {
    const localUser = session.operonUserId ? getUser(session.operonUserId) : null;
    if (!localUser) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
      res.json({
        ...health,
        signedIn: false,
        authSource: null,
        user: null,
        identities: [],
        devices: [],
        passkeys: [],
        pendingLogin,
      });
      return;
    }
    res.json({
      ...health,
      signedIn: true,
      authSource: session.authType,
      user: {
        id: localUser.id,
        name: localUser.displayName,
        email: localUser.email,
        avatar: localUser.avatar,
      },
      identities: [],
      devices: [],
      passkeys: getUserPasskeys(localUser.id),
      pendingLogin,
    });
    return;
  }

  try {
    const meResp = await callCompiwer("/me", { token: session.token });
    if (meResp.status === 401) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
      res.json({
        ...health,
        signedIn: false,
        authSource: null,
        user: null,
        identities: [],
        devices: [],
        passkeys: [],
        pendingLogin,
      });
      return;
    }
    if (!meResp.ok) {
      res.status(500).json({ error: "Could not load Compiwer profile." });
      return;
    }
    const profile = (await meResp.json()) as {
      user?: { id?: string; name?: string; email?: string; avatar?: string };
      identities?: unknown;
      devices?: unknown;
    };
    let resolvedUserId = session.operonUserId;
    if (profile.user?.id) {
      const localUser = upsertUserFromCompiwer({
        id: profile.user.id,
        name: profile.user.name,
        email: profile.user.email,
        avatar: profile.user.avatar,
      });
      setSessionOperonUser(sessionId, localUser.id);
      resolvedUserId = localUser.id;
    }
    res.json({
      ...health,
      signedIn: true,
      authSource: "compiwer",
      user: profile.user ?? null,
      identities: Array.isArray(profile.identities) ? profile.identities : [],
      devices: Array.isArray(profile.devices) ? profile.devices : [],
      passkeys: resolvedUserId ? getUserPasskeys(resolvedUserId) : [],
      pendingLogin,
    });
  } catch {
    const localUser = session.operonUserId ? getUser(session.operonUserId) : null;
    res.json({
      ...health,
      reachable: false,
      signedIn: true,
      authSource: "compiwer",
      user: localUser,
      identities: [],
      devices: [],
      passkeys: localUser ? getUserPasskeys(localUser.id) : [],
      pendingLogin,
    });
  }
});

app.post("/api/auth/start", requireSameOrigin, async (req, res) => {
  const body = (req.body ?? {}) as { provider?: unknown; link?: unknown };
  const provider = sanitizeProvider(body.provider);
  if (provider === null) {
    res.status(400).json({ error: "Unsupported sign-in provider." });
    return;
  }

  const link = Boolean(body.link);
  const session = getSession(readCookie(req, SESSION_COOKIE_NAME));
  if (link && !session) {
    res.status(401).json({ error: "Sign in before linking another account." });
    return;
  }

  const existingPending = getVerifiedPendingLogin(
    readCookie(req, LOGIN_ID_COOKIE_NAME),
    readCookie(req, LOGIN_NONCE_COOKIE_NAME),
  );
  if (existingPending) deletePendingLogin(existingPending.loginId);

  try {
    const startResp = await callCompiwer("/auth/device", {
      method: "POST",
      token: link ? session?.token : undefined,
      body: {
        device_name: "Operon Connect",
        platform: "web",
        provider,
      },
    });

    if (!startResp.ok) {
      res.status(400).json({ error: "Compiwer accounts could not start sign-in." });
      return;
    }

    const data = (await startResp.json()) as {
      login_id?: string;
      poll_secret?: string;
      interval?: number;
      expires_in?: number;
      providers?: string[];
    };

    if (!data.login_id || !data.poll_secret || !isValidLoginId(data.login_id)) {
      res.status(500).json({ error: "Invalid response from Compiwer accounts." });
      return;
    }

    const loginUrl = buildCompiwerLoginUrl(data.login_id, provider);
    const { nonce, entry } = savePendingLogin({
      loginId: data.login_id,
      pollSecret: data.poll_secret,
      url: loginUrl,
      provider,
      link,
      interval: data.interval,
      expiresInSeconds: data.expires_in,
    });

    const maxAgeMs = Math.max(1000, entry.expiresAt - Date.now());
    res.cookie(LOGIN_ID_COOKIE_NAME, entry.loginId, { ...LOGIN_COOKIE_OPTS, maxAge: maxAgeMs });
    res.cookie(LOGIN_NONCE_COOKIE_NAME, nonce, { ...LOGIN_COOKIE_OPTS, maxAge: maxAgeMs });

    res.json({
      loginId: entry.loginId,
      url: entry.url,
      provider: entry.provider,
      link: entry.link,
      interval: entry.interval,
      expiresAt: entry.expiresAt,
      accountsUrl: getAccountsBaseUrl(),
      providers: Array.isArray(data.providers) ? data.providers : [],
    });
  } catch {
    res.status(500).json({ error: "Could not reach accounts.compiwer.ai." });
  }
});

app.post("/api/auth/poll", requireSameOrigin, async (req, res) => {
  const loginId = readCookie(req, LOGIN_ID_COOKIE_NAME);
  const nonce = readCookie(req, LOGIN_NONCE_COOKIE_NAME);
  const pending = getVerifiedPendingLogin(loginId, nonce);
  if (!pending) {
    clearLoginCookies(res);
    res.json({ status: "expired" });
    return;
  }

  try {
    const pollResp = await callCompiwer("/auth/device/poll", {
      method: "POST",
      body: {
        login_id: pending.loginId,
        poll_secret: pending.pollSecret,
      },
    });

    if (pollResp.status === 404) {
      deletePendingLogin(pending.loginId);
      clearLoginCookies(res);
      res.json({ status: "expired" });
      return;
    }

    if (!pollResp.ok) {
      res.status(500).json({ status: "error", message: "Could not check sign-in status." });
      return;
    }

    const data = (await pollResp.json()) as {
      status?: string;
      message?: string;
      provider?: string;
      session_token?: string;
      device_id?: string;
      user?: { id?: string; name?: string; email?: string; avatar?: string };
      identities?: unknown;
      devices?: unknown;
    };

    if (data.status === "pending") {
      res.json({ status: "pending" });
      return;
    }

    deletePendingLogin(pending.loginId);
    clearLoginCookies(res);

    if (data.status === "done" && data.session_token && data.device_id) {
      const previousSessionId = readCookie(req, SESSION_COOKIE_NAME);
      if (previousSessionId) deleteSession(previousSessionId);

      let operonUserId: string | undefined;
      if (data.user?.id) {
        const localUser = upsertUserFromCompiwer({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          avatar: data.user.avatar,
        });
        operonUserId = localUser.id;
        broadcastEvent("member:updated", toPublicMember(localUser));
      }

      const newSessionId = createSession(data.session_token, data.device_id, operonUserId, "compiwer");
      res.cookie(SESSION_COOKIE_NAME, newSessionId, {
        ...SESSION_COOKIE_OPTS,
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });

      res.json({
        status: "done",
        user: data.user ?? null,
        identities: Array.isArray(data.identities) ? data.identities : [],
        devices: Array.isArray(data.devices) ? data.devices : [],
      });
      return;
    }

    if (data.status === "linked") {
      res.json({ status: "linked", provider: data.provider ?? "" });
      return;
    }

    if (data.status === "failed") {
      res.json({ status: "failed", message: data.message || "Sign-in was not completed." });
      return;
    }

    res.json({ status: "expired" });
  } catch {
    res.status(500).json({ status: "error", message: "Network error checking sign-in status." });
  }
});

app.post("/api/auth/cancel", requireSameOrigin, (req, res) => {
  const existingPending = getVerifiedPendingLogin(
    readCookie(req, LOGIN_ID_COOKIE_NAME),
    readCookie(req, LOGIN_NONCE_COOKIE_NAME),
  );
  if (existingPending) deletePendingLogin(existingPending.loginId);
  clearLoginCookies(res);
  res.json({ ok: true });
});

app.post("/api/auth/logout", requireSameOrigin, async (req, res) => {
  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  const session = getSession(sessionId);
  if (session) {
    if (session.authType === "compiwer" && session.token) {
      try {
        await callCompiwer("/auth/logout", { method: "POST", token: session.token });
      } catch {
        // Clear local session even if remote revocation fails
      }
    }
    deleteSession(sessionId);
  }
  const existingPending = getVerifiedPendingLogin(
    readCookie(req, LOGIN_ID_COOKIE_NAME),
    readCookie(req, LOGIN_NONCE_COOKIE_NAME),
  );
  if (existingPending) deletePendingLogin(existingPending.loginId);
  clearLoginCookies(res);
  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
  res.json({ ok: true });
});

app.post("/api/auth/devices/:deviceId/revoke", requireSameOrigin, async (req, res) => {
  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  const session = getSession(sessionId);
  if (!session || session.authType !== "compiwer") {
    res.status(session ? 400 : 401).json({ error: session ? "Device revocation only applies to Compiwer sessions." : "Not signed in." });
    return;
  }

  const deviceId = String(req.params["deviceId"] || "");
  if (!isValidDeviceId(deviceId)) {
    res.status(400).json({ error: "Invalid device ID." });
    return;
  }

  try {
    const resp = await callCompiwer(`/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: "POST",
      token: session.token,
    });
    if (resp.status === 401) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
      res.status(401).json({ error: "Session expired." });
      return;
    }
    if (!resp.ok) {
      res.status(400).json({ error: "Could not revoke device." });
      return;
    }
    if (deviceId === session.deviceId) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
    }
    res.json({ ok: true, revokedCurrent: deviceId === session.deviceId });
  } catch {
    res.status(500).json({ error: "Could not reach accounts.compiwer.ai." });
  }
});

app.delete("/api/auth/identities/:provider", requireSameOrigin, async (req, res) => {
  const sessionId = readCookie(req, SESSION_COOKIE_NAME);
  const session = getSession(sessionId);
  if (!session || session.authType !== "compiwer") {
    res.status(session ? 400 : 401).json({ error: session ? "Provider unlinking only applies to Compiwer sessions." : "Not signed in." });
    return;
  }

  const provider = sanitizeProvider(req.params["provider"]);
  if (!provider) {
    res.status(400).json({ error: "Unsupported provider." });
    return;
  }

  try {
    const resp = await callCompiwer(`/me/identities/${encodeURIComponent(provider)}`, {
      method: "DELETE",
      token: session.token,
    });
    if (resp.status === 401) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
      res.status(401).json({ error: "Session expired." });
      return;
    }
    if (!resp.ok) {
      const errData = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
      res.status(400).json({ error: errData.error?.message || "Could not unlink provider." });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Could not reach accounts.compiwer.ai." });
  }
});

// ---------------------------------------------------------------- Local Accounts & Passkeys
app.post("/api/auth/local/register", requireSameOrigin, (req, res) => {
  const body = (req.body ?? {}) as {
    username?: string;
    password?: string;
    displayName?: string;
  };
  const result = registerLocalAccount({
    username: typeof body.username === "string" ? body.username : "",
    password: typeof body.password === "string" ? body.password : "",
    displayName: typeof body.displayName === "string" ? body.displayName : undefined,
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  const previousSessionId = readCookie(req, SESSION_COOKIE_NAME);
  if (previousSessionId) deleteSession(previousSessionId);

  const newSessionId = createSession("", makeId("dev"), result.user.id, "local");
  res.cookie(SESSION_COOKIE_NAME, newSessionId, {
    ...SESSION_COOKIE_OPTS,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  broadcastEvent("member:updated", toPublicMember(result.user));
  res.status(201).json({
    ok: true,
    authSource: "local",
    user: {
      id: result.user.id,
      name: result.user.displayName,
      email: result.user.email,
      avatar: result.user.avatar,
    },
  });
});

app.post("/api/auth/local/login", requireSameOrigin, (req, res) => {
  const body = (req.body ?? {}) as { username?: string; password?: string };
  const result = authenticateLocalAccount(
    typeof body.username === "string" ? body.username : "",
    typeof body.password === "string" ? body.password : "",
  );
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  const previousSessionId = readCookie(req, SESSION_COOKIE_NAME);
  if (previousSessionId) deleteSession(previousSessionId);

  const newSessionId = createSession("", makeId("dev"), result.user.id, "local");
  res.cookie(SESSION_COOKIE_NAME, newSessionId, {
    ...SESSION_COOKIE_OPTS,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.json({
    ok: true,
    authSource: "local",
    user: {
      id: result.user.id,
      name: result.user.displayName,
      email: result.user.email,
      avatar: result.user.avatar,
    },
  });
});

app.get("/api/auth/passkeys", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ passkeys: getUserPasskeys(userId) });
});

app.post("/api/auth/passkey/register/options", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const user = getUser(userId);
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const { rpId } = resolveRpOrigin(getForwardedHost(req), req.headers.host);
  const { challenge, nonce } = createWebAuthnChallenge("register", userId);
  res.cookie(WEBAUTHN_NONCE_COOKIE, nonce, WEBAUTHN_COOKIE_OPTS);

  const existing = getUserPasskeys(userId).map((p) => ({
    id: p.credentialId,
    type: "public-key" as const,
    transports: p.transports,
  }));

  res.json({
    challenge,
    rp: { name: "Operon Connect", id: rpId },
    user: {
      id: Buffer.from(userId, "utf8").toString("base64url"),
      name: user.username,
      displayName: user.displayName,
    },
    pubKeyCredParams: [
      { type: "public-key", alg: -7 },
      { type: "public-key", alg: -257 },
    ],
    excludeCredentials: existing,
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
    timeout: 60000,
    attestation: "none",
  });
});

app.post("/api/auth/passkey/register/verify", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as {
    credentialId?: string;
    clientDataJSON?: string;
    publicKeySpki?: string;
    alg?: number;
    label?: string;
    transports?: string[];
  };
  if (!body.credentialId || !body.clientDataJSON || !body.publicKeySpki) {
    res.status(400).json({ error: "Incomplete passkey registration data." });
    return;
  }

  const { expectedOrigin } = resolveRpOrigin(getForwardedHost(req), req.headers.host);
  const clientDataCheck = parseAndVerifyClientData(
    body.clientDataJSON,
    "webauthn.create",
    expectedOrigin,
  );
  if (!clientDataCheck.ok) {
    res.status(400).json({ error: clientDataCheck.error });
    return;
  }
  const nonceCookie = readCookie(req, WEBAUTHN_NONCE_COOKIE);
  res.clearCookie(WEBAUTHN_NONCE_COOKIE, { path: "/api/auth/passkey" });

  if (!consumeWebAuthnChallenge(clientDataCheck.challenge, nonceCookie, "register", userId)) {
    res.status(400).json({ error: "Passkey registration challenge expired or invalid." });
    return;
  }

  const keyCheck = validateSpkiPublicKey(body.publicKeySpki);
  if (!keyCheck.ok) {
    res.status(400).json({ error: keyCheck.error });
    return;
  }

  const alg = body.alg === -257 ? -257 : -7;
  const label = (typeof body.label === "string" ? body.label.trim().slice(0, 48) : "") || "Passkey";
  const transports = Array.isArray(body.transports)
    ? body.transports.filter((t): t is string => typeof t === "string").slice(0, 6)
    : [];

  savePasskey({
    credentialId: body.credentialId,
    userId,
    publicKeySpki: keyCheck.spkiBase64,
    alg,
    signCount: 0,
    label,
    transports,
    createdAt: Date.now(),
    lastUsedAt: null,
  });

  const passkeys = getUserPasskeys(userId);
  sendToUser(userId, "passkeys:updated", { passkeys });
  res.status(201).json({ ok: true, passkeys });
});

app.post("/api/auth/passkey/login/options", requireSameOrigin, (req, res) => {
  const { rpId } = resolveRpOrigin(getForwardedHost(req), req.headers.host);
  const { challenge, nonce } = createWebAuthnChallenge("login");
  res.cookie(WEBAUTHN_NONCE_COOKIE, nonce, WEBAUTHN_COOKIE_OPTS);
  res.json({
    challenge,
    rpId,
    timeout: 60000,
    userVerification: "preferred",
  });
});

app.post("/api/auth/passkey/login/verify", requireSameOrigin, (req, res) => {
  const body = (req.body ?? {}) as {
    credentialId?: string;
    authenticatorData?: string;
    clientDataJSON?: string;
    signature?: string;
  };
  if (!body.credentialId || !body.authenticatorData || !body.clientDataJSON || !body.signature) {
    res.status(400).json({ error: "Incomplete passkey assertion." });
    return;
  }

  const { rpId, expectedOrigin } = resolveRpOrigin(getForwardedHost(req), req.headers.host);
  const clientDataCheck = parseAndVerifyClientData(
    body.clientDataJSON,
    "webauthn.get",
    expectedOrigin,
  );
  if (!clientDataCheck.ok) {
    res.status(400).json({ error: clientDataCheck.error });
    return;
  }
  const nonceCookie = readCookie(req, WEBAUTHN_NONCE_COOKIE);
  res.clearCookie(WEBAUTHN_NONCE_COOKIE, { path: "/api/auth/passkey" });

  if (!consumeWebAuthnChallenge(clientDataCheck.challenge, nonceCookie, "login")) {
    res.status(400).json({ error: "Passkey sign-in challenge expired or invalid." });
    return;
  }

  const passkey = getPasskey(body.credentialId);
  if (!passkey) {
    res.status(401).json({ error: "Unrecognized passkey. Register it from Account settings first." });
    return;
  }

  const sigCheck = verifyAssertionSignature({
    publicKeySpkiBase64: passkey.publicKeySpki,
    alg: passkey.alg,
    authenticatorDataB64Url: body.authenticatorData,
    clientDataB64Url: body.clientDataJSON,
    signatureB64Url: body.signature,
    rpId,
    previousSignCount: passkey.signCount,
  });
  if (!sigCheck.ok) {
    res.status(401).json({ error: sigCheck.error });
    return;
  }

  const user = getUser(passkey.userId);
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  updatePasskeyUsage(passkey.credentialId, sigCheck.newSignCount);

  const previousSessionId = readCookie(req, SESSION_COOKIE_NAME);
  if (previousSessionId) deleteSession(previousSessionId);

  const newSessionId = createSession("", makeId("dev"), user.id, "passkey");
  res.cookie(SESSION_COOKIE_NAME, newSessionId, {
    ...SESSION_COOKIE_OPTS,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.json({
    ok: true,
    authSource: "passkey",
    user: {
      id: user.id,
      name: user.displayName,
      email: user.email,
      avatar: user.avatar,
    },
  });
});

app.delete("/api/auth/passkeys/:credentialId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const credId = String(req.params["credentialId"] || "");
  if (!deletePasskey(userId, credId)) {
    res.status(404).json({ error: "Passkey not found." });
    return;
  }
  const passkeys = getUserPasskeys(userId);
  sendToUser(userId, "passkeys:updated", { passkeys });
  res.json({ ok: true, passkeys });
});

// ---------------------------------------------------------------- Workspace API
app.get("/api/bootstrap", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const { session } = getSessionAuthInfo(req);
  const me = getUser(userId);
  const servers = getUserServers(userId);
  const channels = servers.flatMap((srv) => getServerChannels(srv.id));
  const dms = getUserDms(userId);

  res.json({
    me,
    authSource: session?.authType ?? "compiwer",
    users: getAllUsers().map((u) => (u.id === userId ? u : toPublicMember(u))),
    servers,
    channels,
    dms,
    emojis: getState().emojis,
    freeBanners: FREE_BANNERS,
    discoveryCategories: DISCOVERY_CATEGORIES,
    defaultForumTags: DEFAULT_FORUM_TAGS,
    allPermissions: ALL_PERMISSIONS,
    bookmarks: getBookmarkedMessages(userId),
    scheduledMessages: getUserScheduledMessages(userId),
    passkeys: getUserPasskeys(userId),
    onlineUserIds: getOnlineUserIds(),
    voiceParticipants: getVoiceParticipants(),
    friends: listUserFriends(userId),
    notifications: getUserNotifications(userId),
    shopItems: getState().shopItems,
    quests: getState().quests,
    myApplications: listModeratorApplications(userId),
    backendStatus: {
      ...getBackendStatus(),
      ownerClaimed: hasClaimedOwner(),
    },
    announcements: listAnnouncements(),
    platformConfig: getPlatformConfig(),
    dailyClaim: getDailyClaimStatus(userId),
    followingIds: getFollowingIds(userId),
    savedPostIds: getSavedPostIds(userId),
    userExtras: getUserExtras(userId),
  });
});

app.patch("/api/profile", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const updated = updateUserProfile(userId, (req.body ?? {}) as Record<string, unknown>);
  if (!updated) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  // Broadcast public-safe member projection to everyone, return full profile to owner
  broadcastEvent("member:updated", toPublicMember(updated));
  res.json({ user: updated });
});

app.post("/api/users/:userId/block", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const targetUserId = String(req.params["userId"] || "");
  const blockedUserIds = toggleBlockUser(userId, targetUserId);
  if (!blockedUserIds) {
    res.status(400).json({ error: "Could not update block list." });
    return;
  }
  res.json({ blockedUserIds });
});

app.get("/api/discovery", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const q = typeof req.query["q"] === "string" ? req.query["q"] : "";
  const category = typeof req.query["category"] === "string" ? req.query["category"] : "";
  res.json({ servers: getPublicServers(q, category), categories: DISCOVERY_CATEGORIES });
});

app.post("/api/servers", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as {
    name?: string;
    description?: string;
    icon?: string;
    isPublic?: boolean;
    discoveryCategory?: string;
  };
  if (!body.name || !body.name.trim()) {
    res.status(400).json({ error: "Server name is required." });
    return;
  }
  const created = createServer(
    userId,
    body.name,
    body.description || "",
    body.icon || "",
    body.isPublic !== false,
    body.discoveryCategory || "General",
  );
  sendToUser(userId, "server:created", created);
  res.status(201).json(created);
});

app.post("/api/servers/join", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { inviteCode?: string };
  const srv = joinServerByInvite(userId, body.inviteCode || "");
  if (!srv) {
    res.status(404).json({ error: "Invite code not found." });
    return;
  }
  const channels = getServerChannels(srv.id);
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv, channels });
});

app.post("/api/servers/:serverId/join-public", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const srv = joinPublicServer(userId, String(req.params["serverId"] || ""));
  if (!srv) {
    res.status(404).json({ error: "Public server not found." });
    return;
  }
  const channels = getServerChannels(srv.id);
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv, channels });
});

app.patch("/api/servers/:serverId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const srv = updateServer(
    userId,
    String(req.params["serverId"] || ""),
    (req.body ?? {}) as Record<string, unknown>,
  );
  if (!srv) {
    res.status(403).json({ error: "Cannot edit this server." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

app.post("/api/servers/:serverId/roles", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as {
    id?: string;
    name?: string;
    color?: string;
    permissions?: string[];
  };
  const srv = saveServerRole(userId, String(req.params["serverId"] || ""), {
    id: body.id,
    name: body.name || "",
    color: body.color || "#8ba0ff",
    permissions: Array.isArray(body.permissions) ? body.permissions : [],
  });
  if (!srv) {
    res.status(403).json({ error: "Could not save role." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

app.delete("/api/servers/:serverId/roles/:roleId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const srv = deleteServerRole(
    userId,
    String(req.params["serverId"] || ""),
    String(req.params["roleId"] || ""),
  );
  if (!srv) {
    res.status(403).json({ error: "Could not delete role." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

app.put("/api/servers/:serverId/members/:targetUserId/roles", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { roleIds?: string[] };
  const srv = setMemberRoles(
    userId,
    String(req.params["serverId"] || ""),
    String(req.params["targetUserId"] || ""),
    Array.isArray(body.roleIds) ? body.roleIds : [],
  );
  if (!srv) {
    res.status(403).json({ error: "Could not update member roles." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

app.post("/api/servers/:serverId/members/:targetUserId/kick", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const targetUserId = String(req.params["targetUserId"] || "");
  const srv = kickServerMember(userId, String(req.params["serverId"] || ""), targetUserId);
  if (!srv) {
    res.status(403).json({ error: "Could not remove member." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  sendToUser(targetUserId, "server:kicked", { serverId: srv.id });
  res.json({ server: srv });
});

app.post("/api/servers/:serverId/commands", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { name?: string; description?: string; response?: string };
  const result = addCustomCommand(userId, String(req.params["serverId"] || ""), {
    name: body.name || "",
    description: body.description || "",
    response: body.response || "",
  });
  if (!result) {
    res.status(400).json({ error: "Could not create command." });
    return;
  }
  broadcastEvent("server:updated", { server: result.server }, new Set(result.server.memberIds));
  res.status(201).json(result);
});

app.delete("/api/servers/:serverId/commands/:cmdId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const srv = deleteCustomCommand(
    userId,
    String(req.params["serverId"] || ""),
    String(req.params["cmdId"] || ""),
  );
  if (!srv) {
    res.status(403).json({ error: "Could not delete command." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

app.post("/api/servers/:serverId/webhooks", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { name?: string; channelId?: string; avatar?: string };
  const result = createWebhook(userId, String(req.params["serverId"] || ""), {
    name: body.name || "",
    channelId: body.channelId || "",
    avatar: body.avatar,
  });
  if (!result) {
    res.status(400).json({ error: "Could not create webhook." });
    return;
  }
  broadcastEvent("server:updated", { server: result.server }, new Set(result.server.memberIds));
  res.status(201).json(result);
});

app.delete("/api/servers/:serverId/webhooks/:webhookId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const srv = deleteWebhook(
    userId,
    String(req.params["serverId"] || ""),
    String(req.params["webhookId"] || ""),
  );
  if (!srv) {
    res.status(403).json({ error: "Could not delete webhook." });
    return;
  }
  broadcastEvent("server:updated", { server: srv }, new Set(srv.memberIds));
  res.json({ server: srv });
});

// Token-authenticated incoming webhook (no cookie/Origin required for external automation)
app.post("/api/webhooks/:webhookId/:token", (req, res) => {
  const body = (req.body ?? {}) as { content?: string; username?: string; avatar?: string };
  const msg = postWebhookMessage(
    String(req.params["webhookId"] || ""),
    String(req.params["token"] || ""),
    body,
  );
  if (!msg) {
    res.status(401).json({ error: "Invalid webhook credentials or empty message." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:created", { message: msg });
  res.status(201).json({ ok: true, messageId: msg.id });
});

app.post("/api/servers/:serverId/channels", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const serverId = String(req.params["serverId"] || "");
  const body = (req.body ?? {}) as {
    name?: string;
    type?: string;
    category?: string;
    topic?: string;
    forumTags?: string[];
  };
  const channel = createChannel(userId, serverId, {
    name: body.name || "",
    type: body.type,
    category: body.category,
    topic: body.topic,
    forumTags: Array.isArray(body.forumTags) ? body.forumTags : undefined,
  });
  if (!channel) {
    res.status(400).json({ error: "Could not create channel." });
    return;
  }
  const srv = getState().servers[serverId];
  if (srv) {
    broadcastEvent("channel:created", { channel }, new Set(srv.memberIds));
  }
  res.status(201).json({ channel });
});

app.delete("/api/channels/:channelId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = deleteChannel(userId, String(req.params["channelId"] || ""));
  if (!result) {
    res.status(400).json({ error: "Cannot delete this channel." });
    return;
  }
  const srv = getState().servers[result.serverId];
  if (srv) {
    broadcastEvent("channel:deleted", result, new Set(srv.memberIds));
  }
  res.json({ ok: true, ...result });
});

app.get("/api/channels/:channelId/messages", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const channelId = String(req.params["channelId"] || "");
  if (!canAccessChannel(userId, channelId)) {
    res.status(403).json({ error: "Channel not accessible." });
    return;
  }
  const threadParentId =
    typeof req.query["threadParentId"] === "string" && req.query["threadParentId"]
      ? req.query["threadParentId"]
      : null;
  const messages = getChannelMessages(channelId, threadParentId);
  const threadCounts = threadParentId ? {} : getThreadCounts(channelId);
  res.json({ messages, threadCounts });
});

app.post("/api/messages", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as {
    channelId?: string;
    content?: string;
    attachmentIds?: string[];
    replyToId?: string | null;
    threadParentId?: string | null;
    poll?: PollData | null;
    forumMeta?: ForumMeta | null;
  };
  if (!body.channelId) {
    res.status(400).json({ error: "channelId is required." });
    return;
  }
  const ch = getState().channels[body.channelId];
  if (body.poll && ch && !hasPermission(userId, ch.serverId, "create_polls")) {
    res.status(403).json({ error: "You do not have permission to create polls here." });
    return;
  }
  const msg = createMessage({
    authorId: userId,
    channelId: body.channelId,
    content: body.content || "",
    attachmentIds: body.attachmentIds,
    replyToId: body.replyToId || null,
    threadParentId: body.threadParentId || null,
    poll: body.poll || null,
    forumMeta: body.forumMeta || null,
  });
  if (!msg) {
    res.status(400).json({ error: "Message could not be sent." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:created", { message: msg });
  // Emit real-time persistent notifications for mentions & DMs
  const author = getUser(userId);
  const lower = (msg.content || "").toLowerCase();
  const dm = getState().dms[msg.channelId];
  if (dm) {
    for (const pid of dm.participantIds) {
      if (pid === userId) continue;
      const n = createNotification({
        userId: pid,
        kind: "dm",
        title: dm.isGroup ? `${dm.name} · ${author?.displayName || "Member"}` : author?.displayName || "Direct Message",
        body: msg.content ? msg.content.slice(0, 140) : "Sent an attachment",
        linkChannelId: dm.id,
        linkServerId: null,
      });
      sendToUser(pid, "notification:created", { notification: n });
    }
  } else if (ch) {
    const srv = getState().servers[ch.serverId];
    if (srv) {
      for (const mid of srv.memberIds) {
        if (mid === userId) continue;
        const member = getUser(mid);
        if (!member || member.blockedUserIds.includes(userId)) continue;
        const mentioned =
          lower.includes(`@${member.username.toLowerCase()}`) ||
          lower.includes(`@${member.displayName.toLowerCase()}`) ||
          (lower.includes("@everyone") && hasPermission(userId, srv.id, "mention_everyone"));
        if (mentioned) {
          const n = createNotification({
            userId: mid,
            kind: "mention",
            title: `${author?.displayName || "Member"} mentioned you in #${ch.name}`,
            body: msg.content.slice(0, 140),
            linkChannelId: ch.id,
            linkServerId: srv.id,
          });
          sendToUser(mid, "notification:created", { notification: n });
        }
      }
    }
  }
  const updatedMe = getUser(userId);
  if (updatedMe) sendToUser(userId, "me:updated", { user: updatedMe });
  res.status(201).json({ message: msg });
});

app.patch("/api/messages/:messageId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { content?: string };
  const msg = editMessage(userId, String(req.params["messageId"] || ""), body.content || "");
  if (!msg) {
    res.status(403).json({ error: "Cannot edit this message." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:updated", { message: msg });
  res.json({ message: msg });
});

app.delete("/api/messages/:messageId", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const msg = deleteMessage(userId, String(req.params["messageId"] || ""));
  if (!msg) {
    res.status(403).json({ error: "Cannot delete this message." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:deleted", {
    messageId: msg.id,
    channelId: msg.channelId,
    threadParentId: msg.threadParentId,
  });
  res.json({ ok: true });
});

app.post("/api/messages/:messageId/react", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { emoji?: string; isSuper?: boolean };
  const msg = toggleReaction(
    userId,
    String(req.params["messageId"] || ""),
    body.emoji || "",
    Boolean(body.isSuper),
  );
  if (!msg) {
    res.status(400).json({ error: "Reaction failed." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:updated", { message: msg });
  res.json({ message: msg });
});

app.post("/api/messages/:messageId/pin", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const target = getState().messages[String(req.params["messageId"] || "")];
  if (target?.serverId && !hasPermission(userId, target.serverId, "pin_messages")) {
    res.status(403).json({ error: "You do not have permission to pin messages." });
    return;
  }
  const msg = togglePin(userId, String(req.params["messageId"] || ""));
  if (!msg) {
    res.status(400).json({ error: "Pin failed." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:updated", { message: msg });
  res.json({ message: msg });
});

app.post("/api/messages/:messageId/vote", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { optionId?: string };
  const msg = voteOnPoll(userId, String(req.params["messageId"] || ""), body.optionId || "");
  if (!msg) {
    res.status(400).json({ error: "Vote failed or poll has ended." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:updated", { message: msg });
  res.json({ message: msg });
});

app.patch("/api/messages/:messageId/forum", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { locked?: boolean; archived?: boolean; tags?: string[] };
  const msg = updateForumMeta(userId, String(req.params["messageId"] || ""), body);
  if (!msg) {
    res.status(403).json({ error: "Cannot update this forum post." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:updated", { message: msg });
  res.json({ message: msg });
});

app.get("/api/bookmarks", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ bookmarks: getBookmarkedMessages(userId) });
});

app.post("/api/messages/:messageId/bookmark", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const ids = toggleBookmark(userId, String(req.params["messageId"] || ""));
  if (!ids) {
    res.status(400).json({ error: "Could not bookmark message." });
    return;
  }
  const bookmarks = getBookmarkedMessages(userId);
  sendToUser(userId, "bookmarks:updated", { bookmarkIds: ids, bookmarks });
  res.json({ bookmarkIds: ids, bookmarks });
});

app.get("/api/scheduled", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ scheduledMessages: getUserScheduledMessages(userId) });
});

app.post("/api/scheduled", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { channelId?: string; content?: string; deliverAt?: number };
  const entry = scheduleMessage({
    authorId: userId,
    channelId: body.channelId || "",
    content: body.content || "",
    deliverAt: Number(body.deliverAt),
  });
  if (!entry) {
    res.status(400).json({ error: "Provide a message and a valid future time." });
    return;
  }
  res.status(201).json({ scheduledMessage: entry });
});

app.delete("/api/scheduled/:id", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const removed = deleteScheduledMessage(userId, String(req.params["id"] || ""));
  if (!removed) {
    res.status(404).json({ error: "Scheduled message not found." });
    return;
  }
  res.json({ ok: true, id: removed.id });
});

app.post("/api/scheduled/:id/send-now", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const removed = deleteScheduledMessage(userId, String(req.params["id"] || ""));
  if (!removed) {
    res.status(404).json({ error: "Scheduled message not found." });
    return;
  }
  const msg = createMessage({
    authorId: userId,
    channelId: removed.channelId,
    content: removed.content,
  });
  if (!msg) {
    res.status(400).json({ error: "Could not deliver message." });
    return;
  }
  broadcastToChannel(msg.channelId, "message:created", { message: msg });
  sendToUser(userId, "scheduled:sent", { scheduledId: removed.id, message: msg });
  res.json({ ok: true, message: msg });
});

app.post("/api/dms", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { targetUserId?: string };
  const result = openOrCreateDm(userId, body.targetUserId || "");
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("dm:created", { dm: result.dm }, new Set(result.dm.participantIds));
  res.json({ dm: result.dm });
});

app.post("/api/emojis", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { name?: string; symbol?: string; serverId?: string | null };
  const emoji = addCustomEmoji(body.name || "", body.symbol || "", body.serverId || null);
  if (!emoji) {
    res.status(400).json({ error: "Emoji symbol is required." });
    return;
  }
  broadcastEvent("emoji:created", { emoji });
  res.status(201).json({ emoji });
});

app.get("/api/search", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const q = typeof req.query["q"] === "string" ? req.query["q"] : "";
  const serverId = typeof req.query["serverId"] === "string" && req.query["serverId"] ? req.query["serverId"] : undefined;
  const channelId = typeof req.query["channelId"] === "string" && req.query["channelId"] ? req.query["channelId"] : undefined;
  const results = searchMessages(userId, q, { serverId, channelId });
  res.json({ results });
});

app.get("/api/mentions", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ mentions: getMentionsForUser(userId) });
});

// ---------------------------------------------------------------- Verification & Password Recovery
app.post("/api/auth/verification/resend", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const user = getUser(userId);
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  if (user.emailVerified) {
    res.json({ ok: true, alreadyVerified: true });
    return;
  }
  const issued = createEmailVerification(userId);
  if (!issued) {
    res.status(400).json({ error: "Could not issue verification code." });
    return;
  }
  const backend = getBackendStatus();
  res.json({
    ok: true,
    expiresAt: issued.expiresAt,
    deliveryMode: backend.supabaseConfigured ? "supabase" : "local-preview",
    message: backend.supabaseConfigured
      ? "Verification email queued via Supabase Auth."
      : "No email provider is connected in this workspace yet. Confirm using your verification code below.",
    previewCode: backend.supabaseConfigured ? undefined : issued.code,
  });
});

app.post("/api/auth/verification/confirm", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const code = String((req.body as { code?: string } | undefined)?.code || "");
  if (!verifyEmailWithCode(userId, code)) {
    res.status(400).json({ error: "Invalid or expired verification code." });
    return;
  }
  const user = getUser(userId);
  res.json({ ok: true, user });
});

app.post("/api/auth/recovery/request", requireSameOrigin, (req, res) => {
  const username = String((req.body as { username?: string } | undefined)?.username || "");
  if (!username.trim()) {
    res.status(400).json({ error: "Enter your username to request recovery." });
    return;
  }
  const result = createPasswordResetRequest(username);
  res.json({
    ok: result.ok,
    expiresAt: result.expiresAt,
    message:
      "If that local account exists, a recovery request has been logged. Connect Supabase Auth or ask the workspace Owner for reset assistance.",
  });
});

app.post("/api/auth/recovery/reset", requireSameOrigin, (req, res) => {
  const body = (req.body ?? {}) as { username?: string; code?: string; newPassword?: string };
  const result = resetLocalPassword(body.username || "", body.code || "", body.newPassword || "");
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------- Owner & Staff Administration
app.post("/api/owner/authenticate", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const accessCode = String((req.body as { accessCode?: string } | undefined)?.accessCode || "");
  const result = claimOrVerifyOwner(userId, accessCode);
  if (!result.ok) {
    res.status(403).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  sendToUser(userId, "me:updated", { user: result.user });
  res.json({
    ok: true,
    claimed: result.claimed,
    user: result.user,
    backendStatus: {
      ...getBackendStatus(),
      ownerClaimed: hasClaimedOwner(),
    },
  });
});

app.get("/api/owner/overview", (req, res) => {
  const userId = requireStaff(req, res);
  if (!userId) return;
  const me = getUser(userId);
  const isOwner = me?.platformRole === "owner";
  res.json({
    isOwner,
    backendStatus: {
      ...getBackendStatus(),
      ownerClaimed: hasClaimedOwner(),
    },
    users: getAllUsers().map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      avatar: u.avatar,
      platformRole: u.platformRole,
      coins: u.coins,
      xp: u.xp,
      level: u.level,
      suspended: u.suspended,
      suspendedReason: u.suspendedReason,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt,
    })),
    applications: listModeratorApplications(),
    reports: listReports(),
    auditLogs: isOwner ? getAuditLogs(100) : [],
    stats: {
      totalUsers: getAllUsers().length,
      totalServers: Object.keys(getState().servers).length,
      totalMessages: Object.keys(getState().messages).length,
      openReports: listReports().filter((r) => r.status === "open").length,
      pendingApplications: listModeratorApplications().filter((a) => a.status === "pending").length,
    },
  });
});

app.patch("/api/owner/users/:targetUserId/role", requireSameOrigin, (req, res) => {
  const actorId = requireOwner(req, res);
  if (!actorId) return;
  const targetUserId = String(req.params["targetUserId"] || "");
  const role = String((req.body as { role?: string } | undefined)?.role || "");
  if (role !== "member" && role !== "moderator" && role !== "admin") {
    res.status(400).json({ error: "Invalid role. Use member, moderator, or admin." });
    return;
  }
  const result = setPlatformRole(actorId, targetUserId, role as PlatformRole);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  sendToUser(targetUserId, "me:updated", { user: result.user });
  res.json({ user: toPublicMember(result.user) });
});

app.post("/api/owner/users/:targetUserId/suspend", requireSameOrigin, (req, res) => {
  const actorId = requireStaff(req, res);
  if (!actorId) return;
  const targetUserId = String(req.params["targetUserId"] || "");
  const body = (req.body ?? {}) as { suspended?: boolean; reason?: string };
  const result = setUserSuspended(actorId, targetUserId, Boolean(body.suspended), body.reason || "");
  if (!result.ok) {
    res.status(403).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  res.json({ user: toPublicMember(result.user) });
});

// ---------------------------------------------------------------- Moderator Applications & Reports
app.get("/api/applications", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const me = getUser(userId);
  const all = Boolean(me && isStaffRole(me.platformRole));
  res.json({ applications: listModeratorApplications(all ? undefined : userId) });
});

app.post("/api/applications", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { motivation?: string; experience?: string; availability?: string };
  const result = submitModeratorApplication(userId, {
    motivation: body.motivation || "",
    experience: body.experience || "",
    availability: body.availability || "",
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ application: result.application });
});

app.post("/api/applications/:id/review", requireSameOrigin, (req, res) => {
  const actorId = requireOwner(req, res);
  if (!actorId) return;
  const body = (req.body ?? {}) as { decision?: string; reviewNote?: string };
  if (body.decision !== "approved" && body.decision !== "rejected") {
    res.status(400).json({ error: "Decision must be approved or rejected." });
    return;
  }
  const result = reviewModeratorApplication(
    actorId,
    String(req.params["id"] || ""),
    body.decision,
    body.reviewNote || "",
  );
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  if (result.promotedUser) {
    broadcastEvent("member:updated", toPublicMember(result.promotedUser));
    sendToUser(result.promotedUser.id, "me:updated", { user: result.promotedUser });
  }
  res.json({ application: result.application });
});

app.post("/api/reports", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as {
    targetType?: string;
    targetId?: string;
    targetUserId?: string | null;
    channelId?: string | null;
    reason?: string;
    details?: string;
  };
  const result = submitReport(userId, {
    targetType: (body.targetType === "message" ? "message" : "user") as ReportTargetType,
    targetId: body.targetId || "",
    targetUserId: body.targetUserId ?? null,
    channelId: body.channelId ?? null,
    reason: body.reason || "",
    details: body.details || "",
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ report: result.report });
});

app.get("/api/reports", (req, res) => {
  const userId = requireStaff(req, res);
  if (!userId) return;
  res.json({ reports: listReports() });
});

app.post("/api/reports/:id/resolve", requireSameOrigin, (req, res) => {
  const actorId = requireStaff(req, res);
  if (!actorId) return;
  const body = (req.body ?? {}) as { status?: string; resolutionNote?: string };
  if (body.status !== "resolved" && body.status !== "dismissed") {
    res.status(400).json({ error: "Status must be resolved or dismissed." });
    return;
  }
  const result = resolveReport(actorId, String(req.params["id"] || ""), body.status, body.resolutionNote || "");
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ report: result.report });
});

// ---------------------------------------------------------------- Friends & Group Messages
app.get("/api/friends", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ friends: listUserFriends(userId) });
});

app.post("/api/friends/request", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const targetUserId = String((req.body as { targetUserId?: string } | undefined)?.targetUserId || "");
  const result = sendFriendRequest(userId, targetUserId);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  sendToUser(userId, "friend:updated", { friendship: result.friendship });
  sendToUser(targetUserId, "friend:updated", { friendship: result.friendship });
  sendToUser(targetUserId, "notification:created", { notification: result.notification });
  const updatedMe = getUser(userId);
  if (updatedMe) sendToUser(userId, "me:updated", { user: updatedMe });
  res.status(201).json({ friendship: result.friendship });
});

app.post("/api/friends/:id/respond", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const action = String((req.body as { action?: string } | undefined)?.action || "");
  if (action !== "accept" && action !== "decline") {
    res.status(400).json({ error: "Action must be accept or decline." });
    return;
  }
  const result = respondFriendRequest(userId, String(req.params["id"] || ""), action);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  sendToUser(result.friendship.requesterId, "friend:updated", { friendship: result.friendship });
  sendToUser(result.friendship.recipientId, "friend:updated", { friendship: result.friendship });
  if (result.notification) {
    sendToUser(result.friendship.requesterId, "notification:created", { notification: result.notification });
  }
  res.json({ friendship: result.friendship });
});

app.delete("/api/friends/:id", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const removed = removeFriendship(userId, String(req.params["id"] || ""));
  if (!removed) {
    res.status(404).json({ error: "Friendship not found." });
    return;
  }
  sendToUser(removed.requesterId, "friend:removed", { id: removed.id });
  sendToUser(removed.recipientId, "friend:removed", { id: removed.id });
  res.json({ ok: true, id: removed.id });
});

app.post("/api/dms/group", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const body = (req.body ?? {}) as { participantIds?: string[]; name?: string };
  const participantIds = Array.isArray(body.participantIds)
    ? body.participantIds.filter((id): id is string => typeof id === "string")
    : [];
  const result = createGroupDm(userId, participantIds, body.name || "");
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("dm:created", { dm: result.dm }, new Set(result.dm.participantIds));
  res.status(201).json({ dm: result.dm });
});

// ---------------------------------------------------------------- Persistent Notifications
app.get("/api/notifications", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  res.json({ notifications: getUserNotifications(userId) });
});

app.post("/api/notifications/:id/read", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  markNotificationRead(userId, String(req.params["id"] || ""));
  res.json({ ok: true });
});

app.post("/api/notifications/read-all", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const count = markAllNotificationsRead(userId);
  res.json({ ok: true, count });
});

app.delete("/api/notifications", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  clearUserNotifications(userId);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- OPERON Shop & Quests
app.get("/api/shop", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const me = getUser(userId);
  res.json({
    items: getState().shopItems,
    coins: me?.coins ?? 0,
    ownedShopItemIds: me?.ownedShopItemIds ?? [],
  });
});

app.post("/api/shop/:itemId/purchase", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = purchaseShopItem(userId, String(req.params["itemId"] || ""));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  sendToUser(userId, "me:updated", { user: result.user });
  sendToUser(userId, "notification:created", { notification: result.notification });
  res.json({ user: result.user, item: result.item, notification: result.notification });
});

app.post("/api/shop/:itemId/equip", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = equipShopItem(userId, String(req.params["itemId"] || ""));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  sendToUser(userId, "me:updated", { user: result.user });
  res.json({ user: result.user });
});

app.get("/api/quests", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const me = getUser(userId);
  res.json({
    quests: getState().quests,
    questProgress: me?.questProgress ?? {},
    xp: me?.xp ?? 0,
    level: me?.level ?? 1,
    coins: me?.coins ?? 0,
  });
});

app.post("/api/quests/:questId/claim", requireSameOrigin, (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = claimQuestReward(userId, String(req.params["questId"] || ""));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  broadcastEvent("member:updated", toPublicMember(result.user));
  sendToUser(userId, "me:updated", { user: result.user });
  sendToUser(userId, "notification:created", { notification: result.notification });
  res.json({ user: result.user, quest: result.quest, notification: result.notification });
});

// ---------------------------------------------------------------- Safe File Uploads
app.post(
  "/api/uploads",
  requireSameOrigin,
  express.raw({ type: "*/*", limit: MAX_UPLOAD_BYTES }),
  (req, res) => {
    const userId = requireUser(req, res);
    if (!userId) return;

    const buf = req.body as Buffer;
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      res.status(400).json({ error: "File body is empty." });
      return;
    }

    const rawMime = String(req.headers["content-type"] || "application/octet-stream")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const rawName = String(req.headers["x-file-name"] || "attachment");
    let decodedName = "attachment";
    try {
      decodedName = decodeURIComponent(rawName);
    } catch {
      decodedName = rawName;
    }
    const safeName = decodedName.replace(/[/\\:*?"<>|\r\n]/g, "_").slice(0, 120) || "attachment";
    const kind = ALLOWED_MEDIA_MIMES[rawMime] || "file";
    const storedMime = ALLOWED_MEDIA_MIMES[rawMime] ? rawMime : "application/octet-stream";

    const id = makeId("upl");
    const diskName = `${id}-${crypto.randomBytes(6).toString("hex")}.bin`;
    const targetPath = path.resolve(UPLOADS_DIR, diskName);
    if (!targetPath.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
      res.status(400).json({ error: "Invalid upload path." });
      return;
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(targetPath, buf);

    const attachment = saveUploadMeta({
      id,
      diskName,
      name: safeName,
      mimeType: storedMime,
      size: buf.length,
      kind,
      uploaderId: userId,
    });
    res.status(201).json({ attachment });
  },
);

app.get("/api/uploads/:uploadId", (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const uploadId = String(req.params["uploadId"] || "");
  if (!isValidUploadId(uploadId)) {
    res.status(400).json({ error: "Invalid upload ID." });
    return;
  }
  const meta = getUploadMeta(uploadId);
  if (!meta) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, meta.diskName);
  if (!resolved.startsWith(`${UPLOADS_DIR}${path.sep}`) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: "File missing." });
    return;
  }

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", meta.mimeType);
  if (meta.kind === "file") {
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${meta.name.replace(/"/g, "")}"`,
    );
  }
  fs.createReadStream(resolved).pipe(res);
});

registerV3Routes(app, {
  requireSameOrigin,
  requireUser,
  requireStaff,
  requireOwner,
  broadcastEvent,
  sendToUser,
});

// ---------------------------------------------------------------- Server Startup
async function startServer() {
  const port = Number(process.env["PORT"] || 3000);
  if (process.env["NODE_ENV"] !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    // Vite 8 middleware mode still injects /@vite/client which tries to open an
    // HMR WebSocket even when hmr:false and ws:false are configured. Keep all
    // client exports (updateStyle, removeStyle, createHotContext, etc.) intact
    // and only disable the unconditional transport.connect() call.
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);/,
            "/* HMR disabled */ void 0;",
          )
          .replace(
            /else throw new SendBeforeConnectError\("send was called before connect"\);/,
            "else return;",
          );
        res.setHeader("Content-Type", "application/javascript");
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve("dist");
    app.use("/src/assets/images", express.static(path.resolve("src/assets/images")));
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = http.createServer(app);
  attachWebSocketServer(httpServer);

  const g = globalThis as typeof globalThis & { __operonSchedulerTimer?: ReturnType<typeof setInterval> };
  if (g.__operonSchedulerTimer) clearInterval(g.__operonSchedulerTimer);
  g.__operonSchedulerTimer = setInterval(() => {
    const delivered = flushDueScheduledMessages();
    for (const msg of delivered) {
      broadcastToChannel(msg.channelId, "message:created", { message: msg });
      sendToUser(msg.authorId, "scheduled:sent", { message: msg });
    }
  }, 5000);

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
