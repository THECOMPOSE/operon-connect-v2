import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  BadgeCheck,
  Bug,
  CalendarClock,
  FlaskConical,
  HelpCircle,
  LifeBuoy,
  Lightbulb,
  Loader2,
  Send,
  ShieldCheck,
  ThumbsUp,
  X,
} from "lucide-react";
import type {
  BackendStatusInfo,
  BugReport,
  LabFeature,
  LabSuggestion,
  PlatformConfig,
  SocialPost,
  SupportTicket,
  UserProfile,
  UserV3Extras,
} from "../types.ts";

// ---------------------------------------------------------------- OPERON Labs
interface LabFeatureRow extends LabFeature {
  votes: number;
  hasVoted: boolean;
  enrolled: boolean;
}

interface LabsSnapshot {
  features: LabFeatureRow[];
  suggestions: LabSuggestion[];
  bugs: BugReport[];
}

export function LabsView() {
  const [snap, setSnap] = useState<LabsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [sugTitle, setSugTitle] = useState("");
  const [sugDetails, setSugDetails] = useState("");
  const [bugTitle, setBugTitle] = useState("");
  const [bugSteps, setBugSteps] = useState("");
  const [bugSeverity, setBugSeverity] = useState<"low" | "medium" | "high">("low");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/labs", { credentials: "include" });
      if (!resp.ok) {
        setError("Could not load OPERON Labs.");
        return;
      }
      setSnap((await resp.json()) as LabsSnapshot);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnroll = async (id: string) => {
    const resp = await fetch(`/api/labs/features/${encodeURIComponent(id)}/toggle`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) setSnap((await resp.json()) as LabsSnapshot);
  };

  const toggleVote = async (id: string) => {
    const resp = await fetch(`/api/labs/features/${encodeURIComponent(id)}/vote`, {
      method: "POST",
      credentials: "include",
    });
    if (resp.ok) setSnap((await resp.json()) as LabsSnapshot);
  };

  const submitSuggestion = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/labs/suggestions", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: sugTitle.trim(), details: sugDetails.trim() }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(data.error || "Could not submit suggestion.");
        return;
      }
      setSugTitle("");
      setSugDetails("");
      setNotice("Suggestion submitted to Labs.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const submitBug = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/labs/bugs", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bugTitle.trim(),
          steps: bugSteps.trim(),
          severity: bugSeverity,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(data.error || "Could not submit bug report.");
        return;
      }
      setBugTitle("");
      setBugSteps("");
      setNotice("Bug report logged. Thank you.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="view-enter flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-[var(--border-subtle)] pb-4">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
            <FlaskConical className="h-5 w-5 text-[var(--accent-hover)]" />
            <span>OPERON Labs</span>
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
            Opt into upcoming experiments, vote on priorities, and report bugs directly.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            Experimental Features
          </h2>
          {loading || !snap ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="skeleton-bar h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {snap.features.map((feat) => (
                <div key={feat.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                        {feat.title}
                      </h3>
                      <span className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">
                        {feat.stage}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{feat.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleVote(feat.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium tabular-nums transition ${
                        feat.hasVoted
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{feat.votes}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleEnroll(feat.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        feat.enrolled
                          ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                      }`}
                    >
                      {feat.enrolled ? "Enabled" : "Try Beta"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <form
            onSubmit={(e) => void submitSuggestion(e)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Lightbulb className="h-4 w-4 text-amber-400" />
              <span>Suggest a Feature</span>
            </h2>
            <input
              required
              value={sugTitle}
              onChange={(e) => setSugTitle(e.target.value)}
              maxLength={80}
              placeholder="Short feature title"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <textarea
              required
              value={sugDetails}
              onChange={(e) => setSugDetails(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="Describe how this would improve your workflow..."
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
            >
              Submit Suggestion
            </button>
          </form>

          <form
            onSubmit={(e) => void submitBug(e)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Bug className="h-4 w-4 text-rose-400" />
              <span>Report a Bug</span>
            </h2>
            <div className="flex gap-2">
              <input
                required
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
                maxLength={80}
                placeholder="Issue summary"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
              <select
                value={bugSeverity}
                onChange={(e) => setBugSeverity(e.target.value as "low" | "medium" | "high")}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-2 text-xs text-[var(--ink-primary)]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <textarea
              required
              value={bugSteps}
              onChange={(e) => setBugSteps(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="Steps to reproduce..."
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              Submit Bug Report
            </button>
          </form>
        </div>

        {snap && (snap.suggestions.length > 0 || snap.bugs.length > 0) && (
          <div className="grid gap-5 md:grid-cols-2">
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Recent Suggestions ({snap.suggestions.length})
              </h3>
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {snap.suggestions.slice(0, 6).map((s) => (
                  <div key={s.id} className="p-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[var(--ink-primary)]">{s.title}</span>
                      <span className="uppercase text-[10px] text-[var(--ink-muted)]">{s.status}</span>
                    </div>
                    <p className="mt-1 text-[var(--ink-secondary)]">{s.details}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Recent Bug Reports ({snap.bugs.length})
              </h3>
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {snap.bugs.slice(0, 6).map((b) => (
                  <div key={b.id} className="p-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[var(--ink-primary)]">{b.title}</span>
                      <span className="uppercase text-[10px] text-[var(--ink-muted)]">
                        {b.severity} · {b.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--ink-secondary)]">{b.steps}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Creator Dashboard
interface CreatorStats {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  followers: number;
  scheduledPosts: SocialPost[];
  extras: UserV3Extras;
}

interface CreatorDashboardViewProps {
  onExtrasUpdated: (extras: UserV3Extras) => void;
}

export function CreatorDashboardView({ onExtrasUpdated }: CreatorDashboardViewProps) {
  const [stats, setStats] = useState<CreatorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/creator/stats", { credentials: "include" });
      if (resp.ok) setStats((await resp.json()) as CreatorStats);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const schedulePost = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const ts = scheduledAt ? new Date(scheduledAt).getTime() : null;
      const resp = await fetch("/api/social/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          visibility: "public",
          scheduledFor: ts && Number.isFinite(ts) ? ts : null,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        setError(data.error || "Could not schedule post.");
        return;
      }
      setContent("");
      setScheduledAt("");
      setNotice(ts ? "Post scheduled." : "Post published.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const applyVerify = async () => {
    setBusy(true);
    try {
      const resp = await fetch("/api/creator/verify", {
        method: "POST",
        credentials: "include",
      });
      if (resp.ok) {
        const d = (await resp.json()) as { extras?: UserV3Extras };
        if (d.extras) onExtrasUpdated(d.extras);
        setNotice("Creator verification request submitted.");
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="view-enter flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
              <BadgeCheck className="h-5 w-5 text-[var(--accent-hover)]" />
              <span>Creator Dashboard</span>
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Real audience metrics, scheduled updates, and creator verification.
            </p>
          </div>
          {stats && !stats.extras.creatorVerified && (
            <button
              type="button"
              disabled={busy || stats.extras.creatorApplied}
              onClick={() => void applyVerify()}
              className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60"
            >
              {stats.extras.creatorApplied ? "Verification Pending" : "Apply for Verification"}
            </button>
          )}
        </header>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        {loading || !stats ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton-bar h-20 rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Posts", stats.totalPosts],
                ["Followers", stats.followers],
                ["Likes", stats.totalLikes],
                ["Comments", stats.totalComments],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5"
                >
                  <p className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)]">{label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--ink-primary)]">
                    {val}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => void schedulePost(e)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
            >
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                <CalendarClock className="h-4 w-4 text-[var(--accent-hover)]" />
                <span>Schedule or Publish Announcement</span>
              </h2>
              <textarea
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                maxLength={1500}
                placeholder="Write a creator post or project update..."
                className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                  <span>Schedule (optional)</span>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy || !content.trim()}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>{scheduledAt ? "Schedule Post" : "Publish Now"}</span>
                </button>
              </div>
            </form>

            {stats.scheduledPosts.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Scheduled Queue ({stats.scheduledPosts.length})
                </h3>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {stats.scheduledPosts.map((p) => (
                    <div key={p.id} className="p-3.5 text-xs">
                      <p className="text-[var(--ink-primary)]">{p.content}</p>
                      <p className="mt-1 text-[var(--ink-muted)] tabular-nums">
                        Scheduled for {p.scheduledFor ? new Date(p.scheduledFor).toLocaleString() : "—"}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Support Tickets Modal
interface SupportTicketsModalProps {
  me: UserProfile;
  onClose: () => void;
}

export function SupportTicketsModal({ me, onClose }: SupportTicketsModalProps) {
  const isStaff = me.platformRole !== "member";
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<SupportTicket["category"]>("other");
  const [message, setMessage] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/tickets", { credentials: "include" });
      if (resp.ok) {
        const d = (await resp.json()) as { tickets?: SupportTicket[] };
        setTickets(d.tickets || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createTicket = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const resp = await fetch("/api/tickets", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: subject.trim(), category, message: message.trim() }),
      });
      const data = (await resp.json().catch(() => ({}))) as { ticket?: SupportTicket; error?: string };
      if (!resp.ok || !data.ticket) {
        setError(data.error || "Could not create ticket.");
        return;
      }
      setSubject("");
      setMessage("");
      setTickets((prev) => [data.ticket!, ...prev]);
      setSelectedId(data.ticket.id);
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (ticketId: string) => {
    if (!replyDraft.trim()) return;
    setBusy(true);
    try {
      const resp = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/reply`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyDraft.trim() }),
      });
      if (resp.ok) {
        const d = (await resp.json()) as { ticket?: SupportTicket };
        if (d.ticket) {
          setTickets((prev) => prev.map((t) => (t.id === ticketId ? d.ticket! : t)));
          setReplyDraft("");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (ticketId: string, status: SupportTicket["status"]) => {
    const resp = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/status`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      const d = (await resp.json()) as { ticket?: SupportTicket };
      if (d.ticket) setTickets((prev) => prev.map((t) => (t.id === ticketId ? d.ticket! : t)));
    }
  };

  const selected = tickets.find((t) => t.id === selectedId) || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] text-[var(--ink-primary)] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-[var(--accent-hover)]" />
            <div>
              <h2 className="text-base font-semibold">Support Center</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Open a private ticket with platform staff.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-xs text-[var(--accent-hover)] hover:underline"
                >
                  Back to tickets
                </button>
                {isStaff ? (
                  <select
                    value={selected.status}
                    onChange={(e) =>
                      void setStatus(selected.id, e.target.value as SupportTicket["status"])
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                ) : (
                  <span className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                    {selected.status.replace("_", " ")}
                  </span>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold">{selected.subject}</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Category: {selected.category} · Updated {new Date(selected.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                {selected.replies.map((r) => (
                  <div key={r.id} className="border-b border-[var(--border-subtle)] pb-2.5 last:border-b-0 last:pb-0 text-xs">
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {r.isStaff ? "Staff" : "Member"}{" "}
                      <span className="font-normal text-[var(--ink-muted)]">
                        · {new Date(r.createdAt).toLocaleString()}
                      </span>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--ink-secondary)]">{r.message}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={busy || !replyDraft.trim()}
                  onClick={() => void sendReply(selected.id)}
                  className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
                >
                  Reply
                </button>
              </div>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => void createTicket(e)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-[var(--ink-primary)]">Open New Ticket</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={100}
                    placeholder="Subject"
                    className="flex-1 min-w-[180px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                  />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportTicket["category"])}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-2 text-xs"
                  >
                    <option value="account">Account</option>
                    <option value="safety">Safety</option>
                    <option value="bug">Bug</option>
                    <option value="billing">Virtual Coins / Shop</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <textarea
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                  maxLength={1500}
                  placeholder="How can we help?"
                  className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
                >
                  Create Ticket
                </button>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  Your Tickets ({tickets.length})
                </p>
                {loading ? (
                  <div className="skeleton-bar h-14 w-full rounded-xl" />
                ) : tickets.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--ink-muted)]">No open tickets.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {tickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedId(t.id)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs hover:bg-[var(--bg-hover)]"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">{t.subject}</p>
                          <p className="text-[var(--ink-muted)]">
                            {t.category} · {t.replies.length} replies ·{" "}
                            {new Date(t.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="uppercase tracking-wide text-[var(--ink-muted)]">
                          {t.status.replace("_", " ")}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Official Info Pages Modal
interface InfoPagesModalProps {
  backendStatus: BackendStatusInfo;
  platformConfig?: PlatformConfig;
  initialTab?: string;
  onClose: () => void;
}

type InfoTabId =
  | "about"
  | "terms"
  | "privacy"
  | "guidelines"
  | "safety"
  | "help"
  | "status"
  | "changelog"
  | "roadmap";

export function InfoPagesModal({
  backendStatus,
  platformConfig,
  initialTab = "about",
  onClose,
}: InfoPagesModalProps) {
  const [tab, setTab] = useState<InfoTabId>((initialTab as InfoTabId) || "about");

  const tabs: Array<[InfoTabId, string]> = [
    ["about", "About"],
    ["status", "System Status"],
    ["changelog", "Changelog"],
    ["roadmap", "Roadmap"],
    ["help", "Help Center"],
    ["safety", "Safety"],
    ["guidelines", "Guidelines"],
    ["terms", "Terms"],
    ["privacy", "Privacy"],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] text-[var(--ink-primary)] shadow-2xl md:flex-row">
        <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3 md:w-48 md:flex-col md:border-b-0 md:border-r">
          <div className="mb-1 hidden items-center gap-2 px-3 pt-1 text-xs font-semibold text-[var(--ink-muted)] md:flex">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Info & Docs</span>
          </div>
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                tab === id
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <h2 className="text-base font-semibold">
              {tabs.find(([id]) => id === tab)?.[1]}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-[var(--ink-secondary)] space-y-4">
            {tab === "about" && (
              <>
                <p className="text-[var(--ink-primary)] font-medium">OPERON CONNECT — Next Generation</p>
                <p>
                  A real-time communication, community, and social platform designed around clean speed,
                  strong server-verified permissions, and customizable workspaces.
                </p>
                <p>
                  Built with persistent messaging, direct & group chats, voice and screen-share rooms,
                  social feeds, gaming LFG squads, virtual-currency cosmetics, and an integrated support center.
                </p>
              </>
            )}

            {tab === "status" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[var(--ink-primary)] font-medium">
                  <Activity className="h-4 w-4 text-emerald-400" />
                  <span>
                    {platformConfig?.maintenanceMode
                      ? "Maintenance Mode Active"
                      : "Core Systems Operational"}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs">
                  <div className="flex justify-between px-4 py-3">
                    <span>Persistence Engine</span>
                    <span className="font-mono text-[var(--ink-primary)]">
                      {backendStatus.supabaseConfigured ? "Supabase Configured" : "Local Persistent Store"}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-3">
                    <span>Maintenance Banner</span>
                    <span className="font-mono text-[var(--ink-primary)]">
                      {platformConfig?.maintenanceMode ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-3">
                    <span>Owner Access Protection</span>
                    <span className="font-mono text-[var(--ink-primary)]">
                      {backendStatus.ownerEnvConfigured
                        ? "ENV Secret Active"
                        : backendStatus.ownerClaimed
                          ? "Claimed & Hashed"
                          : "Unclaimed"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {tab === "changelog" && (
              <ul className="space-y-3 text-xs">
                <li className="border-b border-[var(--border-subtle)] pb-3">
                  <p className="font-semibold text-[var(--ink-primary)]">V3 — Next Generation</p>
                  <p className="mt-1">
                    Added Home Dashboard, Command Palette (Ctrl+K), 10 official themes, custom JSON theme import/export,
                    Social Feed with comments/saves/follows, Gaming & LFG Hub, Shop 2.0 (daily rewards, gifting, history),
                    Quests leaderboard, OPERON Labs, Creator Dashboard, Support Tickets, PWA offline support, and Owner Control Center.
                  </p>
                </li>
                <li>
                  <p className="font-semibold text-[var(--ink-primary)]">V2 — Evolution</p>
                  <p className="mt-1">
                    Added Friends & Group DMs, server-backed Shop & Quests, Moderator Applications, Reports Queue,
                    Notifications Center, Owner/Staff Governance Dashboard, and Supabase RLS schema.
                  </p>
                </li>
              </ul>
            )}

            {tab === "roadmap" && (
              <ul className="space-y-2.5 text-xs">
                <li>Dedicated TURN/SFU relay integration for multi-region WebRTC calls</li>
                <li>Direct Supabase database driver sync when production credentials are supplied</li>
                <li>Email verification delivery via configured transactional SMTP provider</li>
                <li>Expanded community onboarding flows and forum moderation templates</li>
              </ul>
            )}

            {tab === "help" && (
              <>
                <p>Press <kbd className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-xs">Ctrl+K</kbd> anytime to jump between channels, direct messages, views, and themes.</p>
                <p>Need direct assistance? Open the <strong>Support Center</strong> from the left navigation rail to create a private ticket with staff.</p>
                <p>You can download a full JSON copy of your profile and account records under <strong>Settings → Account & Security → Export My Data</strong>.</p>
              </>
            )}

            {tab === "safety" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[var(--ink-primary)] font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Safety & Moderation</span>
                </div>
                <p>Use the report action on any message, social post, or user profile to route concerns directly to the server-side moderation queue.</p>
                <p>Block unwanted accounts from Settings → Privacy & Safety, and adjust who can send you Direct Messages at any time.</p>
              </div>
            )}

            {tab === "guidelines" && (
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Treat every member with respect across channels, posts, and voice rooms.</li>
                <li>No spam, scams, impersonation, or malicious links.</li>
                <li>Respect channel topics and community-specific rules.</li>
                <li>Report issues instead of escalating conflicts publicly.</li>
              </ul>
            )}

            {tab === "terms" && (
              <>
                <p>By using OPERON CONNECT, you agree to follow community guidelines, protect your login credentials, and refrain from attempting to bypass server-side permissions or abuse virtual currency systems.</p>
                <p>Virtual coins and cosmetics hold no real-world monetary value and may be adjusted if obtained through abuse.</p>
              </>
            )}

            {tab === "privacy" && (
              <>
                <p>Passwords and owner access codes are stored as secure hashes on the server. Cookies use HttpOnly and SameSite protections.</p>
                <p>You control DM privacy, typing visibility, media blur, and can export your account data JSON at any time from Settings.</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
