import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { AuthView } from "./components/AuthView.tsx";
import { Workspace } from "./components/Workspace.tsx";
import {
  DEFAULT_ACCOUNTS_URL,
  clearDirectPending,
  clearDirectSession,
  directFetchMe,
  directHealthCheck,
  directLogout,
  directPollLogin,
  directRevokeDevice,
  directStartLogin,
  getDirectDeviceId,
  getDirectPending,
  getDirectToken,
  saveDirectSession,
} from "./lib/directCompiwerAuth.ts";
import type {
  AuthSource,
  AuthStatusResponse,
  CompiwerDevice,
  CompiwerIdentity,
  PasskeySummary,
  PendingLogin,
} from "./types.ts";

interface DirectUser {
  id: string;
  name: string;
  email: string;
  avatar: string;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"server" | "direct">("server");
  const [reachable, setReachable] = useState(true);
  const [accountsUrl, setAccountsUrl] = useState(DEFAULT_ACCOUNTS_URL);
  const [providers, setProviders] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [authSource, setAuthSource] = useState<AuthSource>("compiwer");
  const [directUser, setDirectUser] = useState<DirectUser | null>(null);
  const [identities, setIdentities] = useState<CompiwerIdentity[]>([]);
  const [devices, setDevices] = useState<CompiwerDevice[]>([]);
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [pendingLogin, setPendingLogin] = useState<PendingLogin | null>(null);
  const [starting, setStarting] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  const popupRef = useRef<Window | null>(null);

  const loadDirectStatus = useCallback(async () => {
    setAuthMode("direct");
    const health = await directHealthCheck();
    setReachable(health.reachable);
    setAccountsUrl(health.accountsUrl);
    setProviders(health.providers);

    const savedPending = getDirectPending();
    if (savedPending) {
      setPendingLogin({
        loginId: savedPending.loginId,
        url: savedPending.url,
        provider: savedPending.provider,
        link: savedPending.link,
        interval: savedPending.interval,
        expiresAt: savedPending.expiresAt,
      });
      setSecondsRemaining(Math.max(0, Math.floor((savedPending.expiresAt - Date.now()) / 1000)));
    } else {
      setPendingLogin(null);
    }

    const token = getDirectToken();
    if (!token) {
      setSignedIn(false);
      setDirectUser(null);
      setIdentities([]);
      setDevices([]);
      setLoading(false);
      return;
    }

    try {
      const me = await directFetchMe(token);
      if (me.unauthorized) {
        clearDirectSession();
        setSignedIn(false);
        setDirectUser(null);
        setIdentities([]);
        setDevices([]);
      } else {
        setSignedIn(true);
        setAuthSource("compiwer");
        setDirectUser(me.user);
        setIdentities(me.identities);
        setDevices(me.devices);
      }
    } catch {
      setError("Could not verify your Compiwer session.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const resp = await fetch("/api/auth/status", { credentials: "include" });
      if (resp.status === 404 || resp.status === 405) {
        // Static hosting (e.g. Vercel on operon.compiwer.ai) without server.ts
        await loadDirectStatus();
        return;
      }
      if (!resp.ok) {
        throw new Error("Failed to check sign-in status.");
      }
      const data = (await resp.json()) as AuthStatusResponse;
      setAuthMode("server");
      setReachable(data.reachable);
      setAccountsUrl(data.accountsUrl || DEFAULT_ACCOUNTS_URL);
      setProviders(data.providers || []);
      setSignedIn(Boolean(data.signedIn));
      setAuthSource(data.authSource || "compiwer");
      setIdentities(data.identities || []);
      setDevices(data.devices || []);
      setPasskeys(data.passkeys || []);
      setPendingLogin(data.pendingLogin);
      if (data.pendingLogin) {
        setSecondsRemaining(
          Math.max(0, Math.floor((data.pendingLogin.expiresAt - Date.now()) / 1000)),
        );
      }
      setLoading(false);
    } catch {
      await loadDirectStatus();
    }
  }, [loadDirectStatus]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!pendingLogin) {
      setSecondsRemaining(0);
      return;
    }
    const tick = () => {
      setSecondsRemaining(
        Math.max(0, Math.floor((pendingLogin.expiresAt - Date.now()) / 1000)),
      );
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pendingLogin]);

