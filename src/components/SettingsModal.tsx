import { useState } from "react";
import {
  Check,
  Loader2,
  LogOut,
  Monitor,
  Palette,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import type {
  AppTheme,
  AvatarFrame,
  CompiwerDevice,
  CompiwerIdentity,
  FreeBanner,
  PresenceStatus,
  Server,
  UserProfile,
} from "../types.ts";

interface SettingsModalProps {
  me: UserProfile;
  currentServer: Server | null;
  freeBanners: FreeBanner[];
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  onClose: () => void;
  onSaveProfile: (patch: Record<string, unknown>) => Promise<void>;
  onUploadImage: (file: File) => Promise<string | null>;
  onLogout: () => void;
  onRevokeDevice: (deviceId: string) => Promise<void>;
}

const APP_THEMES: Array<{ id: AppTheme; label: string; swatch: string }> = [
  { id: "obsidian", label: "Obsidian", swatch: "#191d26" },
  { id: "midnight", label: "Midnight", swatch: "#11192c" },
  { id: "forest", label: "Forest Slate", swatch: "#14201c" },
  { id: "dusk", label: "Warm Dusk", swatch: "#211b1d" },
  { id: "daylight", label: "Daylight", swatch: "#f2f4f8" },
];

const AVATAR_FRAMES: Array<{ id: AvatarFrame; label: string }> = [
  { id: "none", label: "None" },
  { id: "cobalt", label: "Cobalt" },
  { id: "copper", label: "Copper" },
  { id: "forest", label: "Forest" },
  { id: "aurora", label: "Aurora" },
  { id: "monolith", label: "Monolith" },
];

const PRESENCE_OPTIONS: Array<{ id: PresenceStatus; label: string }> = [
  { id: "online", label: "Online" },
  { id: "idle", label: "Idle" },
  { id: "dnd", label: "Do Not Disturb" },
  { id: "offline", label: "Invisible" },
];

const FREE_PERKS = [
  "Unlimited message search across all servers, channels, and DMs",
  "4,000-character messages with markdown, code blocks, and spoilers",
  "Large file, image, video, and audio uploads (up to 25 MB real storage per file)",
  "Custom profile banners, theme colors, avatar frames, and server tags",
  "Cross-server custom emojis and unlimited super reactions",
  "HD 384 kbps voice, live soundboard, and 1080p/1440p/4K 60fps screen share",
  "5 full app color themes including Daylight light mode",
  "Level 3 server perks unlocked automatically for every server you create",
];

export function SettingsModal({
  me,
  currentServer,
  freeBanners,
  identities,
  devices,
  onClose,
  onSaveProfile,
  onUploadImage,
  onLogout,
  onRevokeDevice,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"profile" | "appearance" | "perks" | "account">("profile");
  const [displayName, setDisplayName] = useState(me.displayName);
  const [bio, setBio] = useState(me.bio);
  const [pronouns, setPronouns] = useState(me.pronouns);
  const [statusText, setStatusText] = useState(me.statusText);
  const [statusEmoji, setStatusEmoji] = useState(me.statusEmoji);
  const [status, setStatus] = useState<PresenceStatus>(me.status);
  const [tag, setTag] = useState(me.tag);
  const [banner, setBanner] = useState(me.banner);
  const [avatar, setAvatar] = useState(me.avatar);
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrame>(me.avatarFrame);
  const [themePrimary, setThemePrimary] = useState(me.themePrimary);
  const [themeAccent, setThemeAccent] = useState(me.themeAccent);
  const [nickname, setNickname] = useState(
    currentServer ? me.nicknames[currentServer.id] || "" : "",
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedNote, setSavedNote] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveProfile({
        displayName,
        bio,
        pronouns,
        statusText,
        statusEmoji,
        status,
        tag,
        banner,
        avatar,
        avatarFrame,
        themePrimary,
        themeAccent,
        ...(currentServer ? { nicknameServerId: currentServer.id, nickname } : {}),
      });
      setSavedNote(true);
      window.setTimeout(() => setSavedNote(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleFilePick = async (file: File | undefined, kind: "avatar" | "banner") => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      if (url) {
        if (kind === "avatar") setAvatar(url);
        else setBanner(url);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[min(680px,90vh)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation */}
        <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3 md:w-56 md:flex-col md:border-b-0 md:border-r">
          <p className="mb-1 hidden px-3 pt-1 text-xs font-medium text-[var(--ink-muted)] md:block">
            User Settings
          </p>
          {[
            { id: "profile", label: "Profile", icon: User },
            { id: "appearance", label: "Appearance", icon: Palette },
            { id: "perks", label: "All Free Perks", icon: Sparkles },
            { id: "account", label: "Compiwer Account", icon: Shield },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                tab === id
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}

          <div className="mt-auto hidden pt-4 md:block">
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-6">
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              {tab === "profile"
                ? "Profile Customization"
                : tab === "appearance"
                  ? "App Themes"
                  : tab === "perks"
                    ? "Everything Included Free"
                    : "Compiwer Account"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {tab === "profile" && (
              <div className="space-y-6">
                {/* Live preview */}
                <div
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)]"
                  style={{
                    background: `linear-gradient(180deg, ${themePrimary} 0%, var(--bg-surface) 75%)`,
                  }}
                >
                  <div className="relative h-24 w-full bg-[var(--bg-active)]">
                    {banner && (
                      <img src={banner} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="flex items-end justify-between px-4 pb-4">
                    <div className="-mt-8 flex items-end gap-3">
                      <Avatar
                        src={avatar}
                        name={displayName || me.displayName}
                        size="lg"
                        frame={avatarFrame}
                        status={status}
                        showStatus
                      />
                      <div className="pb-1">
                        <div className="flex items-baseline gap-2">
                          <p className="text-base font-semibold text-[var(--ink-primary)]">
                            {displayName || me.displayName}
                          </p>
                          {tag && (
                            <span
                              className="text-xs font-semibold"
                              style={{ color: themeAccent }}
                            >
                              {tag}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          @{me.username}
                          {pronouns ? ` · ${pronouns}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-modal)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Avatar</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleFilePick(e.target.files?.[0], "avatar")}
                        />
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-modal)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Banner</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleFilePick(e.target.files?.[0], "banner")}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {uploading && (
                  <p className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Uploading image...
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Display Name</span>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={40}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Pronouns</span>
                    <input
                      value={pronouns}
                      onChange={(e) => setPronouns(e.target.value)}
                      placeholder="they/them, she/her, he/him"
                      maxLength={40}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Profile Tag (max 6)</span>
                    <input
                      value={tag}
                      onChange={(e) => setTag(e.target.value.toUpperCase())}
                      placeholder="DEV"
                      maxLength={6}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Presence</span>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PresenceStatus)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {PRESENCE_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {currentServer && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      Nickname in {currentServer.name}
                    </span>
                    <input
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder={displayName || me.displayName}
                      maxLength={32}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                )}

                <div className="grid grid-cols-4 gap-3">
                  <label className="col-span-1 block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Emoji</span>
                    <input
                      value={statusEmoji}
                      onChange={(e) => setStatusEmoji(e.target.value)}
                      placeholder="✨"
                      maxLength={8}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-center text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                  <label className="col-span-3 block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Custom Status</span>
                    <input
                      value={statusText}
                      onChange={(e) => setStatusText(e.target.value)}
                      placeholder="What are you working on?"
                      maxLength={128}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">About Me</span>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    maxLength={400}
                    className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>

                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">
                    Avatar Decoration Frame
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_FRAMES.map((frame) => (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => setAvatarFrame(frame.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          avatarFrame === frame.id
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                            : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        {frame.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">
                    Free Profile Banners
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {freeBanners.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBanner(b.url)}
                        className={`group overflow-hidden rounded-lg border text-left transition ${
                          banner === b.url
                            ? "border-[var(--accent)]"
                            : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <img src={b.url} alt={b.name} className="h-14 w-full object-cover" />
                        <p className="bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                          {b.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <span>Card Base</span>
                    <input
                      type="color"
                      value={themePrimary}
                      onChange={(e) => setThemePrimary(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={themeAccent}
                      onChange={(e) => setThemeAccent(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === "appearance" && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--ink-secondary)]">
                  Switch between all workspace themes for free.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {APP_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void onSaveProfile({ appTheme: t.id })}
                      className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                        me.appTheme === t.id
                          ? "border-[var(--accent)] bg-[var(--accent)]/10"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-9 w-9 rounded-lg border border-white/15"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">
                          {t.label}
                        </span>
                      </div>
                      {me.appTheme === t.id && <Check className="h-4 w-4 text-[var(--accent-hover)]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "perks" && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--ink-secondary)]">
                  Every feature that normally requires a paid subscription is unlocked here at zero cost.
                </p>
                <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {FREE_PERKS.map((perk) => (
                    <li key={perk} className="flex items-center gap-3 px-4 py-3 text-sm text-[var(--ink-primary)]">
                      <Check className="h-4 w-4 shrink-0 text-[#2eb872]" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === "account" && (
              <div className="space-y-6">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">Connected Compiwer ID</p>
                  <p className="mt-1 text-base font-semibold text-[var(--ink-primary)]">
                    {me.displayName}
                  </p>
                  <p className="text-sm text-[var(--ink-secondary)]">
                    {me.email || me.id}
                  </p>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-medium text-[var(--ink-muted)]">
                    Linked Sign-in Providers
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {identities.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-[var(--ink-secondary)]">
                        Signed in with Compiwer ID
                      </p>
                    ) : (
                      identities.map((id) => (
                        <div
                          key={`${id.provider}-${id.username}`}
                          className="flex items-center justify-between px-4 py-3 text-sm"
                        >
                          <span className="font-medium capitalize text-[var(--ink-primary)]">
                            {id.provider}
                          </span>
                          <span className="text-[var(--ink-secondary)]">
                            {id.username || id.email}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-medium text-[var(--ink-muted)]">
                    Active Devices
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {devices.map((dev) => (
                      <div
                        key={dev.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Monitor className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                              {dev.name}
                              {dev.current ? " (this device)" : ""}
                            </p>
                            <p className="text-xs text-[var(--ink-muted)]">{dev.platform}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onRevokeDevice(dev.id)}
                          className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:border-red-500/40 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{dev.current ? "Sign out" : "Revoke"}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/20"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out of Operon Connect</span>
                </button>
              </div>
            )}
          </div>

          {tab === "profile" && (
            <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-rail)] px-6 py-3">
              <span className="text-xs text-[#2eb872]">
                {savedNote ? "Profile saved." : ""}
              </span>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
