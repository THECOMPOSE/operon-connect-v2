import crypto from "node:crypto";

const DEFAULT_ACCOUNTS_URL = "https://accounts.compiwer.ai";
const MAX_PENDING_LOGINS = 1000;
const MAX_SESSIONS = 5000;
const DEFAULT_LOGIN_TTL_MS = 10 * 60 * 1000;
const MAX_LOGIN_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ALLOWED_PROVIDERS = new Set(["", "discord", "github"]);

export const SESSION_COOKIE_NAME = "operon_session";
export const LOGIN_NONCE_COOKIE_NAME = "operon_login_nonce";
export const LOGIN_ID_COOKIE_NAME = "operon_login_id";

export interface PendingLoginEntry {
  loginId: string;
  pollSecret: string;
  nonceHash: string;
  url: string;
  provider: string;
  link: boolean;
  interval: number;
  expiresAt: number;
}

export type SessionAuthType = "compiwer" | "local" | "passkey";

export interface SessionEntry {
  token: string;
  deviceId: string;
  authType: SessionAuthType;
  operonUserId?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __operonPendingLogins?: Map<string, PendingLoginEntry>;
  __operonSessions?: Map<string, SessionEntry>;
};

const pendingLogins = (globalStore.__operonPendingLogins ??= new Map<string, PendingLoginEntry>());
const sessions = (globalStore.__operonSessions ??= new Map<string, SessionEntry>());

export function getAccountsBaseUrl(): string {
  const raw = (process.env["COMPIWER_ACCOUNTS_URL"] || DEFAULT_ACCOUNTS_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") {
      return DEFAULT_ACCOUNTS_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_ACCOUNTS_URL;
  }
}

export function buildCompiwerLoginUrl(loginId: string, provider: string): string {
  const base = getAccountsBaseUrl();
  const url = new URL(`/login/${encodeURIComponent(loginId)}`, base);
  if (provider === "discord" || provider === "github") {
    url.searchParams.set("provider", provider);
  }
  return url.toString();
}

export function sanitizeProvider(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return ALLOWED_PROVIDERS.has(normalized) ? normalized : null;
}

export function isValidDeviceId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

export function isValidLoginId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function getExpectedOrigins(forwardedHost?: string, hostHeader?: string): Set<string> {
  const origins = new Set<string>();
  const appUrl = (process.env["APP_URL"] || "").trim();
  if (appUrl && appUrl !== "MY_APP_URL") {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const hostCandidates = [forwardedHost, hostHeader];
  for (const raw of hostCandidates) {
    const host = (raw || "").split(",")[0]?.trim();
    if (!host || !/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host)) continue;
    origins.add(`https://${host}`);
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      origins.add(`http://${host}`);
    }
  }
  return origins;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  forwardedHost: string | undefined,
  hostHeader: string | undefined,
): boolean {
  if (!originHeader) return false;
  const allowed = getExpectedOrigins(forwardedHost, hostHeader);
  return allowed.has(originHeader);
}

function pruneMap<T extends { expiresAt: number }>(map: Map<string, T>, maxSize: number): void {
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (entry.expiresAt <= now) {
      map.delete(key);
    }
  }
  while (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
}

export function savePendingLogin(input: {
  loginId: string;
  pollSecret: string;
  url: string;
  provider: string;
  link: boolean;
  interval?: number;
  expiresInSeconds?: number;
}): { nonce: string; entry: PendingLoginEntry } {
  pruneMap(pendingLogins, MAX_PENDING_LOGINS);
  const nonce = crypto.randomBytes(32).toString("hex");
  const ttlMs =
    typeof input.expiresInSeconds === "number" && input.expiresInSeconds > 0
      ? Math.min(input.expiresInSeconds * 1000, MAX_LOGIN_TTL_MS)
      : DEFAULT_LOGIN_TTL_MS;
  const interval =
    typeof input.interval === "number" && input.interval >= 1 && input.interval <= 10
      ? input.interval
      : 2;

  const entry: PendingLoginEntry = {
    loginId: input.loginId,
    pollSecret: input.pollSecret,
    nonceHash: sha256Hex(nonce),
    url: input.url,
    provider: input.provider,
    link: input.link,
    interval,
    expiresAt: Date.now() + ttlMs,
  };
  pendingLogins.set(input.loginId, entry);
  return { nonce, entry };
}

export function getVerifiedPendingLogin(
  loginId: string | undefined,
  nonceCookie: string | undefined,
): PendingLoginEntry | null {
  if (!loginId || !nonceCookie || !isValidLoginId(loginId)) return null;
  const entry = pendingLogins.get(loginId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    pendingLogins.delete(loginId);
    return null;
  }
  if (!safeEqualHex(entry.nonceHash, sha256Hex(nonceCookie))) {
    return null;
  }
  return entry;
}

export function deletePendingLogin(loginId: string | undefined): void {
  if (loginId) pendingLogins.delete(loginId);
}

export function createSession(
  token: string,
  deviceId: string,
  operonUserId?: string,
  authType: SessionAuthType = "compiwer",
): string {
  pruneMap(sessions, MAX_SESSIONS);
  const sessionId = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    token,
    deviceId,
    authType,
    operonUserId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return sessionId;
}

export function setSessionOperonUser(sessionId: string | undefined, operonUserId: string): void {
  if (!sessionId) return;
  const entry = sessions.get(sessionId);
  if (entry) {
    entry.operonUserId = operonUserId;
  }
}

export function getSession(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export interface CompiwerHealth {
  reachable: boolean;
  providers: string[];
  accountsUrl: string;
}

export async function fetchCompiwerHealth(): Promise<CompiwerHealth> {
  const accountsUrl = getAccountsBaseUrl();
  try {
    const resp = await fetch(`${accountsUrl}/health`, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { reachable: false, providers: [], accountsUrl };
    }
    const data = (await resp.json()) as { providers?: unknown };
    const providers = Array.isArray(data.providers)
      ? data.providers.filter((p): p is string => typeof p === "string")
      : [];
    return { reachable: true, providers, accountsUrl };
  } catch {
    return { reachable: false, providers: [], accountsUrl };
  }
}

export async function callCompiwer(
  pathname: string,
  options: {
    method?: string;
    token?: string;
    body?: Record<string, unknown>;
  } = {},
): Promise<Response> {
  const base = getAccountsBaseUrl();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }
  let body: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  return fetch(`${base}${pathname}`, {
    method: options.method || "GET",
    headers,
    body,
    signal: AbortSignal.timeout(12000),
  });
}
