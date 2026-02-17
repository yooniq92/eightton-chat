"use client";

import { useState } from "react";
import { ToolBlock as ToolBlockType } from "@/lib/types";
import { API_URL } from "@/lib/api";

interface ToolBlockProps {
  toolBlock: ToolBlockType;
}

export default function ToolBlock({ toolBlock }: ToolBlockProps) {
  const [expanded, setExpanded] = useState(false);
  const isRunning = toolBlock.status === "running";

  const iconUrl = toolBlock.icon ? `${API_URL}${toolBlock.icon}` : null;
  const isAgent = toolBlock.id.startsWith("agent-");

  return (
    <div className={`${isAgent ? "my-3" : "my-2"} glass rounded-xl overflow-hidden`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full flex items-center gap-2.5 text-sm text-left hover:bg-[var(--bg-surface)] transition-colors ${
          isAgent ? "px-4 py-4" : "px-3 py-2.5"
        }`}
      >
        <span className="flex-shrink-0 text-xs text-[var(--text-muted)]">
          {expanded ? "▼" : "▶"}
        </span>
        {isAgent ? (
          iconUrl ? (
            <img
              src={iconUrl}
              alt={toolBlock.server || toolBlock.toolName}
              className="w-8 h-8 rounded flex-shrink-0 object-contain"
            />
          ) : (
            <span className="flex-shrink-0 w-8 h-8 rounded bg-[var(--bg-surface-active)] flex items-center justify-center text-xs font-bold text-[var(--text-muted)]">
              {toolBlock.toolName.slice(0, 2).toUpperCase()}
            </span>
          )
        ) : null}
        {isRunning && (
          <span className={`flex-shrink-0 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin ${
            isAgent ? "w-4 h-4" : "w-3 h-3"
          }`} />
        )}
        {!isRunning && (
          <span className={`flex-shrink-0 text-emerald-400 ${isAgent ? "text-sm" : "text-xs"}`}>●</span>
        )}
        <span className={`font-mono text-[var(--text-secondary)] ${isAgent ? "text-sm font-semibold" : "text-xs"}`}>
          {toolBlock.toolName}
        </span>
        {toolBlock.server && (
          <span className={`text-[var(--text-muted)] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] ${isAgent ? "text-xs" : "text-[10px]"}`}>
            {toolBlock.server}
          </span>
        )}
        {isRunning && (
          <span className={`text-[var(--text-muted)] ml-auto ${isAgent ? "text-sm" : "text-xs"}`}>Running...</span>
        )}
      </button>
      {expanded && (
        <div className="px-3 py-2 space-y-2 text-xs font-mono border-t border-[var(--border-color)]">
          <div>
            <div className="text-[var(--text-muted)] mb-1">Input:</div>
            <pre className="overflow-x-auto p-2 rounded-lg bg-[var(--bg-code)] text-[var(--text-secondary)] whitespace-pre-wrap">
              {JSON.stringify(toolBlock.toolInput, null, 2)}
            </pre>
          </div>
          {toolBlock.toolOutput != null && (
            <div>
              <div className="text-[var(--text-muted)] mb-1">Output:</div>
              <pre className="overflow-x-auto p-2 rounded-lg bg-[var(--bg-code)] text-[var(--text-secondary)] whitespace-pre-wrap max-h-48">
                {typeof toolBlock.toolOutput === "string" ? toolBlock.toolOutput : JSON.stringify(toolBlock.toolOutput, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
