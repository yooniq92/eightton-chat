"use client";

import { useState } from "react";
import { ToolBlock } from "@/lib/types";

interface ToolTimelineItemProps {
  toolBlock: ToolBlock;
}

export default function ToolTimelineItem({ toolBlock }: ToolTimelineItemProps) {
  const [expanded, setExpanded] = useState(false);
  const isRunning = toolBlock.status === "running";
  const isError = toolBlock.status === "error";

  const outputSummary = toolBlock.toolOutput != null
    ? truncateOutput(typeof toolBlock.toolOutput === "string" ? toolBlock.toolOutput : JSON.stringify(toolBlock.toolOutput))
    : null;

  return (
    <div className="relative pl-5">
      {/* Branch connector */}
      <div className="absolute left-0 top-0 bottom-0 w-px bg-[var(--border-color)]" />
      <div className="absolute left-0 top-3 w-4 h-px bg-[var(--border-color)]" />

      <div className="ml-1">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 w-full text-left py-1 px-1.5 -ml-1.5 rounded hover:bg-[var(--bg-surface)] transition-colors group"
        >
          {/* Status dot */}
          {isRunning ? (
            <span className="flex-shrink-0 w-2 h-2 border border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          ) : isError ? (
            <svg className="flex-shrink-0 w-2.5 h-2.5 text-red-400" viewBox="0 0 10 10" fill="none">
              <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          ) : (
            <span className="flex-shrink-0 w-2 h-2 rounded-full bg-emerald-400" />
          )}

          <span className={`font-mono text-xs ${isError ? "text-red-400/80" : "text-[var(--text-secondary)]"}`}>
            {toolBlock.toolName}
          </span>

          {outputSummary && !isRunning && (
            <span className={`text-[10px] truncate max-w-[200px] ${isError ? "text-red-400/60" : "text-[var(--text-muted)]"}`}>
              → {outputSummary}
            </span>
          )}

          {isRunning && (
            <span className="text-[10px] text-[var(--text-muted)] ml-auto">Running...</span>
          )}

          {isError && (
            <span className="text-[10px] text-red-400/80 ml-auto">Failed</span>
          )}
        </button>

        {expanded && (
          <div className="ml-4 mt-1 mb-2 space-y-2 text-xs font-mono border-l border-[var(--border-color)] pl-3">
            <div>
              <div className="text-[var(--text-muted)] mb-1">Input:</div>
              <pre className="overflow-x-auto p-2 rounded-lg bg-[var(--bg-code)] text-[var(--text-secondary)] whitespace-pre-wrap max-h-32">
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
    </div>
  );
}

function truncateOutput(str: string, max = 60): string {
  if (str.length <= max) return str;
  return str.slice(0, max) + "...";
}
