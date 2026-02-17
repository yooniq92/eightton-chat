"use client";

import { useState, useEffect } from "react";
import ChatContainer from "@/components/chat/ChatContainer";
import UserMenu from "@/components/header/UserMenu";

export default function Home() {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("theme") as "dark" | "light" | null;
    if (saved) setTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  };

  return (
    <div className="flex overflow-hidden" style={{ height: 'calc(100dvh / 0.9)' }}>
      {/* Center radial glow */}
      <div className="center-glow" />

      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Top bar */}
        <header className="absolute top-0 right-0 z-30 px-5 py-3 flex items-center gap-2">
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 flex items-center justify-center rounded-full
                       bg-[var(--bg-surface-active)] text-[var(--text-secondary)]
                       hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-strong)]
                       transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="8" r="3.5" />
                <path d="M8 1.5v1M8 13.5v1M3.4 3.4l.7.7M11.9 11.9l.7.7M1.5 8h1M13.5 8h1M3.4 12.6l.7-.7M11.9 4.1l.7-.7" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13.5 8.5a5.5 5.5 0 1 1-6-6 4.5 4.5 0 0 0 6 6z" />
              </svg>
            )}
          </button>

          {/* User menu */}
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="w-8 h-8 flex items-center justify-center rounded-full
                         bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]
                         hover:bg-[var(--bg-surface-strong)] transition-colors"
              aria-label="User menu"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="8" cy="5.5" r="3" />
                <path d="M2.5 14.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
              </svg>
            </button>
            {showUserMenu && (
              <UserMenu onClose={() => setShowUserMenu(false)} />
            )}
          </div>
        </header>

        <ChatContainer />
      </main>
    </div>
  );
}
