"use client";

import { Thread } from "@/lib/types";

interface ThreadItemProps {
  thread: Thread;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

export default function ThreadItem({ thread, isActive, onSelect, onDelete }: ThreadItemProps) {
  return (
    <div
      onClick={onSelect}
      className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
        isActive
          ? "bg-[var(--bg-surface-hover)] text-[var(--text-primary)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      }`}
    >
      <span className="flex-1 text-sm truncate">
        {thread.title || "New conversation"}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="flex-shrink-0 text-xs text-[var(--text-muted)] hover:text-red-400
                   opacity-0 group-hover:opacity-100 transition-opacity px-1"
        aria-label="Delete conversation"
      >
        ✕
      </button>
    </div>
  );
}
