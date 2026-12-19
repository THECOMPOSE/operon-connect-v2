import type { AvatarFrame, PresenceStatus } from "../types.ts";

interface AvatarProps {
  src?: string;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  frame?: AvatarFrame;
  status?: PresenceStatus;
  showStatus?: boolean;
  speaking?: boolean;
}

const SIZE_MAP = {
  xs: { box: "h-6 w-6", text: "text-[10px]", dot: "h-2 w-2 right-0 bottom-0" },
  sm: { box: "h-8 w-8", text: "text-xs", dot: "h-2.5 w-2.5 -right-0.5 -bottom-0.5" },
  md: { box: "h-10 w-10", text: "text-sm", dot: "h-3 w-3 -right-0.5 -bottom-0.5" },
  lg: { box: "h-16 w-16", text: "text-xl", dot: "h-4 w-4 right-0.5 bottom-0.5" },
  xl: { box: "h-20 w-20", text: "text-2xl", dot: "h-4.5 w-4.5 right-0.5 bottom-0.5" },
};

const FRAME_MAP: Record<AvatarFrame, string> = {
  none: "",
  cobalt: "ring-2 ring-[#5b73e8]/85 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  copper: "ring-2 ring-[#d48255]/85 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  forest: "ring-2 ring-[#3ea37f]/85 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  aurora: "ring-2 ring-[#5eb8c4]/85 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  monolith: "ring-2 ring-[#c5ccd9]/80 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  rose: "ring-2 ring-[#e06c88]/85 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  amber: "ring-2 ring-[#e0a63b]/90 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  prism: "ring-2 ring-[#9b7bf7]/90 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
  obsidian: "ring-2 ring-[#566078]/90 ring-offset-2 ring-offset-[var(--bg-sidebar)]",
};

const STATUS_COLOR: Record<PresenceStatus, string> = {
  online: "bg-[#2eb872]",
  idle: "bg-[#e0a63b]",
  dnd: "bg-[#e05252]",
  offline: "bg-[#687285]",
};

function getInitials(name: string): string {
  const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || "?").slice(0, 2).toUpperCase();
}

function safeImageSrc(src?: string): string | null {
  if (!src) return null;
  if (src.startsWith("/src/assets/images/") || src.startsWith("/api/uploads/")) return src;
  try {
    const parsed = new URL(src);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function Avatar({
  src,
  name,
  size = "md",
  frame = "none",
  status,
  showStatus = false,
  speaking = false,
}: AvatarProps) {
  const s = SIZE_MAP[size];
  const validSrc = safeImageSrc(src);
  const frameClass = speaking
    ? "ring-2 ring-[#2eb872] ring-offset-2 ring-offset-[var(--bg-main)]"
    : FRAME_MAP[frame] || "";

  return (
    <div className={`relative inline-flex shrink-0 ${s.box}`}>
      {validSrc ? (
        <img
          src={validSrc}
          alt={name}
          referrerPolicy="no-referrer"
          className={`h-full w-full rounded-full object-cover ${frameClass}`}
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center rounded-full bg-[var(--bg-active)] font-semibold text-[var(--ink-primary)] ${s.text} ${frameClass}`}
        >
          {getInitials(name)}
        </div>
      )}
      {showStatus && status && (
        <span
          className={`absolute rounded-full border-2 border-[var(--bg-sidebar)] ${s.dot} ${STATUS_COLOR[status]}`}
          title={status}
        />
      )}
    </div>
  );
}
