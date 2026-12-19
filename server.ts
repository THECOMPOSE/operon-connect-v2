import path from "node:path";
import express from "express";
import type { Request, Response, NextFunction } from "express";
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
} from "./server/compiwerAuth.ts";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

const SESSION_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/",
};

const LOGIN_COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/api/auth",
};

function clearLoginCookies(res: Response): void {
  res.clearCookie(LOGIN_ID_COOKIE_NAME, LOGIN_COOKIE_OPTS);
  res.clearCookie(LOGIN_NONCE_COOKIE_NAME, LOGIN_COOKIE_OPTS);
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

function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const val = cookies?.[name];
  return typeof val === "string" ? val : undefined;
}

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

  try {
    const meResp = await callCompiwer("/me", { token: session.token });
    if (meResp.status === 401) {
      deleteSession(sessionId);
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS);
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
    if (!meResp.ok) {
      res.status(500).json({ error: "Could not load Compiwer profile." });
      return;
    }
    const profile = (await meResp.json()) as {
      user?: unknown;
      identities?: unknown;
      devices?: unknown;
    };
    res.json({
      ...health,
      signedIn: true,
      user: profile.user ?? null,
      identities: Array.isArray(profile.identities) ? profile.identities : [],
      devices: Array.isArray(profile.devices) ? profile.devices : [],
      pendingLogin,
    });
  } catch {
    res.json({
      ...health,
      reachable: false,
      signedIn: true,
      user: null,
      identities: [],
      devices: [],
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

  // Cancel any previous verified pending login from this browser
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
        device_name: "Operon Connect v2",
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
      user?: unknown;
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

      const newSessionId = createSession(data.session_token, data.device_id);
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
    try {
      await callCompiwer("/auth/logout", { method: "POST", token: session.token });
    } catch {
      // Clear local session even if remote revocation times out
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
  if (!session) {
    res.status(401).json({ error: "Not signed in." });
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
  if (!session) {
    res.status(401).json({ error: "Not signed in." });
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
      const errData = (await resp.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      res.status(400).json({ error: errData.error?.message || "Could not unlink provider." });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Could not reach accounts.compiwer.ai." });
  }
});

async function startServer() {
  const port = Number(process.env["PORT"] || 3000);
  if (process.env["NODE_ENV"] !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve("dist");
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