  useEffect(() => {
    if (!pendingLogin) return;
    let cancelled = false;

    const poll = async () => {
      try {
        if (authMode === "direct") {
          const stored = getDirectPending();
          if (!stored) {
            setPendingLogin(null);
            return;
          }
          const data = await directPollLogin(stored.loginId, stored.pollSecret);
          if (cancelled || data.status === "pending") return;

          popupRef.current?.close();
          popupRef.current = null;
          clearDirectPending();
          setPendingLogin(null);
          setPopupBlocked(false);

          if (data.status === "done" && data.session_token && data.device_id) {
            saveDirectSession(data.session_token, data.device_id);
            setSignedIn(true);
            setAuthSource("compiwer");
            if (data.user?.id) {
              setDirectUser({
                id: data.user.id,
                name: data.user.name || "Compiwer User",
                email: data.user.email || "",
                avatar: data.user.avatar || "",
              });
            }
            setIdentities(data.identities || []);
            setDevices(data.devices || []);
            setError(null);
            void loadDirectStatus();
          } else if (data.status === "failed") {
            setError(data.message || "Sign-in was not completed.");
          } else if (data.status === "expired") {
            setError("The sign-in link expired. Please try again.");
          }
          return;
        }

        const resp = await fetch("/api/auth/poll", {
          method: "POST",
          credentials: "include",
        });
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as {
          status?: string;
          message?: string;
          identities?: CompiwerIdentity[];
          devices?: CompiwerDevice[];
        };

        if (data.status === "pending") return;

        popupRef.current?.close();
        popupRef.current = null;
        setPendingLogin(null);
        setPopupBlocked(false);

        if (data.status === "done") {
          setSignedIn(true);
          setAuthSource("compiwer");
          setIdentities(data.identities || []);
          setDevices(data.devices || []);
          setError(null);
          void fetchStatus();
        } else if (data.status === "linked") {
          setError(null);
          await fetchStatus();
        } else if (data.status === "failed") {
          setError(data.message || "Sign-in was not completed.");
        } else if (data.status === "expired") {
          setError("The sign-in link expired. Please try again.");
        }
      } catch {
        // Retry on the next interval
      }
    };

    const intervalMs = Math.max(1500, (pendingLogin.interval || 2) * 1000);
    const timer = window.setInterval(() => {
      void poll();
    }, intervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pendingLogin, authMode, fetchStatus, loadDirectStatus]);

  const startLogin = useCallback(
    async (provider: "" | "discord" | "github") => {
      setError(null);
      setPopupBlocked(false);
      setStarting(true);

      // Open the popup synchronously inside the click gesture so Safari/Chrome don't block it
      const prePopup = window.open("about:blank", "compiwer_login", "width=480,height=680");
      if (!prePopup) {
        setPopupBlocked(true);
      } else {
        popupRef.current = prePopup;
      }

      try {
        let nextPending: PendingLogin;

        if (authMode === "direct") {
          const created = await directStartLogin(provider);
          nextPending = {
            loginId: created.loginId,
            url: created.url,
            provider: created.provider,
            link: created.link,
            interval: created.interval,
            expiresAt: created.expiresAt,
          };
        } else {
          const resp = await fetch("/api/auth/start", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider, link: false }),
          });
          if (resp.status === 404 || resp.status === 405) {
            setAuthMode("direct");
            const created = await directStartLogin(provider);
            nextPending = {
              loginId: created.loginId,
              url: created.url,
              provider: created.provider,
              link: created.link,
              interval: created.interval,
              expiresAt: created.expiresAt,
            };
          } else {
            const data = (await resp.json().catch(() => ({}))) as Partial<PendingLogin> & {
              error?: string;
            };
            if (!resp.ok || !data.url || !data.loginId) {
              throw new Error(data.error || "Could not start sign-in.");
            }
            nextPending = {
              loginId: data.loginId,
              url: data.url,
              provider: data.provider || "",
              link: Boolean(data.link),
              interval: data.interval || 2,
              expiresAt: data.expiresAt || Date.now() + 10 * 60 * 1000,
            };
          }
        }

        setPendingLogin(nextPending);
        setSecondsRemaining(
          Math.max(0, Math.floor((nextPending.expiresAt - Date.now()) / 1000)),
        );

        if (prePopup && !prePopup.closed) {
          prePopup.location.href = nextPending.url;
        } else {
          const fallbackPopup = window.open(
            nextPending.url,
            "compiwer_login",
            "width=480,height=680",
          );
          if (!fallbackPopup) {
            setPopupBlocked(true);
          } else {
            popupRef.current = fallbackPopup;
            setPopupBlocked(false);
          }
        }
      } catch (err) {
        if (prePopup && !prePopup.closed) prePopup.close();
        popupRef.current = null;
        setError(err instanceof Error ? err.message : "Could not start sign-in.");
      } finally {
        setStarting(false);
      }
    },
    [authMode],
  );

  const handleCancelLogin = useCallback(async () => {
    popupRef.current?.close();
    popupRef.current = null;
    setPendingLogin(null);
    setPopupBlocked(false);
    setError(null);
    if (authMode === "direct") {
      clearDirectPending();
      return;
    }
    try {
      await fetch("/api/auth/cancel", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignore cancel errors
    }
  }, [authMode]);

  const handleLogout = useCallback(async () => {
    if (authMode === "direct") {
      const token = getDirectToken();
      if (token) await directLogout(token);
      else clearDirectSession();
      setDirectUser(null);
    } else {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
    }
    setSignedIn(false);
    setIdentities([]);
    setDevices([]);
    setPasskeys([]);
    setPendingLogin(null);
  }, [authMode]);

  const handleRevokeDevice = useCallback(
    async (deviceId: string) => {
      if (authMode === "direct") {
        const token = getDirectToken();
        if (!token) return;
        const ok = await directRevokeDevice(token, deviceId);
        if (!ok) return;
        if (deviceId === getDirectDeviceId()) {
          clearDirectSession();
          setSignedIn(false);
          setDirectUser(null);
          setIdentities([]);
          setDevices([]);
        } else {
          await loadDirectStatus();
        }
        return;
      }

      const resp = await fetch(`/api/auth/devices/${encodeURIComponent(deviceId)}/revoke`, {
        method: "POST",
        credentials: "include",
      });
      if (!resp.ok) return;
      const data = (await resp.json().catch(() => ({}))) as { revokedCurrent?: boolean };
      if (data.revokedCurrent) {
        setSignedIn(false);
        setIdentities([]);
        setDevices([]);
        setPasskeys([]);
      } else {
        await fetchStatus();
      }
    },
    [authMode, fetchStatus, loadDirectStatus],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f14]">
        <Loader2 className="h-6 w-6 animate-spin text-[#5b73e8]" />
      </div>
    );
  }

  if (signedIn && authMode === "direct") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f14] px-5 py-10 text-[#f1f3f8]">
        <main className="w-full max-w-lg space-y-5 rounded-2xl border border-[#232834] bg-[#14171f] p-7 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {directUser?.avatar ? (
                <img
                  src={directUser.avatar}
                  alt={directUser.name}
                  className="h-12 w-12 rounded-full border border-[#2d3446] object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#5b73e8] text-base font-semibold text-white">
                  {(directUser?.name || "C").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold">
                  {directUser?.name || "Compiwer Account"}
                </h1>
                <p className="truncate text-xs text-[#8d96a8]">
                  {directUser?.email || "Signed in via accounts.compiwer.ai"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#2a3040] bg-[#1a1f2b] px-3 py-2 text-xs font-medium text-[#e4e8f2] hover:bg-[#232938]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#28324a] bg-[#0f131b] p-3.5 text-xs leading-relaxed text-[#a9b4cb]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7b96ff]" />
            <p>
              You are signed in with Compiwer directly because this domain is serving a static frontend without the Node/Express chat server. Host the backend server to enable live channels, WebSockets, local accounts, and passkeys.
            </p>
          </div>

          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#7c8599]">
              Connected Providers
            </h2>
            {identities.length > 0 ? (
              <div className="divide-y divide-[#222836] rounded-xl border border-[#232834] bg-[#0f1218]">
                {identities.map((id) => (
                  <div
                    key={`${id.provider}-${id.username}`}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium capitalize text-[#eef1f8]">{id.provider}</span>
                    <span className="text-xs text-[#8d96a8]">{id.username || id.email}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#7c8599]">No linked providers returned.</p>
            )}
          </div>

          {devices.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#7c8599]">
                Active Devices
              </h2>
              <div className="divide-y divide-[#222836] rounded-xl border border-[#232834] bg-[#0f1218]">
                {devices.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#e4e8f2]">
                        {d.name} {d.current || d.id === getDirectDeviceId() ? "· This device" : ""}
                      </p>
                      <p className="text-[#7c8599]">{d.platform}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevokeDevice(d.id)}
                      title="Revoke device"
                      className="rounded-lg p-1.5 text-[#8d96a8] hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  if (signedIn) {
    return (
      <Workspace
        authSource={authSource}
        identities={identities}
        devices={devices}
        initialPasskeys={passkeys}
        onLogout={() => void handleLogout()}
        onRevokeDevice={handleRevokeDevice}
      />
    );
  }

  return (
    <AuthView
      reachable={reachable}
      providers={providers}
      accountsUrl={accountsUrl}
      pendingLogin={pendingLogin}
      starting={starting}
      error={error}
      popupBlocked={popupBlocked}
      secondsRemaining={secondsRemaining}
      directFallback={authMode === "direct"}
      onStartLogin={(provider) => void startLogin(provider)}
      onCancelLogin={() => void handleCancelLogin()}
      onRetryCheck={() => void fetchStatus()}
      onAuthenticated={() => void fetchStatus()}
    />
  );
}
