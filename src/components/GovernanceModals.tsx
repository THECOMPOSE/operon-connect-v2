import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Crown,
  Database,
  FileText,
  KeyRound,
  LifeBuoy,
  Loader2,
  Megaphone,
  Shield,
  ShieldCheck,
  Sliders,
  Terminal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  AuditLogEntry,
  BackendStatusInfo,
  ModeratorApplication,
  PlatformAnnouncement,
  PlatformConfig,
  PlatformRole,
  ReportRecord,
  ReportTargetType,
  ServerErrorLog,
  SupportTicket,
  UserProfile,
} from "../types.ts";

interface OverviewUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  platformRole: PlatformRole;
  coins: number;
  xp: number;
  level: number;
  suspended: boolean;
  suspendedReason: string;
  emailVerified: boolean;
  createdAt: number;
}

interface OverviewData {
  isOwner: boolean;
  backendStatus: BackendStatusInfo;
  users: OverviewUser[];
  applications: ModeratorApplication[];
  reports: ReportRecord[];
  auditLogs: AuditLogEntry[];
  stats: {
    totalUsers: number;
    totalServers: number;
    totalMessages: number;
    openReports: number;
    pendingApplications: number;
  };
}

interface StaffDashboardModalProps {
  me: UserProfile;
  backendStatus: BackendStatusInfo;
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
}

