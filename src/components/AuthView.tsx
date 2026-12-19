import { ArrowUpRight, Loader2, LogIn, X } from "lucide-react";
import operonIcon from "../assets/images/server_operon_icon_1797713048720.jpg";
import type { PendingLogin } from "../types.ts";

interface AuthViewProps {
  reachable: boolean;
  providers: string[];
  accountsUrl: string;
  pendingLogin: PendingLogin | null;
  starting: boolean;
  error: string | null;
  popupBlocked: boolean;
  secondsRemaining: number;
  onStartLogin: (provider: "" | "discord" | "github") => void;
  onCancelLogin: () => void;
  onRetryCheck: () => void;
}

function DiscordIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0 fill-current"
      aria-hidden="true"
    >
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.618-1.25.077.077 0 0 0-.078-.037 19.736 19.736 0 0 0-4.885 1.515.07.07 0 0 0-.032.028C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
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

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "accounts.compiwer.ai";
  }
}

export function AuthView({
  reachable,
  providers,
  accountsUrl,
  pendingLogin,
  starting,
  error,
  popupBlocked,
  secondsRemaining,
  onStartLogin,
  onCancelLogin,
  onRetryCheck,
}: AuthViewProps) {
  const hostLabel = getHostname(accountsUrl);
  const hasDiscord = providers.includes("discord");
  const hasGithub = providers.includes("github");

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d0f14] px-5 py-10">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(92, 124, 250, 0.11), transparent 55%)",
        }}
      />

      <main className="relative w-full max-w-[26rem] rounded-2xl border border-[#232834] bg-[#14171f]/95 p-8 shadow-2xl shadow-black/40 backdrop-blur">
        <div className="mb-7 flex flex-col items-center text-center">
          <img
            src={operonIcon}
            alt="Operon Connect"
            className="mb-5 h-16 w-16 rounded-2xl border border-[#2a3040] object-cover shadow-lg shadow-black/40"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-[#f1f3f8]">
            Operon Connect
          </h1>
          <p className="mt-1.5 text-sm text-[#8d96a8]">
            {pendingLogin
              ? `Finish signing in on ${hostLabel}`
              : `Sign in with your Compiwer account`}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        {pendingLogin ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[#252b38] bg-[#0f1218] px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm text-[#d9deea]">
                <Loader2 className="h-4 w-4 animate-spin text-[#7b96ff]" />
                <span>Waiting for confirmation</span>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#7e8799]">
                {formatCountdown(secondsRemaining)}
              </span>
            </div>

            {popupBlocked && (
              <p className="text-xs leading-relaxed text-amber-300/90">
                Your browser blocked the login popup. Use the button below to
                open {hostLabel} directly in a new tab.
              </p>
            )}

            <a
              href={pendingLogin.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#eef1f8] px-4 py-3 text-sm font-semibold text-[#111319] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b96ff]"
            >
              <span>Open {hostLabel} login</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={onCancelLogin}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#262c3a] bg-transparent px-4 py-2.5 text-sm font-medium text-[#b7bfd0] transition hover:border-[#394156] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b96ff]"
            >
              <X className="h-4 w-4" />
              <span>Cancel</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onStartLogin("")}
              disabled={starting || !reachable}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#eef1f8] px-4 py-3 text-sm font-semibold text-[#111319] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b96ff]"
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              <span>Sign in with Compiwer ID</span>
            </button>

            {(hasDiscord || hasGithub) && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <div className="h-px flex-1 bg-[#222733]" />
                  <span className="text-xs text-[#6f7889]">or</span>
                  <div className="h-px flex-1 bg-[#222733]" />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {hasDiscord && (
                    <button
                      type="button"
                      onClick={() => onStartLogin("discord")}
                      disabled={starting || !reachable}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[#262c3a] bg-[#191d27] px-3 py-2.5 text-sm font-medium text-[#e4e8f2] transition hover:border-[#3b4459] hover:bg-[#1f2431] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b96ff]"
                    >
                      <DiscordIcon />
                      <span>Discord</span>
                    </button>
                  )}
                  {hasGithub && (
                    <button
                      type="button"
                      onClick={() => onStartLogin("github")}
                      disabled={starting || !reachable}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[#262c3a] bg-[#191d27] px-3 py-2.5 text-sm font-medium text-[#e4e8f2] transition hover:border-[#3b4459] hover:bg-[#1f2431] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b96ff]"
                    >
                      <GitHubIcon />
                      <span>GitHub</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {!reachable && (
              <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-center text-xs text-amber-200">
                <p>Unable to reach {hostLabel} right now.</p>
                <button
                  type="button"
                  onClick={onRetryCheck}
                  className="mt-2 font-medium underline underline-offset-2 hover:text-white"
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        )}

        <p className="mt-7 text-center text-xs text-[#697284]">
          Powered by{" "}
          <span className="font-medium text-[#98a2b5]">{hostLabel}</span>
        </p>
      </main>
    </div>
  );
}
