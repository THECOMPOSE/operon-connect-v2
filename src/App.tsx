import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthView } from "./components/AuthView.tsx";
import { AccountView } from "./components/AccountView.tsx";
import type {
  AuthStatusResponse,
  CompiwerDevice,
  CompiwerIdentity,
  CompiwerUser,
  PendingLogin,
} from "./types.ts";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [reachable, setReachable] = useState(true);
  const [accountsUrl, setAccountsUrl] = useState("https://accounts.compiwer.ai");
  const [providers, setProviders] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [user, setUser] = useState<CompiwerUser | null>(null);
  const [identities, setIdentities] = useState<CompiwerIdentity[]>([]);
  const [devices, setDevices] = useState<CompiwerDevice[]>([]);
  const [pendingLogin, setPendingLogin] = useState<PendingLogin | null>(null);
  const [starting, setStarting] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  const popupRef = useRef<Window | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const resp = await fetch("/api/auth/status", { credentials: "include" });
      if (!resp.ok) throw new Error("Failed to check sign-in status.");
      const data = (await resp.json()) as AuthStatusResponse;
      setReachable(data.reachable);
      setAccountsUrl(data.accountsUrl || "https://accounts.compiwer.ai");
      setProviders(data.providers || []);
      setSignedIn(Boolean(data.signedIn));
      setUser(data.user);
      setIdentities(data.identities || []);
      setDevices(data.devices || []);
      setPendingLogin(data.pendingLogin);
      if (data.pendingLogin) {
        setSecondsRemaining(
          Math.max(0, Math.floor((data.pendingLogin.expiresAt - Date.now()) / 1000)),
        );
      }
    } catch {
      setReachable(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Countdown timer for pending login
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

  // Poll server while user finishes signing in at accounts.compiwer.ai
  useEffect(() => {
    if (!pendingLogin) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const resp = await fetch("/api/auth/poll", {
          method: "POST",
          credentials: "include",
        });
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as {
          status?: string;
          message?: string;
          user?: CompiwerUser | null;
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
          setUser(data.user ?? null);
          setIdentities(data.identities || []);
          setDevices(data.devices || []);
          setError(null);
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
  }, [pendingLogin, fetchStatus]);

  const startLogin = useCallback(
    async (provider: "" | "discord" | "github", link = false) => {
      setError(null);
      setPopupBlocked(false);
      if (link) {
        setBusyAction(`link:${provider}`);
      } else {
        setStarting(true);
      }

      try {
        const resp = await fetch("/api/auth/start", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, link }),
        });
        const data = (await resp.json().catch(() => ({}))) as Partial<PendingLogin> & {
          error?: string;
        };
        if (!resp.ok || !data.url || !data.loginId) {
          throw new Error(data.error || "Could not start sign-in.");
        }

        const nextPending: PendingLogin = {
          loginId: data.loginId,
          url: data.url,
          provider: data.provider || "",
          link: Boolean(data.link),
          interval: data.interval || 2,
          expiresAt: data.expiresAt || Date.now() + 10 * 60 * 1000,
        };
        setPendingLogin(nextPending);
        setSecondsRemaining(
          Math.max(0, Math.floor((nextPending.expiresAt - Date.now()) / 1000)),
        );

        const popup = window.open(
          nextPending.url,
          "compiwer_login",
          "width=480,height=680",
        );
        if (!popup) {
          setPopupBlocked(true);
        } else {
          popupRef.current = popup;
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start sign-in.");
      } finally {
        setStarting(false);
        setBusyAction(null);
      }
    },
    [],
  );

  const handleCancelLogin = useCallback(async () => {
    popupRef.current?.close();
    popupRef.current = null;
    setPendingLogin(null);
    setPopupBlocked(false);
    setError(null);
    try {
      await fetch("/api/auth/cancel", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignore cancel errors
    }
  }, []);

  const handleLogout = useCallback(async () => {
    setBusyAction("logout");
    setError(null);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      setSignedIn(false);
      setUser(null);
      setIdentities([]);
      setDevices([]);
      setPendingLogin(null);
    } catch {
      setError("Could not sign out cleanly. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }, []);

  const handleUnlinkProvider = useCallback(
    async (provider: string) => {
      setBusyAction(`unlink:${provider}`);
      setError(null);
      try {
        const resp = await fetch(`/api/auth/identities/${encodeURIComponent(provider)}`, {
          method: "DELETE",
          credentials: "include",
        });
        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        if (!resp.ok) throw new Error(data.error || "Could not unlink provider.");
        await fetchStatus();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not unlink provider.");
      } finally {
        setBusyAction(null);
      }
    },
    [fetchStatus],
  );

  const handleRevokeDevice = useCallback(
    async (deviceId: string) => {
      setBusyAction(`revoke:${deviceId}`);
      setError(null);
      try {
        const resp = await fetch(`/api/auth/devices/${encodeURIComponent(deviceId)}/revoke`, {
          method: "POST",
          credentials: "include",
        });
        const data = (await resp.json().catch(() => ({}))) as {
          error?: string;
          revokedCurrent?: boolean;
        };
        if (!resp.ok) throw new Error(data.error || "Could not revoke device.");
        if (data.revokedCurrent) {
          setSignedIn(false);
          setUser(null);
          setIdentities([]);
          setDevices([]);
        } else {
          await fetchStatus();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not revoke device.");
      } finally {
        setBusyAction(null);
      }
    },
    [fetchStatus],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f14]">
        <Loader2 className="h-6 w-6 animate-spin text-[#7b96ff]" />
      </div>
    );
  }

  if (signedIn) {
    return (
      <AccountView
        user={user}
        identities={identities}
        devices={devices}
        availableProviders={providers}
        pendingLogin={pendingLogin}
        busyAction={busyAction}
        error={error}
        onLogout={() => void handleLogout()}
        onLinkProvider={(provider) => void startLogin(provider, true)}
        onCancelLogin={() => void handleCancelLogin()}
        onUnlinkProvider={(provider) => void handleUnlinkProvider(provider)}
        onRevokeDevice={(deviceId) => void handleRevokeDevice(deviceId)}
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
      onStartLogin={(provider) => void startLogin(provider, false)}
      onCancelLogin={() => void handleCancelLogin()}
      onRetryCheck={() => void fetchStatus()}
    />
  );
}
