"use client";

import { useEffect, useRef, useState } from "react";
import { McpServer } from "@/lib/types";
import { getMcpServers, API_URL } from "@/lib/api";

interface McpToolsPopupProps {
  onClose: () => void;
}

export default function McpToolsPopup({ onClose }: McpToolsPopupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [servers, setServers] = useState<McpServer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMcpServers()
      .then(setServers)
      .catch((err) => console.error("Failed to fetch MCP servers:", err))
      .finally(() => setLoading(false));
  }, []);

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
      className="absolute bottom-full left-0 mb-2 w-72 rounded-xl
                 overflow-hidden z-20 border border-[var(--glass-glow-border)]
                 bg-[var(--bg-secondary)]/95 backdrop-blur-xl shadow-xl"
    >
      <div className="px-4 py-3 border-b border-[var(--border-color)]">
        <p className="text-sm font-medium text-[var(--text-primary)]">Work With</p>
      </div>

      <div className="py-1 max-h-64 overflow-y-auto">
        {loading && (
          <div className="px-4 py-6 text-center">
            <span className="inline-block w-4 h-4 border-2 border-[var(--text-muted)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {!loading && servers.length === 0 && (
          <div className="px-4 py-4 text-sm text-[var(--text-muted)] text-center">
            No MCP servers available
          </div>
        )}
        {!loading &&
          servers.map((server) => (
            <div
              key={server.name}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <img
                src={`${API_URL}${server.icon}`}
                alt={server.name}
                className="w-8 h-8 rounded-lg flex-shrink-0 object-contain bg-[var(--bg-surface)] p-1"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[var(--text-primary)] font-medium capitalize">
                  {server.name}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">
                  {server.tools?.length ?? 0} tool{(server.tools?.length ?? 0) !== 1 ? "s" : ""}
                </p>
              </div>
              <span className="text-xs px-3 py-1 rounded-md font-medium bg-emerald-500/10 text-emerald-400">
                Enabled
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
