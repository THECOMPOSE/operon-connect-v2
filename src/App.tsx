import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthView } from "./components/AuthView.tsx";
import { Workspace } from "./components/Workspace.tsx";
import type {
  AuthSource,
  AuthStatusResponse,
  CompiwerDevice,
  CompiwerIdentity,
  PasskeySummary,
  PendingLogin,
} from "./types.ts";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [reachable, setReachable] = useState(true);
  const [accountsUrl, setAccountsUrl] = useState("https://accounts.compiwer.ai");
  const [providers, setProviders] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [authSource, setAuthSource] = useState<AuthSource>("compiwer");
  const [identities, setIdentities] = useState<CompiwerIdentity[]>([]);
  const [devices, setDevices] = useState<CompiwerDevice[]>([]);
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [pendingLogin, setPendingLogin] = useState<PendingLogin | null>(null);
  const [starting, setStarting] = useState(false);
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
    } catch {
      setReachable(false);
    } finally {
      setLoading(false);
    }
  }, []);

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
  }, [pendingLogin, fetchStatus]);

  const startLogin = useCallback(async (provider: "" | "discord" | "github") => {
    setError(null);
    setPopupBlocked(false);
    setStarting(true);

    try {
      const resp = await fetch("/api/auth/start", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, link: false }),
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

      try {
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
      } catch {
        setPopupBlocked(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start sign-in.");
    } finally {
      setStarting(false);
    }
  }, []);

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
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setSignedIn(false);
    setIdentities([]);
    setDevices([]);
    setPasskeys([]);
    setPendingLogin(null);
  }, []);

  const handleRevokeDevice = useCallback(
    async (deviceId: string) => {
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
    [fetchStatus],
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f14]">
        <Loader2 className="h-6 w-6 animate-spin text-[#5b73e8]" />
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
      onStartLogin={(provider) => void startLogin(provider)}
      onCancelLogin={() => void handleCancelLogin()}
      onRetryCheck={() => void fetchStatus()}
      onAuthenticated={() => void fetchStatus()}
    />
  );
}
