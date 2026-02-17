"use client";

import { useEffect, useRef } from "react";

interface UserMenuProps {
  onClose: () => void;
}

const USERS = [
  { name: "Admin", email: "admin@eightton.ai", avatar: "A" },
  { name: "User", email: "user@eightton.ai", avatar: "U" },
];

export default function UserMenu({ onClose }: UserMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute top-full right-0 mt-2 w-64 glass-glow rounded-xl overflow-hidden z-20"
    >
      <div className="px-4 py-3 border-b border-[var(--border-color)]">
        <p className="text-sm font-medium text-[var(--text-primary)]">Users</p>
      </div>
      <div className="py-1">
        {USERS.map((user) => (
          <button
            key={user.email}
            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-surface)] transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-[var(--bg-surface-active)] flex items-center justify-center
                            text-sm font-semibold text-[var(--text-primary)] flex-shrink-0">
              {user.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-[var(--text-primary)] font-medium">{user.name}</p>
              <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
