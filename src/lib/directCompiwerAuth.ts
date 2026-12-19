import type { CompiwerDevice, CompiwerIdentity, PendingLogin } from "../types.ts";

export const DEFAULT_ACCOUNTS_URL = "https://accounts.compiwer.ai";

const DIRECT_TOKEN_KEY = "operon_compiwer_token";
const DIRECT_DEVICE_KEY = "operon_compiwer_device_id";
const DIRECT_PENDING_KEY = "operon_compiwer_pending";

interface StoredDirectPending extends PendingLogin {
  pollSecret: string;
}

export function getDirectToken(): string | null {
  try {
    return localStorage.getItem(DIRECT_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getDirectDeviceId(): string | null {
  try {
    return localStorage.getItem(DIRECT_DEVICE_KEY);
  } catch {
    return null;
  }
}

export function saveDirectSession(token: string, deviceId: string): void {
  try {
    localStorage.setItem(DIRECT_TOKEN_KEY, token);
    localStorage.setItem(DIRECT_DEVICE_KEY, deviceId);
  } catch {
    // Ignore storage errors
  }
}

export function clearDirectSession(): void {
  try {
    localStorage.removeItem(DIRECT_TOKEN_KEY);
    localStorage.removeItem(DIRECT_DEVICE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getDirectPending(): StoredDirectPending | null {
  try {
    const raw = sessionStorage.getItem(DIRECT_PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDirectPending;
    if (!parsed?.loginId || !parsed?.pollSecret || !parsed?.expiresAt) return null;
    if (parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(DIRECT_PENDING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDirectPending(pending: StoredDirectPending): void {
  try {
    sessionStorage.setItem(DIRECT_PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Ignore storage errors
  }
}

export function clearDirectPending(): void {
  try {
    sessionStorage.removeItem(DIRECT_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildDirectLoginUrl(loginId: string, provider: string): string {
  const url = new URL(`/login/${encodeURIComponent(loginId)}`, DEFAULT_ACCOUNTS_URL);
  if (provider === "discord" || provider === "github") {
    url.searchParams.set("provider", provider);
  }
  return url.toString();
}

export async function directHealthCheck(): Promise<{
  reachable: boolean;
  providers: string[];
  accountsUrl: string;
}> {
  try {
    const resp = await fetch(`${DEFAULT_ACCOUNTS_URL}/health`, {
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { reachable: false, providers: [], accountsUrl: DEFAULT_ACCOUNTS_URL };
    }
    const data = (await resp.json()) as { providers?: unknown };
    const providers = Array.isArray(data.providers)
      ? data.providers.filter((p): p is string => typeof p === "string")
      : [];
    return { reachable: true, providers, accountsUrl: DEFAULT_ACCOUNTS_URL };
  } catch {
    return { reachable: false, providers: [], accountsUrl: DEFAULT_ACCOUNTS_URL };
  }
}

export async function directFetchMe(token: string): Promise<{
  unauthorized: boolean;
  user: { id: string; name: string; email: string; avatar: string } | null;
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
}> {
  const resp = await fetch(`${DEFAULT_ACCOUNTS_URL}/me`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (resp.status === 401) {
    return { unauthorized: true, user: null, identities: [], devices: [] };
  }
  if (!resp.ok) {
    throw new Error("Could not load Compiwer profile.");
  }
  const data = (await resp.json()) as {
    user?: { id?: string; name?: string; email?: string; avatar?: string };
    identities?: CompiwerIdentity[];
    devices?: CompiwerDevice[];
  };
  return {
    unauthorized: false,
    user: data.user?.id
      ? {
          id: data.user.id,
          name: data.user.name || "Compiwer User",
          email: data.user.email || "",
          avatar: data.user.avatar || "",
        }
      : null,
    identities: Array.isArray(data.identities) ? data.identities : [],
    devices: Array.isArray(data.devices) ? data.devices : [],
  };
}

export async function directStartLogin(
  provider: "" | "discord" | "github",
): Promise<StoredDirectPending> {
  const resp = await fetch(`${DEFAULT_ACCOUNTS_URL}/auth/device`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      device_name: "Operon Connect",
      platform: "web",
      provider,
    }),
  });
  if (!resp.ok) {
    throw new Error("Compiwer accounts could not start sign-in.");
  }
  const data = (await resp.json()) as {
    login_id?: string;
    poll_secret?: string;
    interval?: number;
    expires_in?: number;
  };
  if (!data.login_id || !data.poll_secret) {
    throw new Error("Invalid response from Compiwer accounts.");
  }
  const pending: StoredDirectPending = {
    loginId: data.login_id,
    pollSecret: data.poll_secret,
    url: buildDirectLoginUrl(data.login_id, provider),
    provider,
    link: false,
    interval: typeof data.interval === "number" && data.interval >= 1 ? data.interval : 2,
    expiresAt: Date.now() + ((typeof data.expires_in === "number" && data.expires_in > 0 ? data.expires_in : 600) * 1000),
  };
  saveDirectPending(pending);
  return pending;
}

export async function directPollLogin(
  loginId: string,
  pollSecret: string,
): Promise<{
  status?: string;
  message?: string;
  session_token?: string;
  device_id?: string;
  user?: { id?: string; name?: string; email?: string; avatar?: string };
  identities?: CompiwerIdentity[];
  devices?: CompiwerDevice[];
}> {
  const resp = await fetch(`${DEFAULT_ACCOUNTS_URL}/auth/device/poll`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      login_id: loginId,
      poll_secret: pollSecret,
    }),
  });
  if (resp.status === 404) {
    return { status: "expired" };
  }
  if (!resp.ok) {
    throw new Error("Could not check sign-in status.");
  }
  return (await resp.json()) as {
    status?: string;
    message?: string;
    session_token?: string;
    device_id?: string;
    user?: { id?: string; name?: string; email?: string; avatar?: string };
    identities?: CompiwerIdentity[];
    devices?: CompiwerDevice[];
  };
}

export async function directLogout(token: string): Promise<void> {
  try {
    await fetch(`${DEFAULT_ACCOUNTS_URL}/auth/logout`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Clear local session even if remote revocation fails
  }
  clearDirectSession();
  clearDirectPending();
}

export async function directRevokeDevice(token: string, deviceId: string): Promise<boolean> {
  const resp = await fetch(`${DEFAULT_ACCOUNTS_URL}/devices/${encodeURIComponent(deviceId)}/revoke`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  return resp.ok;
}
