import { useState } from "react";
import { Plus, Search, Sparkles } from "lucide-react";
import type { CustomEmoji } from "../types.ts";

interface EmojiPickerProps {
  emojis: CustomEmoji[];
  onSelect: (emoji: string, isSuper?: boolean) => void;
  onAddCustomEmoji?: (name: string, symbol: string) => Promise<void>;
  allowSuper?: boolean;
  onClose?: () => void;
}

export function EmojiPicker({
  emojis,
  onSelect,
  onAddCustomEmoji,
  allowSuper = false,
  onClose,
}: EmojiPickerProps) {
  const [query, setQuery] = useState("");
  const [superMode, setSuperMode] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSymbol, setNewSymbol] = useState("");

  const filtered = emojis.filter((e) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return e.name.toLowerCase().includes(q) || e.symbol.includes(q);
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomEmoji || !newName.trim() || !newSymbol.trim()) return;
    await onAddCustomEmoji(newName.trim(), newSymbol.trim());
    setNewName("");
    setNewSymbol("");
    setAdding(false);
  };

  return (
    <div className="w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-modal)] p-3 shadow-2xl shadow-black/45">
      <div className="mb-2 flex items-center gap-2 rounded-lg bg-[var(--bg-composer)] px-2.5 py-1.5">
        <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search emojis..."
          className="w-full bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          autoFocus
        />
      </div>

      {allowSuper && (
        <button
          type="button"
          onClick={() => setSuperMode((v) => !v)}
          className={`mb-2 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            superMode
              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--ink-primary)]"
              : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
            Super Reaction (Free & Unlimited)
          </span>
          <span className="tabular-nums">{superMode ? "On" : "Off"}</span>
        </button>
      )}

      <div className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto py-1">
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            title={`:${item.name}:`}
            onClick={() => {
              onSelect(item.symbol, superMode);
              onClose?.();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-lg transition hover:bg-[var(--bg-hover)]"
          >
            {item.symbol}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-6 py-4 text-center text-xs text-[var(--ink-muted)]">
            No matching emojis
          </p>
        )}
      </div>

      {onAddCustomEmoji && (
        <div className="mt-2 border-t border-[var(--border-subtle)] pt-2">
          {adding ? (
            <form onSubmit={(e) => void handleAdd(e)} className="space-y-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newSymbol}
                  onChange={(e) => setNewSymbol(e.target.value)}
                  placeholder="Emoji"
                  maxLength={8}
                  className="w-16 rounded-lg bg-[var(--bg-composer)] px-2 py-1.5 text-center text-sm text-[var(--ink-primary)] focus:outline-none"
                />
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="shortcut-name"
                  maxLength={24}
                  className="min-w-0 flex-1 rounded-lg bg-[var(--bg-composer)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="rounded-lg px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  Save
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Custom Emoji</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