export function StaffDashboardModal({
  me,
  backendStatus,
  onClose,
  onUserUpdated,
}: StaffDashboardModalProps) {
  const isStaff = me.platformRole !== "member";
  const isOwner = me.platformRole === "owner";

  const [tab, setTab] = useState<
    | "overview"
    | "users"
    | "apps"
    | "reports"
    | "announcements"
    | "platform"
    | "tickets"
    | "errors"
    | "audit"
    | "owner_auth"
  >(isStaff ? "overview" : "owner_auth");
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(isStaff);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ownerCode, setOwnerCode] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // V3 Control Center states
  const [platformCfg, setPlatformCfg] = useState<PlatformConfig | null>(null);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [errorLogs, setErrorLogs] = useState<ServerErrorLog[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annSeverity, setAnnSeverity] = useState<PlatformAnnouncement["severity"]>("info");
  const [maintDraft, setMaintDraft] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovResp, plResp, tkResp] = await Promise.all([
        fetch("/api/owner/overview", { credentials: "include" }),
        fetch("/api/owner/platform", { credentials: "include" }),
        fetch("/api/tickets", { credentials: "include" }),
      ]);
      if (!ovResp.ok) {
        setData(null);
        return;
      }
      setData((await ovResp.json()) as OverviewData);
      if (plResp.ok) {
        const pl = (await plResp.json()) as {
          config?: PlatformConfig;
          announcements?: PlatformAnnouncement[];
          errorLogs?: ServerErrorLog[];
        };
        if (pl.config) {
          setPlatformCfg(pl.config);
          setMaintDraft(pl.config.maintenanceMessage);
        }
        setAnnouncements(pl.announcements || []);
        setErrorLogs(pl.errorLogs || []);
      }
      if (tkResp.ok) {
        const tk = (await tkResp.json()) as { tickets?: SupportTicket[] };
        setTickets(tk.tickets || []);
      }
    } catch {
      setError("Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isStaff) void loadOverview();
  }, [isStaff, loadOverview]);

  const publishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const resp = await fetch("/api/announcements", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim(), severity: annSeverity }),
    });
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      setError(json.error || "Could not publish announcement.");
      return;
    }
    setAnnTitle("");
    setAnnBody("");
    setNotice("Announcement published globally.");
    await loadOverview();
  };

  const removeAnnouncement = async (id: string) => {
    const resp = await fetch(`/api/announcements/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (resp.ok) {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const patchPlatform = async (patch: Partial<PlatformConfig>) => {
    setError(null);
    setNotice(null);
    const resp = await fetch("/api/owner/platform", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = (await resp.json().catch(() => ({}))) as { config?: PlatformConfig; error?: string };
    if (!resp.ok || !json.config) {
      setError(json.error || "Could not update platform settings.");
      return;
    }
    setPlatformCfg(json.config);
    setMaintDraft(json.config.maintenanceMessage);
    setNotice("Platform configuration updated.");
  };

  const updateTicket = async (id: string, status: SupportTicket["status"]) => {
    const resp = await fetch(`/api/tickets/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { ticket?: SupportTicket };
      if (json.ticket) setTickets((prev) => prev.map((t) => (t.id === id ? json.ticket! : t)));
    }
  };

  const submitOwnerAuth = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setAuthBusy(true);
    try {
      const resp = await fetch("/api/owner/authenticate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessCode: ownerCode }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        user?: UserProfile;
        claimed?: boolean;
        error?: string;
      };
      if (!resp.ok || !json.user) {
        setError(json.error || "Owner authentication failed.");
        return;
      }
      setOwnerCode("");
      onUserUpdated(json.user);
      setNotice(
        json.claimed
          ? "Owner role claimed and secured with your access code."
          : "Authenticated as platform Owner.",
      );
      setTab("overview");
      await loadOverview();
    } finally {
      setAuthBusy(false);
    }
  };

  const changeRole = async (targetUserId: string, role: "member" | "moderator" | "admin") => {
    setError(null);
    setNotice(null);
    const resp = await fetch(`/api/owner/users/${encodeURIComponent(targetUserId)}/role`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      setError(json.error || "Could not update role.");
      return;
    }
    setNotice(`Updated user role to ${role.toUpperCase()}.`);
    await loadOverview();
  };

  const toggleSuspend = async (u: OverviewUser) => {
    setError(null);
    setNotice(null);
    const resp = await fetch(`/api/owner/users/${encodeURIComponent(u.id)}/suspend`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        suspended: !u.suspended,
        reason: !u.suspended ? "Action taken from Staff Dashboard." : "",
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      setError(json.error || "Could not update suspension status.");
      return;
    }
    setNotice(u.suspended ? "Account restored." : "Account suspended.");
    await loadOverview();
  };

  const reviewApp = async (appId: string, decision: "approved" | "rejected") => {
    setError(null);
    setNotice(null);
    const resp = await fetch(`/api/applications/${encodeURIComponent(appId)}/review`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        reviewNote:
          decision === "approved"
            ? "Approved by Owner — welcome to the moderation team."
            : "Not selected during this review cycle.",
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      setError(json.error || "Could not review application.");
      return;
    }
    setNotice(`Application ${decision}.`);
    await loadOverview();
  };

  const resolveReport = async (reportId: string, status: "resolved" | "dismissed") => {
    setError(null);
    setNotice(null);
    const resp = await fetch(`/api/reports/${encodeURIComponent(reportId)}/resolve`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = (await resp.json().catch(() => ({}))) as { error?: string };
    if (!resp.ok) {
      setError(json.error || "Could not update report.");
      return;
    }
    setNotice(`Report marked ${status}.`);
    await loadOverview();
  };

  const activeStatus = data?.backendStatus ?? backendStatus;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] text-[var(--ink-primary)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {isOwner ? (
              <Crown className="h-5 w-5 text-amber-400" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-[var(--accent)]" />
            )}
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                {isOwner ? "Owner & Platform Dashboard" : isStaff ? "Staff & Moderation Dashboard" : "Owner Access"}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                All permissions are verified strictly on the server.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] px-5 py-3">
          {isStaff && (
            <>
              {(
                [
                  ["overview", "Overview", Database],
                  ["users", "Users & Roles", Users],
                  ["apps", "Mod Applications", FileText],
                  ["reports", "Reports", AlertTriangle],
                  ["tickets", "Tickets", LifeBuoy],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === id
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
              {isOwner && (
                <>
                  {(
                    [
                      ["announcements", "Announcements", Megaphone],
                      ["platform", "Platform", Sliders],
                      ["errors", "Error Logs", Terminal],
                      ["audit", "Audit Log", Shield],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        tab === id
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setTab("owner_auth")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "owner_auth"
                ? "bg-amber-500 text-black"
                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Owner Login</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          {tab === "owner_auth" && (
            <form onSubmit={(e) => void submitOwnerAuth(e)} className="mx-auto max-w-md space-y-4 py-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-sm font-semibold">
                  {activeStatus.ownerEnvConfigured || activeStatus.ownerClaimed
                    ? "Enter private Owner access code"
                    : "Initial Owner setup"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {activeStatus.ownerEnvConfigured
                    ? "Validated strictly against the server-side OWNER_ACCESS_CODE environment variable."
                    : activeStatus.ownerClaimed
                      ? "Validated against the securely hashed Owner access code stored on the server."
                      : "No OWNER_ACCESS_CODE is set yet. Choose a strong private code (6+ characters) to claim platform Owner access once and lock future claims."}
                </p>
              </div>
              <input
                type="password"
                value={ownerCode}
                onChange={(e) => setOwnerCode(e.target.value)}
                placeholder="Private owner access code"
                minLength={6}
                required
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={authBusy || ownerCode.trim().length < 6}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
              >
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
                <span>
                  {activeStatus.ownerEnvConfigured || activeStatus.ownerClaimed
                    ? "Verify Owner Access"
                    : "Claim Owner Access"}
                </span>
              </button>
            </form>
          )}

          {tab !== "owner_auth" && loading && (
            <div className="flex justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
            </div>
          )}

          {tab === "overview" && !loading && data && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  ["Users", data.stats.totalUsers],
                  ["Servers", data.stats.totalServers],
                  ["Messages", data.stats.totalMessages],
                  ["Open Reports", data.stats.openReports],
                  ["Pending Apps", data.stats.pendingApplications],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3"
                  >
                    <p className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">{label}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">{val}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-sm font-semibold">Backend & Supabase Readiness</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Current persistence:{" "}
                  <strong className="text-[var(--ink-primary)]">
                    {activeStatus.supabaseConfigured ? "Supabase Env Detected" : "Local Persistent Store (data/store.json)"}
                  </strong>
                  . Schema with Row Level Security is ready at{" "}
                  <code className="rounded bg-[var(--bg-main)] px-1.5 py-0.5 text-[11px]">
                    {activeStatus.schemaPath}
                  </code>
                  .
                </p>
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  Set <code>SUPABASE_URL</code>, <code>SUPABASE_ANON_KEY</code>,{" "}
                  <code>SUPABASE_SERVICE_ROLE_KEY</code>, and <code>OWNER_ACCESS_CODE</code> in Settings → Secrets
                  before production deployment.
                </p>
              </div>
            </div>
          )}

          {tab === "users" && !loading && data && (
            <div className="space-y-2">
              {data.users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{u.displayName}</p>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                        {u.platformRole}
                      </span>
                      {u.suspended && (
                        <span className="text-[10px] font-semibold uppercase text-red-400">
                          Suspended
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)]">
                      @{u.username} · Lvl {u.level} ({u.xp} XP) · {u.coins} coins
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwner && u.platformRole !== "owner" && (
                      <select
                        value={u.platformRole}
                        onChange={(e) =>
                          void changeRole(u.id, e.target.value as "member" | "moderator" | "admin")
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2 py-1 text-xs text-[var(--ink-primary)]"
                      >
                        <option value="member">Member</option>
                        <option value="moderator">Moderator</option>
                        <option value="admin">Admin</option>
                      </select>
                    )}
                    {u.platformRole !== "owner" && (me.platformRole === "owner" || me.platformRole === "admin") && (
                      <button
                        type="button"
                        onClick={() => void toggleSuspend(u)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          u.suspended
                            ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                            : "border-red-500/40 text-red-300 hover:bg-red-500/10"
                        }`}
                      >
                        {u.suspended ? "Restore" : "Suspend"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "apps" && !loading && data && (
            <div className="space-y-3">
              {data.applications.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
                  No moderator applications submitted yet.
                </p>
              ) : (
                data.applications.map((app) => {
                  const applicant = data.users.find((u) => u.id === app.userId);
                  return (
                    <div
                      key={app.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">
                          {applicant ? `${applicant.displayName} (@${applicant.username})` : app.userId}
                        </p>
                        <span className="text-xs font-medium uppercase tracking-wide text-[var(--ink-muted)]">
                          {app.status}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                        <strong>Motivation:</strong> {app.motivation}
                      </p>
                      {app.experience && (
                        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                          <strong>Experience:</strong> {app.experience}
                        </p>
                      )}
                      {app.availability && (
                        <p className="mt-1 text-xs text-[var(--ink-muted)]">
                          Availability: {app.availability}
                        </p>
                      )}
                      {isOwner && app.status === "pending" && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => void reviewApp(app.id, "approved")}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                          >
                            Approve & Promote
                          </button>
                          <button
                            type="button"
                            onClick={() => void reviewApp(app.id, "rejected")}
                            className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "reports" && !loading && data && (
            <div className="space-y-3">
              {data.reports.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
                  No user or message reports in queue.
                </p>
              ) : (
                data.reports.map((rpt) => (
                  <div
                    key={rpt.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        [{rpt.targetType.toUpperCase()}] {rpt.reason}
                      </p>
                      <span className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                        {rpt.status}
                      </span>
                    </div>
                    {rpt.details && (
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">{rpt.details}</p>
                    )}
                    <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                      Target ID: {rpt.targetId} · {new Date(rpt.createdAt).toLocaleString()}
                    </p>
                    {rpt.status === "open" && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void resolveReport(rpt.id, "resolved")}
                          className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)]"
                        >
                          Mark Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => void resolveReport(rpt.id, "dismissed")}
                          className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "tickets" && !loading && (
            <div className="space-y-2.5">
              {tickets.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">No support tickets.</p>
              ) : (
                tickets.map((tk) => (
                  <div
                    key={tk.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--ink-primary)]">{tk.subject}</p>
                      <p className="mt-0.5 text-[var(--ink-muted)]">
                        {tk.category} · {tk.replies.length} messages · {new Date(tk.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    <select
                      value={tk.status}
                      onChange={(e) => void updateTicket(tk.id, e.target.value as SupportTicket["status"])}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "announcements" && !loading && isOwner && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => void publishAnnouncement(e)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
              >
                <p className="text-xs font-semibold">Publish Global Announcement</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    maxLength={100}
                    placeholder="Headline"
                    className="flex-1 min-w-[180px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                  />
                  <select
                    value={annSeverity}
                    onChange={(e) => setAnnSeverity(e.target.value as PlatformAnnouncement["severity"])}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-2 text-xs"
                  >
                    <option value="info">Info</option>
                    <option value="update">Update</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <textarea
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Announcement details..."
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)]"
                >
                  Publish
                </button>
              </form>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {announcements.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-[var(--ink-muted)]">No announcements posted.</p>
                ) : (
                  announcements.map((a) => (
                    <div key={a.id} className="flex items-start justify-between gap-3 p-4 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {a.title} · <span className="uppercase text-[10px] text-[var(--ink-muted)]">{a.severity}</span>
                        </p>
                        <p className="mt-1 text-[var(--ink-secondary)]">{a.body}</p>
                        <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{new Date(a.createdAt).toLocaleString()}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeAnnouncement(a.id)}
                        className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "platform" && !loading && isOwner && platformCfg && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Maintenance Mode</p>
                    <p className="text-xs text-[var(--ink-muted)]">Displays a global banner across the workspace.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={platformCfg.maintenanceMode}
                    onChange={(e) => void patchPlatform({ maintenanceMode: e.target.checked })}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>
                <div className="flex gap-2">
                  <input
                    value={maintDraft}
                    onChange={(e) => setMaintDraft(e.target.value)}
                    placeholder="Maintenance banner message..."
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void patchPlatform({ maintenanceMessage: maintDraft.trim() })}
                    className="rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                  >
                    Save Message
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
                <p className="text-sm font-semibold">Feature Flags</p>
                {Object.entries(platformCfg.featureFlags).map(([key, enabled]) => (
                  <label key={key} className="flex cursor-pointer items-center justify-between py-1 text-xs">
                    <span className="font-mono text-[var(--ink-primary)]">{key}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        void patchPlatform({
                          featureFlags: { ...platformCfg.featureFlags, [key]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === "errors" && !loading && isOwner && (
            <div className="space-y-2">
              {errorLogs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">No server errors recorded.</p>
              ) : (
                errorLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono text-rose-300">{log.route}</span>
                      <span className="text-[var(--ink-muted)]">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-[var(--ink-secondary)]">{log.message}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "audit" && !loading && data && (
            <div className="space-y-2">
              {data.auditLogs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--ink-muted)]">No audit events recorded yet.</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[11px] text-[var(--accent)]">{log.action}</span>
                      <p className="mt-0.5 text-[var(--ink-secondary)]">{log.summary}</p>
                    </div>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Moderator Application Modal
interface ModApplicationModalProps {
  existing: ModeratorApplication[];
  onClose: () => void;
  onSubmitted: (app: ModeratorApplication) => void;
}

export function ModApplicationModal({ existing, onClose, onSubmitted }: ModApplicationModalProps) {
  const [motivation, setMotivation] = useState("");
  const [experience, setExperience] = useState("");
  const [availability, setAvailability] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPending = existing.some((a) => a.status === "pending");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch("/api/applications", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivation, experience, availability }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        application?: ModeratorApplication;
        error?: string;
      };
      if (!resp.ok || !json.application) {
        setError(json.error || "Could not submit application.");
        return;
      }
      onSubmitted(json.application);
      setMotivation("");
      setExperience("");
      setAvailability("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-5 text-[var(--ink-primary)] shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Apply for Moderator</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {hasPending ? (
          <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--ink-secondary)]">
            Your moderator application is pending review by the Owner. You will receive a notification once reviewed.
          </p>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-3">
            <textarea
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              rows={3}
              required
              minLength={15}
              placeholder="Why would you like to help moderate OPERON CONNECT?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
            <textarea
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              rows={2}
              placeholder="Previous community or moderation experience (optional)"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="Time zone / weekly availability"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-50"
            >
              {busy ? "Submitting..." : "Submit Application"}
            </button>
          </form>
        )}

        {existing.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Your applications
            </p>
            {existing.map((a) => (
              <div
                key={a.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                <div className="flex justify-between">
                  <span className="font-medium capitalize">{a.status}</span>
                  <span className="text-[var(--ink-muted)]">{new Date(a.createdAt).toLocaleDateString()}</span>
                </div>
                {a.reviewNote && <p className="mt-1 text-[var(--ink-secondary)]">{a.reviewNote}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Report Modal
interface ReportModalProps {
  targetType: ReportTargetType;
  targetId: string;
  targetUserId?: string | null;
  channelId?: string | null;
  targetLabel: string;
  onClose: () => void;
}

export function ReportModal({
  targetType,
  targetId,
  targetUserId,
  channelId,
  targetLabel,
  onClose,
}: ReportModalProps) {
  const [reason, setReason] = useState("Harassment or disrespect");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const resp = await fetch("/api/reports", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          targetUserId: targetUserId ?? null,
          channelId: channelId ?? null,
          reason,
          details,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(json.error || "Could not submit report.");
        return;
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-5 text-[var(--ink-primary)] shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Report {targetType}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="space-y-3 text-sm">
            <p className="text-emerald-300">Report submitted to the moderation queue. Thank you.</p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-[var(--accent)] py-2 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-3">
            <p className="truncate text-xs text-[var(--ink-muted)]">Target: {targetLabel}</p>
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm"
            >
              <option>Harassment or disrespect</option>
              <option>Spam or unwanted promotion</option>
              <option>Impersonation or scam</option>
              <option>Inappropriate content</option>
              <option>Other safety concern</option>
            </select>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              placeholder="Additional context for moderators (optional)"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {busy ? "Sending..." : "Submit Report"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
