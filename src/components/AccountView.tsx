import { ArrowUpRight, Link2, Loader2, LogOut, Monitor, Trash2, Unlink, X } from "lucide-react";
import operonIcon from "../assets/images/server_operon_icon_1797713048720.jpg";
import type { CompiwerDevice, CompiwerIdentity, CompiwerUser, PendingLogin } from "../types.ts";

interface AccountViewProps {
  user: CompiwerUser | null;
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  availableProviders: string[];
  pendingLogin: PendingLogin | null;
  busyAction: string | null;
  error: string | null;
  onLogout: () => void;
  onLinkProvider: (provider: "discord" | "github") => void;
  onCancelLogin: () => void;
  onUnlinkProvider: (provider: string) => void;
  onRevokeDevice: (deviceId: string) => void;
}

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0 fill-current"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.755-1.335-1.755-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function getInitials(name: string, email: string): string {
  const source = (name || email || "C").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatRelativeTime(unixSeconds: number): string {
  if (!unixSeconds) return "Unknown";
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function safeAvatarUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function AccountView({
  user,
  identities,
  devices,
  availableProviders,
  pendingLogin,
  busyAction,
  error,
  onLogout,
  onLinkProvider,
  onCancelLogin,
  onUnlinkProvider,
  onRevokeDevice,
}: AccountViewProps) {
  const avatarSrc = user?.avatar ? safeAvatarUrl(user.avatar) : null;
  const linkedSet = new Set(identities.map((id) => id.provider));
  const linkableProviders = availableProviders.filter(
    (p): p is "discord" | "github" =>
      (p === "discord" || p === "github") && !linkedSet.has(p),
  );

  return (
    <div className="min-h-screen bg-[#0d0f14] px-5 py-10">
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={operonIcon}
              alt="Operon Connect"
              className="h-9 w-9 rounded-xl border border-[#2a3040] object-cover"
            />
            <span className="text-base font-semibold tracking-tight text-[#f1f3f8]">
              Operon Connect
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            disabled={busyAction === "logout"}
            className="flex items-center gap-2 rounded-xl border border-[#262c3a] bg-[#14171f] px-3.5 py-2 text-sm font-medium text-[#d4dae6] transition hover:border-[#394156] hover:text-white disabled:opacity-50"
          >
            {busyAction === "logout" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span>Sign out</span>
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-[#232834] bg-[#14171f] p-6">
          <div className="flex items-center gap-4">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user?.name || "Account avatar"}
                className="h-14 w-14 rounded-full border border-[#2b3142] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#2b3142] bg-[#1e2330] text-lg font-semibold text-[#e6eaf3]">
                {getInitials(user?.name || "", user?.email || "")}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight text-[#f1f3f8]">
                {user?.name || "Compiwer Account"}
              </h1>
              <p className="truncate text-sm text-[#8d96a8]">
                {user?.email || user?.id || "Signed in"}
              </p>
            </div>
          </div>
        </section>

        {pendingLogin && pendingLogin.link && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2e3850] bg-[#161b26] px-5 py-4">
            <div className="flex items-center gap-3 text-sm text-[#dce2f0]">
              <Loader2 className="h-4 w-4 animate-spin text-[#7b96ff]" />
              <span>Finish linking {pendingLogin.provider || "account"} in the popup</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={pendingLogin.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-lg bg-[#eef1f8] px-3 py-1.5 text-xs font-semibold text-[#111319] hover:bg-white"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onCancelLogin}
                className="rounded-lg border border-[#2d3547] p-1.5 text-[#98a2b5] hover:text-white"
                aria-label="Cancel linking"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-[#232834] bg-[#14171f] p-6">
          <h2 className="text-sm font-semibold text-[#f1f3f8]">
            Sign-in methods
          </h2>
          <div className="mt-4 divide-y divide-[#202530]">
            {identities.length === 0 ? (
              <p className="py-2 text-sm text-[#8d96a8]">
                No linked sign-in methods listed.
              </p>
            ) : (
              identities.map((identity) => (
                <div
                  key={`${identity.provider}-${identity.username}`}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262c3a] bg-[#191d27] text-[#cbd3e3]">
                      {identity.provider === "github" ? (
                        <GitHubIcon />
                      ) : (
                        <Link2 className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium capitalize text-[#eef1f8]">
                        {identity.provider}
                      </p>
                      <p className="truncate text-xs text-[#8d96a8]">
                        {identity.username || identity.email || "Connected"}
                      </p>
                    </div>
                  </div>
                  {identities.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onUnlinkProvider(identity.provider)}
                      disabled={busyAction === `unlink:${identity.provider}`}
                      className="flex items-center gap-1.5 rounded-lg border border-[#262c3a] px-2.5 py-1.5 text-xs font-medium text-[#b9c2d3] transition hover:border-red-500/40 hover:text-red-200 disabled:opacity-50"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>Unlink</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {linkableProviders.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#202530] pt-4">
              {linkableProviders.map((provider) => (
                <button
                  key={provider}
                  type="button"
                  onClick={() => onLinkProvider(provider)}
                  disabled={busyAction === `link:${provider}` || Boolean(pendingLogin)}
                  className="flex items-center gap-2 rounded-xl border border-[#262c3a] bg-[#191d27] px-3 py-2 text-xs font-medium capitalize text-[#dde3f0] transition hover:border-[#3b4459] hover:text-white disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Link {provider}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#232834] bg-[#14171f] p-6">
          <h2 className="text-sm font-semibold text-[#f1f3f8]">
            Signed-in devices
          </h2>
          <div className="mt-4 divide-y divide-[#202530]">
            {devices.length === 0 ? (
              <p className="py-2 text-sm text-[#8d96a8]">
                No active devices found.
              </p>
            ) : (
              devices.map((device) => (
                <div
                  key={device.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262c3a] bg-[#191d27] text-[#cbd3e3]">
                      <Monitor className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#eef1f8]">
                        {device.name || "Browser session"}
                        {device.current ? " (this device)" : ""}
                      </p>
                      <p className="text-xs text-[#8d96a8]">
                        {device.platform || "web"} · Last active{" "}
                        {formatRelativeTime(device.last_seen)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRevokeDevice(device.id)}
                    disabled={busyAction === `revoke:${device.id}`}
                    className="flex items-center gap-1.5 rounded-lg border border-[#262c3a] px-2.5 py-1.5 text-xs font-medium text-[#b9c2d3] transition hover:border-red-500/40 hover:text-red-200 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{device.current ? "Sign out" : "Revoke"}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
