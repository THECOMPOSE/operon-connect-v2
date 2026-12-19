import { Ban, Crown, ExternalLink, Flag, MessageSquare, Shield, UserPlus, X } from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import {
  getNameFontClass,
  getNameGradientStyle,
  getProfileEffectClass,
  resolveMemberPresentation,
  safeHttpsLink,
} from "../lib/profileStyle.ts";
import type { Role, Server, UserProfile } from "../types.ts";

interface ProfilePopoutProps {
  user: UserProfile;
  isOnline: boolean;
  isSelf: boolean;
  isBlocked?: boolean;
  isFriend?: boolean;
  server?: Server | null;
  onClose: () => void;
  onStartDm?: (userId: string) => void;
  onToggleBlock?: (userId: string) => void;
  onAddFriend?: (userId: string) => void;
  onReportUser?: (user: UserProfile) => void;
  onEditProfile?: () => void;
}

function safeBanner(url: string): string | null {
  if (!url) return null;
  if (url.startsWith("/src/assets/images/") || url.startsWith("/api/uploads/")) return url;
  return safeHttpsLink(url);
}

export function ProfilePopout({
  user,
  isOnline,
  isSelf,
  isBlocked = false,
  isFriend = false,
  server,
  onClose,
  onStartDm,
  onToggleBlock,
  onAddFriend,
  onReportUser,
  onEditProfile,
}: ProfilePopoutProps) {
  const pres = resolveMemberPresentation(user, server?.id);
  const bannerUrl = safeBanner(pres.banner);
  const roleIds = server ? server.memberRoles[user.id] || [] : [];
  const roles: Role[] = server
    ? server.roles.filter((r) => roleIds.includes(r.id)).sort((a, b) => b.position - a.position)
    : [];
  const effectClass = getProfileEffectClass(user.profileEffect);
  const validLinks = (user.socialLinks || []).filter((l) => Boolean(safeHttpsLink(l.url)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--border-strong)] shadow-2xl shadow-black/50 ${effectClass}`}
        style={{
          background: `linear-gradient(180deg, ${user.themePrimary || "#191e2a"} 0%, var(--bg-modal) 68%)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-10 h-28 w-full overflow-hidden">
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
                background: `linear-gradient(135deg, ${user.themePrimary || "#191e2a"}, ${pres.accent})`,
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

        <div className="relative z-10 max-h-[70vh] overflow-y-auto px-5 pb-5">
          <div className="-mt-10 mb-3 flex items-end justify-between gap-2">
            <Avatar
              src={pres.avatar}
              name={pres.displayName}
              size="xl"
              frame={pres.avatarFrame}
              status={isOnline ? user.status : "offline"}
              showStatus
            />
            <div className="flex items-center gap-1.5">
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
                <>
                  {onAddFriend && !isFriend && !isBlocked && (
                    <button
                      type="button"
                      onClick={() => onAddFriend(user.id)}
                      title="Send friend request"
                      className="flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  )}
                  {onToggleBlock && (
                    <button
                      type="button"
                      onClick={() => onToggleBlock(user.id)}
                      title={isBlocked ? "Unblock user" : "Block user"}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        isBlocked
                          ? "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                          : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-red-300"
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onReportUser && (
                    <button
                      type="button"
                      onClick={() => {
                        onReportUser(user);
                        onClose();
                      }}
                      title="Report user"
                      className="flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-secondary)] transition hover:text-amber-300"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onStartDm && !isBlocked && (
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
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <h2
              className={`truncate text-lg font-semibold text-[var(--ink-primary)] ${getNameFontClass(user.nameFont)}`}
              style={getNameGradientStyle(user)}
            >
              {pres.displayName}
            </h2>
            {user.tag && (
              <span
                className="text-xs font-semibold tracking-wide"
                style={{ color: pres.accent }}
              >
                {user.tag}
              </span>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
            <span>@{user.username}</span>
            {user.platformRole === "owner" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                <Crown className="h-3 w-3" />
                Owner
              </span>
            )}
            {(user.platformRole === "admin" || user.platformRole === "moderator") && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)]/35 bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-hover)]">
                <Shield className="h-3 w-3" />
                {user.platformRole === "admin" ? "Admin" : "Mod"}
              </span>
            )}
            {user.pronouns && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.pronouns}</span>
              </>
            )}
            {typeof user.level === "number" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-[var(--ink-muted)]">
                  Lv {user.level}
                  {typeof user.xp === "number" ? ` · ${user.xp} XP` : ""}
                </span>
              </>
            )}
            {server && user.serverProfiles?.[server.id]?.nickname && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--ink-muted)]">Server profile</span>
              </>
            )}
          </div>

          {user.badges && user.badges.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {user.badges.map((b) => (
                <span key={b.id} className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                  <span style={{ color: b.color }}>{b.symbol}</span>
                  <span>{b.label}</span>
                </span>
              ))}
            </div>
          )}

          {(user.statusEmoji || user.statusText) && (
            <p className="mt-3 rounded-lg bg-black/20 px-3 py-2 text-xs text-[var(--ink-primary)]">
              {user.statusEmoji && <span className="mr-1.5">{user.statusEmoji}</span>}
              {user.statusText}
            </p>
          )}

          {pres.bio && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-[var(--ink-muted)]">About</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-secondary)]">
                {pres.bio}
              </p>
            </div>
          )}

          {user.showcaseNote && (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-black/20 p-3">
              <p className="mb-1 text-[11px] font-medium text-[var(--ink-muted)]">Showcase Note</p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-primary)]">
                {user.showcaseNote}
              </p>
            </div>
          )}

          {validLinks.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium text-[var(--ink-muted)]">Links</p>
              <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
                {validLinks.map((lnk) => (
                  <a
                    key={lnk.id}
                    href={safeHttpsLink(lnk.url) || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-hover)] hover:underline"
                  >
                    <span>{lnk.label}</span>
                    <ExternalLink className="h-3 w-3 opacity-75" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {roles.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium text-[var(--ink-muted)]">Roles</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[var(--ink-secondary)]">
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
