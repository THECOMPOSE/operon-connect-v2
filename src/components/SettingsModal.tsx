import { useEffect, useState } from "react";
import {
  Accessibility,
  Bell,
  Check,
  Download,
  ExternalLink,
  Fingerprint,
  Keyboard,
  Loader2,
  Lock,
  LogOut,
  Mic,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  Volume2,
  X,
} from "lucide-react";
import { Avatar } from "./Avatar.tsx";
import {
  AVATAR_FRAMES,
  NAME_FONTS,
  PROFILE_EFFECTS,
  formatKeybindFromEvent,
  getNameFontClass,
  getNameGradientStyle,
  getProfileEffectClass,
  safeHttpsLink,
} from "../lib/profileStyle.ts";
import { isWebAuthnSupported, registerPasskeyFlow } from "../lib/webauthn.ts";
import {
  DEFAULT_KEYBINDS,
  type AppTheme,
  type AuthSource,
  type AvatarFrame,
  type ChatDensity,
  type CompiwerDevice,
  type CompiwerIdentity,
  type DmPolicy,
  type FreeBanner,
  type KeybindMap,
  type NameFont,
  type PasskeySummary,
  type PresenceStatus,
  type ProfileBadge,
  type ProfileEffect,
  type RingtoneId,
  type Server,
  type SocialLink,
  type UserProfile,
  type UserSettings,
  type UserV3Extras,
} from "../types.ts";

interface SettingsModalProps {
  me: UserProfile;
  authSource: AuthSource;
  usersMap: Map<string, UserProfile>;
  servers: Server[];
  currentServer: Server | null;
  freeBanners: FreeBanner[];
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  passkeys: PasskeySummary[];
  onClose: () => void;
  onSaveProfile: (patch: Record<string, unknown>) => Promise<void>;
  onUploadImage: (file: File) => Promise<string | null>;
  onToggleBlock: (userId: string) => Promise<void>;
  onPasskeysChange: (passkeys: PasskeySummary[]) => void;
  onLogout: () => void;
  onRevokeDevice: (deviceId: string) => Promise<void>;
  userExtras?: UserV3Extras;
  onExtrasUpdated?: (extras: UserV3Extras) => void;
  onPreviewRingtone?: (id: RingtoneId, volume: number) => void;
}

type SettingsTab =
  | "profile"
  | "appearance"
  | "accessibility"
  | "av"
  | "notifications"
  | "privacy"
  | "keybinds"
  | "perks"
  | "account";

const APP_THEMES: Array<{ id: AppTheme; label: string; swatch: string }> = [
  { id: "operon", label: "OPERON Original", swatch: "#131720" },
  { id: "midnight", label: "Midnight", swatch: "#0c1222" },
  { id: "obsidian", label: "Obsidian", swatch: "#151821" },
  { id: "arctic", label: "Arctic (Light)", swatch: "#f0f4f8" },
  { id: "ocean", label: "Ocean", swatch: "#0d1f26" },
  { id: "crimson", label: "Crimson", swatch: "#211216" },
  { id: "amoled", label: "AMOLED", swatch: "#000000" },
  { id: "carbon", label: "Carbon", swatch: "#1c1c1e" },
  { id: "frost", label: "Frost (Light)", swatch: "#f5f7fb" },
  { id: "compiwer", label: "Compiwer Edition", swatch: "#11131a" },
  { id: "forest", label: "Forest Slate", swatch: "#14201c" },
  { id: "dusk", label: "Warm Dusk", swatch: "#211b1d" },
  { id: "daylight", label: "Daylight (Light)", swatch: "#f2f4f8" },
];

const RINGTONE_OPTIONS: Array<{ id: RingtoneId; label: string }> = [
  { id: "signal", label: "Signal" },
  { id: "warm_bell", label: "Warm Bell" },
  { id: "minimal_chime", label: "Minimal Chime" },
  { id: "soft_arpeggio", label: "Soft Arpeggio" },
];

const PRESENCE_OPTIONS: Array<{ id: PresenceStatus; label: string }> = [
  { id: "online", label: "Online" },
  { id: "idle", label: "Idle" },
  { id: "dnd", label: "Do Not Disturb" },
  { id: "offline", label: "Invisible" },
];

const KEYBIND_LABELS: Array<{ key: keyof KeybindMap; label: string }> = [
  { key: "quickSwitcher", label: "Quick Switcher" },
  { key: "search", label: "Message Search" },
  { key: "toggleMute", label: "Toggle Mute" },
  { key: "toggleDeafen", label: "Toggle Deafen" },
  { key: "openSettings", label: "Open Settings" },
  { key: "openBookmarks", label: "Open Bookmarks" },
  { key: "closeModal", label: "Close Modal / Panel" },
];

const FREE_PERKS = [
  "Unlimited message search across all servers, forums, channels, and DMs",
  "4,000-character messages with markdown, code blocks, spoilers, and polls",
  "Large file, image, video, and audio uploads (up to 25 MB real storage)",
  "Full per-server avatars, banners, bios, nicknames, and accent colors",
  "Name gradients, 4 display font styles, 5 profile effects, and 10 avatar frames",
  "Custom profile badges builder, social links, and pinned showcase notes",
  "Forum channels with tags, search, sorting, lock/archive, and rich threads",
  "Scheduled messages, personal bookmarks, slash commands, and incoming webhooks",
  "HD 384 kbps voice, soundboard, and 1080p/1440p/4K 60fps screen share",
  "All 5 color themes, accessibility controls, keybinds, and passkey sign-in",
];

