import { useState } from "react";
import type { ReactNode } from "react";

function Spoiler({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setRevealed(true)}
      className={`rounded px-1 py-0.5 text-left transition ${
        revealed
          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)]"
          : "bg-[#0c0e13] text-transparent hover:bg-[#161922]"
      }`}
      title={revealed ? undefined : "Click to reveal spoiler"}
    >
      {text}
    </button>
  );
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\|\|[^|]+\|\||https?:\/\/[^\s<]+|@[a-zA-Z0-9._-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={k} className="font-semibold text-[var(--ink-primary)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={k}
          className="rounded bg-[var(--bg-rail)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--ink-primary)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("||") && token.endsWith("||")) {
      nodes.push(<Spoiler key={k} text={token.slice(2, -2)} />);
    } else if (token.startsWith("@")) {
      nodes.push(
        <span
          key={k}
          className="rounded bg-[var(--accent)]/18 px-1 font-medium text-[var(--accent-hover)]"
        >
          {token}
        </span>,
      );
    } else if (isSafeHttpUrl(token)) {
      nodes.push(
        <a
          key={k}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent-hover)] underline decoration-[var(--accent)]/40 underline-offset-2 hover:decoration-current"
        >
          {token}
        </a>,
      );
    } else {
      nodes.push(token);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export function MessageContent({ content }: { content: string }) {
  if (!content) return null;

  const blocks: ReactNode[] = [];
  const fenceRegex = /```([\w-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let bIdx = 0;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = content.slice(lastIndex, match.index);
      blocks.push(...renderTextLines(textChunk, `t-${bIdx++}`));
    }
    const lang = match[1];
    const code = match[2].replace(/\n$/, "");
    blocks.push(
      <pre
        key={`code-${bIdx++}`}
        className="my-1.5 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-rail)] p-3 font-mono text-[13px] leading-relaxed text-[var(--ink-primary)]"
      >
        {lang && (
          <div className="mb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
            {lang}
          </div>
        )}
        <code>{code}</code>
      </pre>,
    );
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    blocks.push(...renderTextLines(content.slice(lastIndex), `t-${bIdx++}`));
  }

  return <div className="space-y-0.5 break-words text-[14.5px] leading-[1.55]">{blocks}</div>;
}

function renderTextLines(chunk: string, prefix: string): ReactNode[] {
  const lines = chunk.split("\n");
  return lines.map((line, i) => {
    const key = `${prefix}-${i}`;
    if (line.startsWith("> ")) {
      return (
        <div
          key={key}
          className="rounded-md bg-[var(--bg-surface)]/60 px-2.5 py-1 text-[var(--ink-secondary)]"
        >
          {renderInline(line.slice(2), key)}
        </div>
      );
    }
    if (line === "") {
      return <div key={key} className="h-2" />;
    }
    return <p key={key}>{renderInline(line, key)}</p>;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isToday) return `Today at ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday at ${time}`;
  return `${date.toLocaleDateString([], { month: "short", day: "numeric" })} ${time}`;
}

export function formatTimeShort(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
