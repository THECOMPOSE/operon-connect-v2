import { MessageSquare, X } from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import type { Role, Server, UserProfile } from "../types.ts";

interface ProfilePopoutProps {
  user: UserProfile;
  isOnline: boolean;
  isSelf: boolean;
  server?: Server | null;
  onClose: () => void;
  onStartDm?: (userId: string) => void;
  onEditProfile?: () => void;
}

function safeBanner(url: string): string | null {
  if (!url) return null;
  if (url.startsWith("/src/assets/images/") || url.startsWith("/api/uploads/")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function ProfilePopout({
  user,
  isOnline,
  isSelf,
  server,
  onClose,
  onStartDm,
  onEditProfile,
}: ProfilePopoutProps) {
  const bannerUrl = safeBanner(user.banner);
  const nickname = server ? user.nicknames[server.id] : undefined;
  const roleIds = server ? server.memberRoles[user.id] || [] : [];
  const roles: Role[] = server
    ? server.roles.filter((r) => roleIds.includes(r.id)).sort((a, b) => b.position - a.position)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--border-strong)] shadow-2xl shadow-black/50"
        style={{
          background: `linear-gradient(180deg, ${user.themePrimary || "#191e2a"} 0%, var(--bg-modal) 68%)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-28 w-full overflow-hidden">
          {bannerUrl ? (
            <img
              src={bannerUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: `linear-gradient(135deg, ${user.themePrimary || "#191e2a"}, ${user.themeAccent || "#5b73e8"})`,
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 hover:bg-black/65"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative px-5 pb-5">
          <div className="-mt-10 mb-3 flex items-end justify-between">
            <Avatar
              src={user.avatar}
              name={nickname || user.displayName}
              size="xl"
              frame={user.avatarFrame}
              status={isOnline ? user.status : "offline"}
              showStatus
            />
            {isSelf && onEditProfile ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditProfile();
                }}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                Edit Profile
              </button>
            ) : (
              onStartDm && (
                <button
                  type="button"
                  onClick={() => {
                    onStartDm(user.id);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Message</span>
                </button>
              )
            )}
          </div>

          <div className="flex items-baseline gap-2">
            <h2 className="truncate text-lg font-semibold text-[var(--ink-primary)]">
              {nickname || user.displayName}
            </h2>
            {user.tag && (
              <span
                className="text-xs font-semibold tracking-wide"
                style={{ color: user.themeAccent || "var(--accent-hover)" }}
              >
                {user.tag}
              </span>
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
            <span>@{user.username}</span>
            {user.pronouns && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.pronouns}</span>
              </>
            )}
          </div>

          {(user.statusEmoji || user.statusText) && (
            <p className="mt-3 rounded-lg bg-black/20 px-3 py-2 text-xs text-[var(--ink-primary)]">
              {user.statusEmoji && <span className="mr-1.5">{user.statusEmoji}</span>}
              {user.statusText}
            </p>
          )}

          {user.bio && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-[var(--ink-muted)]">About</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-secondary)]">
                {user.bio}
              </p>
            </div>
          )}

          {roles.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium text-[var(--ink-muted)]">Roles</p>
              <div className="flex flex-wrap gap-2 text-xs text-[var(--ink-secondary)]">
                {roles.map((role) => (
                  <span key={role.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: role.color }}
                    />
                    {role.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
            Member since{" "}
            {new Date(user.createdAt).toLocaleDateString([], {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