function Toggle({
  checked,
  onChange,
  label,
  desc,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  desc?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <div>
        <p className="text-sm font-medium text-[var(--ink-primary)]">{label}</p>
        {desc && <p className="text-xs text-[var(--ink-muted)]">{desc}</p>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
    </label>
  );
}

export function SettingsModal({
  me,
  authSource,
  usersMap,
  servers,
  currentServer,
  freeBanners,
  identities,
  devices,
  passkeys,
  onClose,
  onSaveProfile,
  onUploadImage,
  onToggleBlock,
  onPasskeysChange,
  onLogout,
  onRevokeDevice,
  userExtras,
  onExtrasUpdated,
  onPreviewRingtone,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [profileScope, setProfileScope] = useState<string>("global"); // "global" or serverId

  // Global profile state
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
  const [nameGradientFrom, setNameGradientFrom] = useState(me.nameGradientFrom || "");
  const [nameGradientVia, setNameGradientVia] = useState(me.nameGradientVia || "");
  const [nameGradientTo, setNameGradientTo] = useState(me.nameGradientTo || "");
  const [nameFont, setNameFont] = useState<NameFont>(me.nameFont || "sans");
  const [profileEffect, setProfileEffect] = useState<ProfileEffect>(me.profileEffect || "none");
  const [showcaseNote, setShowcaseNote] = useState(me.showcaseNote || "");
  const [badges, setBadges] = useState<ProfileBadge[]>(me.badges || []);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(me.socialLinks || []);

  // New badge/link inputs
  const [newBadgeLabel, setNewBadgeLabel] = useState("");
  const [newBadgeSymbol, setNewBadgeSymbol] = useState("★");
  const [newBadgeColor, setNewBadgeColor] = useState("#5b73e8");
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");

  // Per-server override state
  const activeSrvOverride = profileScope !== "global" ? me.serverProfiles?.[profileScope] || {} : {};
  const [srvNick, setSrvNick] = useState(activeSrvOverride.nickname || "");
  const [srvAvatar, setSrvAvatar] = useState(activeSrvOverride.avatar || "");
  const [srvBanner, setSrvBanner] = useState(activeSrvOverride.banner || "");
  const [srvBio, setSrvBio] = useState(activeSrvOverride.bio || "");
  const [srvFrame, setSrvFrame] = useState<AvatarFrame>(activeSrvOverride.avatarFrame || "none");
  const [srvAccent, setSrvAccent] = useState(activeSrvOverride.themeAccent || "");

  useEffect(() => {
    if (profileScope !== "global") {
      const ov = me.serverProfiles?.[profileScope] || {};
      setSrvNick(ov.nickname || me.nicknames?.[profileScope] || "");
      setSrvAvatar(ov.avatar || "");
      setSrvBanner(ov.banner || "");
      setSrvBio(ov.bio || "");
      setSrvFrame(ov.avatarFrame || "none");
      setSrvAccent(ov.themeAccent || "");
    }
  }, [profileScope, me.serverProfiles, me.nicknames]);

  // Settings state
  const [settings, setSettings] = useState<UserSettings>(me.settings);
  const [recordingKey, setRecordingKey] = useState<keyof KeybindMap | null>(null);
  const [mediaDevices, setMediaDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [passkeyLabel, setPasskeyLabel] = useState("");
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const [themeMsg, setThemeMsg] = useState<string | null>(null);
  const [customAccent, setCustomAccent] = useState(userExtras?.customAccent || "");
  const [customBg, setCustomBg] = useState(userExtras?.customBg || "");
  const [animationIntensity, setAnimationIntensity] = useState<"full" | "subtle" | "none">(
    userExtras?.animationIntensity || "full",
  );
  const [gamingStatus, setGamingStatus] = useState(userExtras?.gamingStatus || "");
  const [favoriteGamesText, setFavoriteGamesText] = useState(
    (userExtras?.favoriteGames || []).join(", "),
  );
  const [robloxUrl, setRobloxUrl] = useState(userExtras?.robloxUrl || "");
  const [profileMusicTitle, setProfileMusicTitle] = useState(userExtras?.profileMusicTitle || "");
  const [customProfileSlug, setCustomProfileSlug] = useState(userExtras?.customProfileSlug || "");
  const [exportBusy, setExportBusy] = useState(false);

  // Keybind recorder listener
  useEffect(() => {
    if (!recordingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const formatted = formatKeybindFromEvent(e);
      if (!formatted) return;
      setSettings((prev) => ({
        ...prev,
        keybinds: { ...prev.keybinds, [recordingKey]: formatted },
      }));
      setRecordingKey(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recordingKey]);

  const loadMediaDevices = async () => {
    setDeviceError(null);
    try {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setDeviceError("Device picker is unavailable in this browser.");
        return;
      }
      const list = await navigator.mediaDevices.enumerateDevices();
      setMediaDevices(list);
    } catch {
      setDeviceError("Could not enumerate audio/video devices.");
    }
  };

  useEffect(() => {
    if (tab === "av") void loadMediaDevices();
  }, [tab]);

  const flashSaved = () => {
    setSavedNote(true);
    window.setTimeout(() => setSavedNote(false), 1800);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      if (profileScope === "global") {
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
          nameGradientFrom,
          nameGradientVia,
          nameGradientTo,
          nameFont,
          profileEffect,
          showcaseNote,
          badges,
          socialLinks,
        });
      } else {
        await onSaveProfile({
          serverProfileId: profileScope,
          serverProfile: {
            nickname: srvNick,
            avatar: srvAvatar,
            banner: srvBanner,
            bio: srvBio,
            avatarFrame: srvFrame,
            themeAccent: srvAccent,
          },
        });
      }
      if (profileScope === "global" && onExtrasUpdated) {
        const exResp = await fetch("/api/profile/extras", {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gamingStatus: gamingStatus.trim(),
            favoriteGames: favoriteGamesText
              .split(",")
              .map((g) => g.trim())
              .filter(Boolean)
              .slice(0, 8),
            robloxUrl: robloxUrl.trim(),
            profileMusicTitle: profileMusicTitle.trim(),
            customProfileSlug: customProfileSlug.trim(),
          }),
        });
        if (exResp.ok) {
          const exData = (await exResp.json()) as { extras?: UserV3Extras };
          if (exData.extras) onExtrasUpdated(exData.extras);
        }
      }
      flashSaved();
    } finally {
      setSaving(false);
    }
  };

  const saveAppearanceExtras = async (patch: Partial<UserV3Extras>) => {
    setThemeMsg(null);
    const resp = await fetch("/api/profile/extras", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      const d = (await resp.json()) as { extras?: UserV3Extras };
      if (d.extras && onExtrasUpdated) onExtrasUpdated(d.extras);
      setThemeMsg("Appearance updated.");
    }
  };

  const handleExportTheme = () => {
    const payload = {
      appTheme: me.appTheme,
      customAccent,
      customBg,
      animationIntensity,
      density: settings.accessibility.density,
      fontScale: settings.accessibility.fontScale,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "operon-theme.json";
    a.click();
    URL.revokeObjectURL(url);
    setThemeMsg("Theme exported to operon-theme.json.");
  };

  const handleImportTheme = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        appTheme?: AppTheme;
        customAccent?: string;
        customBg?: string;
        animationIntensity?: "full" | "subtle" | "none";
      };
      if (parsed.appTheme && APP_THEMES.some((t) => t.id === parsed.appTheme)) {
        await onSaveProfile({ appTheme: parsed.appTheme });
      }
      const nextAccent = typeof parsed.customAccent === "string" ? parsed.customAccent : "";
      const nextBg = typeof parsed.customBg === "string" ? parsed.customBg : "";
      const nextAnim =
        parsed.animationIntensity === "subtle" || parsed.animationIntensity === "none"
          ? parsed.animationIntensity
          : "full";
      setCustomAccent(nextAccent);
      setCustomBg(nextBg);
      setAnimationIntensity(nextAnim);
      await saveAppearanceExtras({
        customAccent: nextAccent,
        customBg: nextBg,
        animationIntensity: nextAnim,
      });
      setThemeMsg("Theme imported successfully.");
    } catch {
      setThemeMsg("Invalid theme JSON file.");
    }
  };

  const handleExportAccountData = async () => {
    setExportBusy(true);
    try {
      const resp = await fetch("/api/account/export", { credentials: "include" });
      if (!resp.ok) return;
      const data = await resp.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "operon-account-export.json";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportBusy(false);
    }
  };

  const handleSaveSettings = async (next: UserSettings = settings) => {
    setSaving(true);
    try {
      setSettings(next);
      await onSaveProfile({ settings: next });
      flashSaved();
    } finally {
      setSaving(false);
    }
  };

  const handleFilePick = async (file: File | undefined, kind: "avatar" | "banner") => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      if (!url) return;
      if (profileScope === "global") {
        if (kind === "avatar") setAvatar(url);
        else setBanner(url);
      } else {
        if (kind === "avatar") setSrvAvatar(url);
        else setSrvBanner(url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddPasskey = async () => {
    setPasskeyMsg(null);
    setPasskeyBusy(true);
    const res = await registerPasskeyFlow(passkeyLabel || "Operon Passkey");
    setPasskeyBusy(false);
    if (!res.ok) {
      setPasskeyMsg(res.error);
      return;
    }
    setPasskeyLabel("");
    setPasskeyMsg("Passkey registered.");
    const listResp = await fetch("/api/auth/passkeys", { credentials: "include" });
    if (listResp.ok) {
      const d = (await listResp.json()) as { passkeys?: PasskeySummary[] };
      if (d.passkeys) onPasskeysChange(d.passkeys);
    }
  };

  const handleDeletePasskey = async (credId: string) => {
    const resp = await fetch(`/api/auth/passkeys/${encodeURIComponent(credId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (resp.ok) {
      const d = (await resp.json()) as { passkeys?: PasskeySummary[] };
      if (d.passkeys) onPasskeysChange(d.passkeys);
    }
  };

  const duplicateBindings = (() => {
    const seen = new Map<string, number>();
    for (const val of Object.values(settings.keybinds)) {
      const k = val.toLowerCase();
      seen.set(k, (seen.get(k) || 0) + 1);
    }
    return new Set(Array.from(seen.entries()).filter(([, c]) => c > 1).map(([k]) => k));
  })();

  const previewAvatar = profileScope === "global" ? avatar : srvAvatar || avatar;
  const previewBanner = profileScope === "global" ? banner : srvBanner || banner;
  const previewName = profileScope === "global" ? displayName || me.displayName : srvNick || displayName || me.displayName;
  const previewFrame = profileScope === "global" ? avatarFrame : srvFrame !== "none" ? srvFrame : avatarFrame;
  const previewAccent = profileScope === "global" ? themeAccent : srvAccent || themeAccent;

  const navItems: Array<{ id: SettingsTab; label: string; icon: typeof User }> = [
    { id: "profile", label: "Profile Studio", icon: User },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "accessibility", label: "Accessibility", icon: Accessibility },
    { id: "av", label: "Voice & Video", icon: Mic },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy & Safety", icon: Lock },
    { id: "keybinds", label: "Keybinds", icon: Keyboard },
    { id: "perks", label: "All Free Perks", icon: Sparkles },
    { id: "account", label: "Account & Security", icon: Shield },
  ];

  const hasSaveBar =
    tab === "profile" ||
    tab === "accessibility" ||
    tab === "av" ||
    tab === "notifications" ||
    tab === "privacy" ||
    tab === "keybinds";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex h-[min(720px,92vh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-modal)] shadow-2xl md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3 md:w-56 md:flex-col md:border-b-0 md:border-r">
          <p className="mb-1 hidden px-3 pt-1 text-xs font-medium text-[var(--ink-muted)] md:block">
            Settings
          </p>
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition ${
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
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-6">
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              {navItems.find((n) => n.id === tab)?.label}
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
            {/* PROFILE STUDIO */}
            {tab === "profile" && (
              <div className="space-y-6">
                {/* Scope Switcher */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileScope("global")}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      profileScope === "global"
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                        : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    Global Profile
                  </button>
                  {servers.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => setProfileScope(srv.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        profileScope === srv.id
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {srv.name}
                    </button>
                  ))}
                  {currentServer && profileScope === "global" && (
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Tip: select a server above to set a custom avatar, banner, bio & frame just for it.
                    </span>
                  )}
                </div>

                {/* Live Preview */}
                <div
                  className={`relative overflow-hidden rounded-xl border border-[var(--border-subtle)] ${getProfileEffectClass(profileEffect)}`}
                  style={{
                    background: `linear-gradient(180deg, ${themePrimary} 0%, var(--bg-surface) 75%)`,
                  }}
                >
                  <div className="relative z-10 h-24 w-full bg-[var(--bg-active)]">
                    {previewBanner && <img src={previewBanner} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 px-4 pb-4">
                    <div className="-mt-8 flex items-end gap-3">
                      <Avatar src={previewAvatar} name={previewName} size="lg" frame={previewFrame} status={status} showStatus />
                      <div className="pb-1">
                        <div className="flex items-baseline gap-2">
                          <p
                            className={`text-base font-semibold text-[var(--ink-primary)] ${getNameFontClass(nameFont)}`}
                            style={
                              nameGradientFrom && nameGradientTo
                                ? getNameGradientStyle({
                                    ...me,
                                    nameGradientFrom,
                                    nameGradientVia,
                                    nameGradientTo,
                                  })
                                : undefined
                            }
                          >
                            {previewName}
                          </p>
                          {tag && (
                            <span className="text-xs font-semibold" style={{ color: previewAccent }}>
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

                {profileScope !== "global" ? (
                  <div className="space-y-4">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Per-server profile overrides apply only inside{" "}
                      <strong className="text-[var(--ink-primary)]">
                        {servers.find((s) => s.id === profileScope)?.name}
                      </strong>
                      . Leave blank to inherit your global profile.
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Nickname</span>
                        <input
                          value={srvNick}
                          onChange={(e) => setSrvNick(e.target.value)}
                          placeholder={displayName}
                          maxLength={32}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Accent Color</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={srvAccent || themeAccent}
                            onChange={(e) => setSrvAccent(e.target.value)}
                            className="h-9 w-12 rounded border border-[var(--border-subtle)] bg-transparent"
                          />
                          {srvAccent && (
                            <button type="button" onClick={() => setSrvAccent("")} className="text-xs text-[var(--ink-muted)] hover:underline">
                              Reset
                            </button>
                          )}
                        </div>
                      </label>
                    </div>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">Server Bio</span>
                      <textarea
                        value={srvBio}
                        onChange={(e) => setSrvBio(e.target.value)}
                        rows={3}
                        maxLength={400}
                        placeholder="Optional bio just for this server..."
                        className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                      />
                    </label>
                    <div>
                      <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Server Avatar Frame</p>
                      <div className="flex flex-wrap gap-2">
                        {AVATAR_FRAMES.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setSrvFrame(f.id)}
                            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                              srvFrame === f.id
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                                : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                            }`}
                          >
                            {f.swatch !== "transparent" && (
                              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: f.swatch }} />
                            )}
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {srvAvatar && (
                        <button type="button" onClick={() => setSrvAvatar("")} className="text-xs text-[var(--ink-muted)] hover:underline">
                          Reset server avatar
                        </button>
                      )}
                      {srvBanner && (
                        <button type="button" onClick={() => setSrvBanner("")} className="text-xs text-[var(--ink-muted)] hover:underline">
                          Reset server banner
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Display Name</span>
                        <input
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          maxLength={40}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Pronouns</span>
                        <input
                          value={pronouns}
                          onChange={(e) => setPronouns(e.target.value)}
                          placeholder="they/them, she/her, he/him"
                          maxLength={40}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Profile Tag (max 6)</span>
                        <input
                          value={tag}
                          onChange={(e) => setTag(e.target.value.toUpperCase())}
                          maxLength={6}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Presence</span>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as PresenceStatus)}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        >
                          {PRESENCE_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>{o.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Name Font & Gradient */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">Display Name Style & Gradient</p>
                      <div className="flex flex-wrap gap-2">
                        {NAME_FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setNameFont(f.id)}
                            className={`rounded-lg border px-3 py-1.5 text-xs ${getNameFontClass(f.id)} ${
                              nameFont === f.id
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                                : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-secondary)]">
                        <label className="flex items-center gap-1.5">
                          <span>Start</span>
                          <input
                            type="color"
                            value={nameGradientFrom || "#7b96ff"}
                            onChange={(e) => setNameGradientFrom(e.target.value)}
                            className="h-7 w-9 rounded border border-[var(--border-subtle)] bg-transparent"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>Mid</span>
                          <input
                            type="color"
                            value={nameGradientVia || "#5eb8c4"}
                            onChange={(e) => setNameGradientVia(e.target.value)}
                            className="h-7 w-9 rounded border border-[var(--border-subtle)] bg-transparent"
                          />
                        </label>
                        <label className="flex items-center gap-1.5">
                          <span>End</span>
                          <input
                            type="color"
                            value={nameGradientTo || "#3ea37f"}
                            onChange={(e) => setNameGradientTo(e.target.value)}
                            className="h-7 w-9 rounded border border-[var(--border-subtle)] bg-transparent"
                          />
                        </label>
                        {(nameGradientFrom || nameGradientTo) && (
                          <button
                            type="button"
                            onClick={() => {
                              setNameGradientFrom("");
                              setNameGradientVia("");
                              setNameGradientTo("");
                            }}
                            className="text-xs text-[var(--ink-muted)] hover:underline"
                          >
                            Clear gradient
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Profile Effect & 10 Avatar Frames */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Profile Effect</p>
                        <div className="flex flex-wrap gap-1.5">
                          {PROFILE_EFFECTS.map((ef) => (
                            <button
                              key={ef.id}
                              type="button"
                              onClick={() => setProfileEffect(ef.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs ${
                                profileEffect === ef.id
                                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              {ef.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Avatar Frame</p>
                        <div className="flex flex-wrap gap-1.5">
                          {AVATAR_FRAMES.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setAvatarFrame(f.id)}
                              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${
                                avatarFrame === f.id
                                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
                              }`}
                            >
                              {f.swatch !== "transparent" && (
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: f.swatch }} />
                              )}
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Status + Bio + Showcase Note */}
                    <div className="grid grid-cols-4 gap-3">
                      <label className="col-span-1 block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Emoji</span>
                        <input
                          value={statusEmoji}
                          onChange={(e) => setStatusEmoji(e.target.value)}
                          placeholder="✨"
                          maxLength={8}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-center text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="col-span-3 block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Custom Status</span>
                        <input
                          value={statusText}
                          onChange={(e) => setStatusText(e.target.value)}
                          placeholder="What are you working on?"
                          maxLength={128}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">About Me</span>
                        <textarea
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          rows={3}
                          maxLength={500}
                          className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">Pinned Showcase Note</span>
                        <textarea
                          value={showcaseNote}
                          onChange={(e) => setShowcaseNote(e.target.value)}
                          rows={3}
                          maxLength={240}
                          placeholder="Highlight a project, schedule, or motto..."
                          className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                        />
                      </label>
                    </div>

                    {/* Custom Badges Builder */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">
                        Custom Profile Badges ({badges.length}/6)
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {badges.map((b) => (
                          <span key={b.id} className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-primary)]">
                            <span style={{ color: b.color }}>{b.symbol}</span>
                            <span>{b.label}</span>
                            <button
                              type="button"
                              onClick={() => setBadges((prev) => prev.filter((x) => x.id !== b.id))}
                              className="text-[var(--ink-muted)] hover:text-red-300"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      {badges.length < 6 && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={newBadgeSymbol}
                            onChange={(e) => setNewBadgeSymbol(e.target.value)}
                            maxLength={4}
                            className="w-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2 py-1.5 text-center text-xs text-[var(--ink-primary)]"
                          />
                          <input
                            value={newBadgeLabel}
                            onChange={(e) => setNewBadgeLabel(e.target.value)}
                            placeholder="Badge label"
                            maxLength={20}
                            className="flex-1 min-w-[120px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                          <input
                            type="color"
                            value={newBadgeColor}
                            onChange={(e) => setNewBadgeColor(e.target.value)}
                            className="h-8 w-10 rounded border border-[var(--border-subtle)] bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newBadgeLabel.trim()) return;
                              setBadges((prev) => [
                                ...prev,
                                {
                                  id: `bdg-${Date.now()}`,
                                  label: newBadgeLabel.trim(),
                                  symbol: newBadgeSymbol.trim() || "★",
                                  color: newBadgeColor,
                                },
                              ]);
                              setNewBadgeLabel("");
                            }}
                            className="flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Social Links */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">
                        Social Links ({socialLinks.length}/6 · https:// only)
                      </p>
                      <div className="space-y-1.5">
                        {socialLinks.map((lnk) => (
                          <div key={lnk.id} className="flex items-center justify-between gap-2 text-xs">
                            <a
                              href={safeHttpsLink(lnk.url) || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-hover)] hover:underline"
                            >
                              {lnk.label}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setSocialLinks((prev) => prev.filter((x) => x.id !== lnk.id))}
                              className="text-[var(--ink-muted)] hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {socialLinks.length < 6 && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={newLinkLabel}
                            onChange={(e) => setNewLinkLabel(e.target.value)}
                            placeholder="Label (e.g. Portfolio)"
                            maxLength={24}
                            className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                          <input
                            value={newLinkUrl}
                            onChange={(e) => setNewLinkUrl(e.target.value)}
                            placeholder="https://example.com"
                            className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const safe = safeHttpsLink(newLinkUrl);
                              if (!safe) return;
                              setSocialLinks((prev) => [
                                ...prev,
                                {
                                  id: `lnk-${Date.now()}`,
                                  label: newLinkLabel.trim() || new URL(safe).hostname,
                                  url: safe,
                                },
                              ]);
                              setNewLinkLabel("");
                              setNewLinkUrl("");
                            }}
                            className="flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">Free Profile Banners</p>
                      <div className="grid grid-cols-3 gap-2.5">
                        {freeBanners.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setBanner(b.url)}
                            className={`overflow-hidden rounded-lg border text-left ${
                              banner === b.url ? "border-[var(--accent)]" : "border-[var(--border-subtle)]"
                            }`}
                          >
                            <img src={b.url} alt={b.name} className="h-14 w-full object-cover" />
                            <p className="bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--ink-secondary)]">{b.name}</p>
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
                          className="h-8 w-10 rounded border border-[var(--border-subtle)] bg-transparent"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                        <span>Accent</span>
                        <input
                          type="color"
                          value={themeAccent}
                          onChange={(e) => setThemeAccent(e.target.value)}
                          className="h-8 w-10 rounded border border-[var(--border-subtle)] bg-transparent"
                        />
                      </label>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">
                        Profile Extras & Gaming Identity
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Gaming Status</span>
                          <input
                            value={gamingStatus}
                            onChange={(e) => setGamingStatus(e.target.value)}
                            maxLength={80}
                            placeholder="Currently playing..."
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Favorite Games</span>
                          <input
                            value={favoriteGamesText}
                            onChange={(e) => setFavoriteGamesText(e.target.value)}
                            placeholder="Valorant, Roblox, Minecraft"
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Roblox Profile URL</span>
                          <input
                            value={robloxUrl}
                            onChange={(e) => setRobloxUrl(e.target.value)}
                            placeholder="https://www.roblox.com/users/..."
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Profile Music Note</span>
                          <input
                            value={profileMusicTitle}
                            onChange={(e) => setProfileMusicTitle(e.target.value)}
                            maxLength={80}
                            placeholder="Artist — Track"
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                          />
                        </label>
                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">Custom Profile Slug</span>
                          <input
                            value={customProfileSlug}
                            onChange={(e) => setCustomProfileSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""))}
                            maxLength={32}
                            placeholder="your-handle"
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 font-mono text-xs text-[var(--ink-primary)]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* APPEARANCE */}
            {tab === "appearance" && (
              <div className="space-y-6">
                <div>
                  <p className="mb-3 text-xs font-medium uppercase tracking-wide text-[var(--ink-muted)]">
                    Official Themes
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {APP_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void onSaveProfile({ appTheme: t.id })}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                          me.appTheme === t.id
                            ? "border-[var(--accent)] bg-[var(--accent)]/10"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 shrink-0 rounded-md border border-white/15"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">
                            {t.label}
                          </span>
                        </div>
                        {me.appTheme === t.id && (
                          <Check className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Custom Accent, Background & Motion
                  </p>
                  <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--ink-secondary)]">
                    <label className="flex items-center gap-2">
                      <span>Accent Override</span>
                      <input
                        type="color"
                        value={customAccent || "#5b73e8"}
                        onChange={(e) => setCustomAccent(e.target.value)}
                        className="h-8 w-10 rounded border border-[var(--border-subtle)] bg-transparent"
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      <span>Background Override</span>
                      <input
                        type="color"
                        value={customBg || "#131720"}
                        onChange={(e) => setCustomBg(e.target.value)}
                        className="h-8 w-10 rounded border border-[var(--border-subtle)] bg-transparent"
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      <span>Animation Intensity</span>
                      <select
                        value={animationIntensity}
                        onChange={(e) =>
                          setAnimationIntensity(e.target.value as "full" | "subtle" | "none")
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                      >
                        <option value="full">Full</option>
                        <option value="subtle">Subtle</option>
                        <option value="none">None</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        void saveAppearanceExtras({ customAccent, customBg, animationIntensity })
                      }
                      className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]"
                    >
                      Apply Overrides
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomAccent("");
                        setCustomBg("");
                        setAnimationIntensity("full");
                        void onSaveProfile({ appTheme: "operon" });
                        void saveAppearanceExtras({
                          customAccent: "",
                          customBg: "",
                          animationIntensity: "full",
                        });
                      }}
                      className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Default</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTheme}
                      className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </button>
                    <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import JSON</span>
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => void handleImportTheme(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                  {themeMsg && <p className="text-xs text-emerald-300">{themeMsg}</p>}
                </div>
              </div>
            )}

            {/* ACCESSIBILITY */}
            {tab === "accessibility" && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--ink-primary)]">Chat Font Size</span>
                    <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                      {settings.accessibility.fontScale}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={18}
                    value={settings.accessibility.fontScale}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        accessibility: { ...prev.accessibility, fontScale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-[var(--ink-primary)]">Message Density</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["compact", "cozy", "spacious"] as ChatDensity[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            accessibility: { ...prev.accessibility, density: d },
                          }))
                        }
                        className={`rounded-xl border py-2.5 text-xs font-medium capitalize ${
                          settings.accessibility.density === d
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                  <Toggle
                    label="Reduced motion"
                    desc="Minimize animations across effects and messages"
                    checked={settings.accessibility.reducedMotion}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        accessibility: { ...prev.accessibility, reducedMotion: v },
                      }))
                    }
                  />
                  <Toggle
                    label="High contrast borders & text"
                    desc="Sharpen hairlines and secondary text readability"
                    checked={settings.accessibility.highContrast}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        accessibility: { ...prev.accessibility, highContrast: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Always underline links"
                    desc="Add persistent underlines to all clickable links"
                    checked={settings.accessibility.alwaysUnderlineLinks}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        accessibility: { ...prev.accessibility, alwaysUnderlineLinks: v },
                      }))
                    }
                  />
                </div>
              </div>
            )}

            {/* VOICE & VIDEO */}
            {tab === "av" && (
              <div className="space-y-5">
                {deviceError && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    {deviceError}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Microphone Input</span>
                    <select
                      value={settings.audioVideo.micDeviceId}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          audioVideo: { ...prev.audioVideo, micDeviceId: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    >
                      <option value="">System Default</option>
                      {mediaDevices
                        .filter((d) => d.kind === "audioinput")
                        .map((d, i) => (
                          <option key={d.deviceId || i} value={d.deviceId}>
                            {d.label || `Microphone ${i + 1}`}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Speaker Output</span>
                    <select
                      value={settings.audioVideo.speakerDeviceId}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          audioVideo: { ...prev.audioVideo, speakerDeviceId: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    >
                      <option value="">System Default</option>
                      {mediaDevices
                        .filter((d) => d.kind === "audiooutput")
                        .map((d, i) => (
                          <option key={d.deviceId || i} value={d.deviceId}>
                            {d.label || `Speaker ${i + 1}`}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Camera</span>
                    <select
                      value={settings.audioVideo.cameraDeviceId}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          audioVideo: { ...prev.audioVideo, cameraDeviceId: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    >
                      <option value="">System Default</option>
                      {mediaDevices
                        .filter((d) => d.kind === "videoinput")
                        .map((d, i) => (
                          <option key={d.deviceId || i} value={d.deviceId}>
                            {d.label || `Camera ${i + 1}`}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">Default Screen Share Quality</span>
                    <select
                      value={settings.audioVideo.defaultStreamQuality}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          audioVideo: {
                            ...prev.audioVideo,
                            defaultStreamQuality: e.target.value as "1080p60" | "1440p60" | "4k60",
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    >
                      <option value="1080p60">1080p 60fps (Free)</option>
                      <option value="1440p60">1440p 60fps (Free)</option>
                      <option value="4k60">4K 60fps (Free)</option>
                    </select>
                  </label>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--ink-primary)]">Voice Gate Threshold</span>
                    <span className="font-mono tabular-nums text-[var(--ink-secondary)]">
                      {settings.audioVideo.noiseGateThreshold}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={60}
                    value={settings.audioVideo.noiseGateThreshold}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        audioVideo: { ...prev.audioVideo, noiseGateThreshold: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                  <Toggle
                    label="Noise suppression"
                    checked={settings.audioVideo.noiseSuppression}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        audioVideo: { ...prev.audioVideo, noiseSuppression: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Echo cancellation"
                    checked={settings.audioVideo.echoCancellation}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        audioVideo: { ...prev.audioVideo, echoCancellation: v },
                      }))
                    }
                  />
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-[var(--accent-hover)]" />
                    <p className="text-xs font-semibold text-[var(--ink-primary)]">
                      Startup & Ringtone Preferences
                    </p>
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    <Toggle
                      label="Play startup intro animation"
                      checked={settings.startup.playAnimation}
                      onChange={(v) =>
                        setSettings((prev) => ({
                          ...prev,
                          startup: { ...prev.startup, playAnimation: v },
                        }))
                      }
                    />
                    <Toggle
                      label="Play startup sound"
                      checked={settings.startup.playSound}
                      onChange={(v) =>
                        setSettings((prev) => ({
                          ...prev,
                          startup: { ...prev.startup, playSound: v },
                        }))
                      }
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <select
                      value={settings.startup.ringtone}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          startup: { ...prev.startup, ringtone: e.target.value as RingtoneId },
                        }))
                      }
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                    >
                      {RINGTONE_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                      <span>Volume</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={settings.startup.ringtoneVolume}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            startup: { ...prev.startup, ringtoneVolume: Number(e.target.value) },
                          }))
                        }
                        className="w-24 accent-[var(--accent)]"
                      />
                      <span className="font-mono tabular-nums">{settings.startup.ringtoneVolume}%</span>
                    </label>
                    {onPreviewRingtone && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewRingtone(settings.startup.ringtone, settings.startup.ringtoneVolume)
                        }
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        Preview
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* NOTIFICATIONS */}
            {tab === "notifications" && (
              <div className="space-y-5">
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                  <Toggle
                    label="Direct message sounds"
                    checked={settings.notifications.dmSounds}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, dmSounds: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Mention sounds"
                    checked={settings.notifications.mentionSounds}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, mentionSounds: v },
                      }))
                    }
                  />
                  <Toggle
                    label="All channel message sounds"
                    checked={settings.notifications.messageSounds}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, messageSounds: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Voice join/soundboard cues"
                    checked={settings.notifications.voiceSounds}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, voiceSounds: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Desktop browser notifications"
                    desc="Notify when the window is in the background"
                    checked={settings.notifications.desktopNotifications}
                    onChange={(v) => {
                      if (v && typeof Notification !== "undefined" && Notification.permission === "default") {
                        void Notification.requestPermission();
                      }
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, desktopNotifications: v },
                      }));
                    }}
                  />
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <Toggle
                    label="Quiet Hours schedule"
                    desc="Mute sounds and desktop notifications during these hours"
                    checked={settings.notifications.quietHoursEnabled}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, quietHoursEnabled: v },
                      }))
                    }
                  />
                  <div className="flex items-center gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[var(--ink-muted)]">Start</span>
                      <input
                        type="time"
                        value={settings.notifications.quietHoursStart}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            notifications: { ...prev.notifications, quietHoursStart: e.target.value },
                          }))
                        }
                        className="block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[var(--ink-muted)]">End</span>
                      <input
                        type="time"
                        value={settings.notifications.quietHoursEnd}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            notifications: { ...prev.notifications, quietHoursEnd: e.target.value },
                          }))
                        }
                        className="block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-2.5 py-1.5 text-[var(--ink-primary)]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* PRIVACY & SAFETY */}
            {tab === "privacy" && (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-sm font-medium text-[var(--ink-primary)]">Who can send you Direct Messages</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      [
                        ["everyone", "Everyone"],
                        ["members", "Shared servers only"],
                        ["closed", "No one"],
                      ] as Array<[DmPolicy, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            privacy: { ...prev.privacy, dmPolicy: id },
                          }))
                        }
                        className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${
                          settings.privacy.dmPolicy === id
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                  <Toggle
                    label="Show typing indicator"
                    desc="Let others see when you are typing in a channel"
                    checked={settings.privacy.showTyping}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        privacy: { ...prev.privacy, showTyping: v },
                      }))
                    }
                  />
                  <Toggle
                    label="Blur media attachments until clicked"
                    desc="Protects against unexpected images or videos"
                    checked={settings.privacy.blurMedia}
                    onChange={(v) =>
                      setSettings((prev) => ({
                        ...prev,
                        privacy: { ...prev.privacy, blurMedia: v },
                      }))
                    }
                  />
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Blocked Users ({me.blockedUserIds.length})
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {me.blockedUserIds.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-[var(--ink-muted)]">No blocked users.</p>
                    ) : (
                      me.blockedUserIds.map((uid) => {
                        const u = usersMap.get(uid);
                        return (
                          <div key={uid} className="flex items-center justify-between px-4 py-2.5 text-xs">
                            <span className="font-medium text-[var(--ink-primary)]">
                              {u?.displayName || uid}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onToggleBlock(uid)}
                              className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              Unblock
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* KEYBINDS */}
            {tab === "keybinds" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Click any shortcut to rebind it by pressing the key combination.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({ ...prev, keybinds: { ...DEFAULT_KEYBINDS } }))
                    }
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset defaults
                  </button>
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  {KEYBIND_LABELS.map(({ key, label }) => {
                    const val = settings.keybinds[key];
                    const isDup = duplicateBindings.has(val.toLowerCase());
                    return (
                      <div key={key} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                        <div>
                          <p className="font-medium text-[var(--ink-primary)]">{label}</p>
                          {isDup && <p className="text-[11px] text-amber-300">Duplicate shortcut assigned</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => setRecordingKey(key)}
                          className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
                            recordingKey === key
                              ? "border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--ink-primary)]"
                              : isDup
                                ? "border-amber-500/50 bg-amber-500/10 text-amber-200"
                                : "border-[var(--border-strong)] bg-[var(--bg-main)] text-[var(--ink-primary)]"
                          }`}
                        >
                          {recordingKey === key ? "Press keys..." : val}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ALL FREE PERKS */}
            {tab === "perks" && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--ink-secondary)]">
                  Every feature is unlocked at zero cost.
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

            {/* ACCOUNT & SECURITY (Compiwer + Passkeys) */}
            {tab === "account" && (
              <div className="space-y-6">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">
                    Signed in via{" "}
                    {authSource === "passkey"
                      ? "Passkey"
                      : authSource === "local"
                        ? "Local Account"
                        : "Compiwer ID"}
                  </p>
                  <p className="mt-1 text-base font-semibold text-[var(--ink-primary)]">{me.displayName}</p>
                  <p className="text-sm text-[var(--ink-secondary)]">@{me.username}{me.email ? ` · ${me.email}` : ""}</p>
                </div>

                {/* Passkeys Section */}
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div className="flex items-center gap-2">
                    <Fingerprint className="h-4 w-4 text-[var(--accent-hover)]" />
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Passkeys</h3>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Register a device passkey for passwordless sign-in on this account.
                  </p>
                  {passkeyMsg && (
                    <p className="text-xs text-amber-200">{passkeyMsg}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={passkeyLabel}
                      onChange={(e) => setPasskeyLabel(e.target.value)}
                      placeholder="Label (e.g. MacBook Touch ID)"
                      maxLength={48}
                      className="flex-1 min-w-[160px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      disabled={passkeyBusy || !isWebAuthnSupported()}
                      onClick={() => void handleAddPasskey()}
                      className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      {passkeyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      Register Passkey
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)]/50">
                    {passkeys.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-[var(--ink-muted)]">No passkeys registered yet.</p>
                    ) : (
                      passkeys.map((pk) => (
                        <div key={pk.credentialId} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[var(--ink-primary)]">{pk.label}</p>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              Added {new Date(pk.createdAt).toLocaleDateString()}
                              {pk.lastUsedAt ? ` · Last used ${new Date(pk.lastUsedAt).toLocaleDateString()}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeletePasskey(pk.credentialId)}
                            className="rounded p-1.5 text-[var(--ink-muted)] hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {authSource === "compiwer" && (
                  <>
                    <div>
                      <h3 className="mb-2 text-xs font-medium text-[var(--ink-muted)]">Linked Compiwer Providers</h3>
                      <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                        {identities.length === 0 ? (
                          <p className="px-4 py-3 text-sm text-[var(--ink-secondary)]">Signed in with Compiwer ID</p>
                        ) : (
                          identities.map((id) => (
                            <div key={`${id.provider}-${id.username}`} className="flex items-center justify-between px-4 py-3 text-sm">
                              <span className="font-medium capitalize text-[var(--ink-primary)]">{id.provider}</span>
                              <span className="text-[var(--ink-secondary)]">{id.username || id.email}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2 text-xs font-medium text-[var(--ink-muted)]">Active Compiwer Devices</h3>
                      <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                        {devices.map((dev) => (
                          <div key={dev.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <Monitor className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                                  {dev.name}{dev.current ? " (this device)" : ""}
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
                  </>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => void handleExportAccountData()}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>{exportBusy ? "Exporting..." : "Export My Data"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/20"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out of Operon Connect</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {hasSaveBar && (
            <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-rail)] px-6 py-3">
              <span className="text-xs text-[#2eb872]">{savedNote ? "Saved." : ""}</span>
              <button
                type="button"
                onClick={() => void (tab === "profile" ? handleSaveProfile() : handleSaveSettings())}
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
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
