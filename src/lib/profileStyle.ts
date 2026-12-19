import type { CSSProperties } from "react";
import type {
  AvatarFrame,
  NameFont,
  ProfileEffect,
  RolePermission,
  Server,
  UserProfile,
} from "../types.ts";

export const AVATAR_FRAMES: Array<{ id: AvatarFrame; label: string; swatch: string }> = [
  { id: "none", label: "None", swatch: "transparent" },
  { id: "cobalt", label: "Cobalt", swatch: "#5b73e8" },
  { id: "copper", label: "Copper", swatch: "#d48255" },
  { id: "forest", label: "Forest", swatch: "#3ea37f" },
  { id: "aurora", label: "Aurora", swatch: "#5eb8c4" },
  { id: "monolith", label: "Monolith", swatch: "#c5ccd9" },
  { id: "rose", label: "Rose", swatch: "#e06c88" },
  { id: "amber", label: "Amber", swatch: "#e0a63b" },
  { id: "prism", label: "Prism", swatch: "#9b7bf7" },
  { id: "obsidian", label: "Slate", swatch: "#566078" },
];

export const NAME_FONTS: Array<{ id: NameFont; label: string }> = [
  { id: "sans", label: "Sans" },
  { id: "mono", label: "Mono" },
  { id: "serif", label: "Serif" },
  { id: "display", label: "Display" },
];

export const PROFILE_EFFECTS: Array<{ id: ProfileEffect; label: string }> = [
  { id: "none", label: "None" },
  { id: "aurora", label: "Aurora" },
  { id: "starlight", label: "Starlight" },
  { id: "sheen", label: "Sheen" },
  { id: "ember", label: "Ember" },
];

export function resolveMemberPresentation(
  user: UserProfile | undefined,
  serverId?: string | null,
) {
  if (!user) {
    return {
      displayName: "Member",
      avatar: "",
      banner: "",
      bio: "",
      avatarFrame: "none" as AvatarFrame,
      accent: "#5b73e8",
    };
  }
  const ov = serverId ? user.serverProfiles?.[serverId] : undefined;
  return {
    displayName: ov?.nickname || (serverId && user.nicknames?.[serverId]) || user.displayName,
    avatar: ov?.avatar || user.avatar,
    banner: ov?.banner || user.banner,
    bio: ov?.bio || user.bio,
    avatarFrame: ov?.avatarFrame && ov.avatarFrame !== "none" ? ov.avatarFrame : user.avatarFrame,
    accent: ov?.themeAccent || user.themeAccent || "#5b73e8",
  };
}

export function getNameFontClass(font: NameFont | undefined): string {
  if (font === "mono") return "name-font-mono";
  if (font === "serif") return "name-font-serif";
  if (font === "display") return "name-font-display";
  return "name-font-sans";
}

export function getNameGradientStyle(
  user: UserProfile | undefined,
  fallbackColor?: string,
): CSSProperties {
  if (user?.nameGradientFrom && user?.nameGradientTo) {
    const stops = user.nameGradientVia
      ? `${user.nameGradientFrom}, ${user.nameGradientVia}, ${user.nameGradientTo}`
      : `${user.nameGradientFrom}, ${user.nameGradientTo}`;
    return {
      backgroundImage: `linear-gradient(90deg, ${stops})`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    };
  }
  if (fallbackColor) return { color: fallbackColor };
  return {};
}

export function getProfileEffectClass(effect: ProfileEffect | undefined): string {
  if (effect === "aurora") return "profile-effect-aurora";
  if (effect === "starlight") return "profile-effect-starlight";
  if (effect === "sheen") return "profile-effect-sheen";
  if (effect === "ember") return "profile-effect-ember";
  return "";
}

export function clientHasPermission(
  server: Server | undefined | null,
  userId: string,
  perm: RolePermission,
): boolean {
  if (!server || !server.memberIds.includes(userId)) return false;
  if (server.ownerId === userId || server.ownerId === "system") return true;
  const roleIds = server.memberRoles[userId] || [];
  return server.roles.some((r) => roleIds.includes(r.id) && (r.permissions || []).includes(perm));
}

export function isQuietHoursActive(
  enabled: boolean,
  start: string,
  end: string,
  now = new Date(),
): boolean {
  if (!enabled) return false;
  const parse = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
    return h * 60 + m;
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = parse(start);
  const e = parse(end);
  if (s === e) return false;
  if (s < e) return cur >= s && cur < e;
  return cur >= s || cur < e;
}

export function formatKeybindFromEvent(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.shiftKey) parts.push("Shift");
  if (e.altKey) parts.push("Alt");
  const key = e.key;
  if (["Control", "Shift", "Alt", "Meta"].includes(key)) return "";
  if (key === "Escape") return "Escape";
  parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join("+");
}

export function matchesKeybind(e: KeyboardEvent, binding: string): boolean {
  if (!binding) return false;
  const normalized = binding.trim().toLowerCase();
  const parts = normalized.split("+").map((p) => p.trim());
  const wantCtrl = parts.includes("ctrl") || parts.includes("cmd") || parts.includes("meta");
  const wantShift = parts.includes("shift");
  const wantAlt = parts.includes("alt");
  const keyPart = parts.filter((p) => !["ctrl", "cmd", "meta", "shift", "alt"].includes(p))[0] || "";
  if ((e.ctrlKey || e.metaKey) !== wantCtrl) return false;
  if (e.shiftKey !== wantShift) return false;
  if (e.altKey !== wantAlt) return false;
  return e.key.toLowerCase() === keyPart;
}

export function safeHttpsLink(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function playTone(kind: "dm" | "mention" | "message" | "voice"): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freqs = { dm: 660, mention: 587, message: 440, voice: 523 };
    osc.frequency.value = freqs[kind];
    osc.type = kind === "voice" ? "triangle" : "sine";
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  } catch {
    // Ignore autoplay errors
  }
}
