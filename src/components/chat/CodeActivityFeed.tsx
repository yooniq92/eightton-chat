"use client";

import { useState, useEffect, useRef } from "react";
import { ToolBlock } from "@/lib/types";

const MAX_VISIBLE = 2;

/** Format a tool block into a compact one-line summary. */
function formatLine(block: ToolBlock): { icon: string; text: string; detail?: string } {
  const name = block.toolName;
  const input = block.toolInput || {};

  if (name === "Edit" || name === "Write") {
    const filePath = (input.file_path as string) || "";
    const short = filePath.split("/").slice(-2).join("/");
    return {
      icon: "✏️",
      text: short,
      detail: block.status === "completed" ? "완료" : "수정 중...",
    };
  }

  if (name === "Read") {
    const filePath = (input.file_path as string) || "";
    const short = filePath.split("/").slice(-2).join("/");
    return { icon: "📄", text: short, detail: "읽기" };
  }

  if (name === "Bash") {
    const cmd = ((input.command as string) || "").slice(0, 60);
    const output = block.toolOutput ? String(Object.values(block.toolOutput)[0] || "").slice(0, 40) : undefined;
    const hasError = output?.toLowerCase().includes("error") || output?.toLowerCase().includes("fail");
    if (block.status === "completed" && hasError) {
      return { icon: "❌", text: `$ ${cmd}`, detail: output };
    }
    return {
      icon: "💻",
      text: `$ ${cmd}`,
      detail: block.status === "completed" ? "ok" : "실행 중...",
    };
  }

  if (name === "Glob" || name === "Grep") {
    const pattern = (input.pattern as string) || "";
    return { icon: "🔍", text: `${name}: ${pattern}`, detail: block.status === "completed" ? "완료" : "검색 중..." };
  }

  return { icon: "⚙️", text: name, detail: block.status === "completed" ? "완료" : "처리 중..." };
}

interface CodeActivityFeedProps {
  toolBlocks: ToolBlock[];
  isStreaming?: boolean;
}

export default function CodeActivityFeed({ toolBlocks, isStreaming }: CodeActivityFeedProps) {
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Get claude-code child tools (not the agent block itself)
  const claudeAgentId = toolBlocks.find(
    (b) => b.id.startsWith("agent-") && b.server === "claude-code"
  )?.id;

  const codeTools = claudeAgentId
    ? toolBlocks.filter((b) => b.parentAgentId === claudeAgentId && !b.id.startsWith("agent-"))
    : [];

  // Auto-scroll when streaming
  useEffect(() => {
    if (isStreaming && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [codeTools.length, isStreaming]);

  if (codeTools.length === 0) return null;

  const visibleTools = expanded ? codeTools : codeTools.slice(-MAX_VISIBLE);
  const hiddenCount = codeTools.length - MAX_VISIBLE;

  return (
    <div className="code-activity-feed mb-3 rounded-xl overflow-hidden">
      {/* Header - click to expand */}
      {hiddenCount > 0 && !expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="w-full px-3 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors text-center bg-white/[0.02]"
        >
          ▲ 이전 작업 {hiddenCount}개 더보기
        </button>
      )}

      {/* Activity lines */}
      <div
        ref={scrollRef}
        className={`px-3 py-1.5 space-y-0.5 ${expanded ? "max-h-[200px] overflow-y-auto code-feed-scroll" : ""}`}
      >
        {visibleTools.map((block, i) => {
          const line = formatLine(block);
          const isLast = i === visibleTools.length - 1;
          const isRunning = block.status === "running";
          return (
            <div
              key={block.id}
              className={`flex items-center gap-2 text-[12px] leading-relaxed transition-opacity duration-300 ${
                isLast && isRunning ? "opacity-100" : isLast ? "opacity-90" : "opacity-60"
              }`}
            >
              <span className="flex-shrink-0 w-4 text-center">
                {isRunning ? (
                  <span className="inline-block w-2.5 h-2.5 border border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                ) : (
                  line.icon
                )}
              </span>
              <span className="font-mono text-[var(--text-secondary)] truncate flex-1 min-w-0">
                {line.text}
              </span>
              {line.detail && (
                <span className={`flex-shrink-0 text-[11px] ${
                  line.icon === "❌" ? "text-red-400" : "text-[var(--text-muted)]"
                }`}>
                  {line.detail}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Collapse button */}
      {expanded && (
        <button
          onClick={() => setExpanded(false)}
          className="w-full px-3 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors text-center bg-white/[0.02]"
        >
          ▼ 접기
        </button>
      )}
    </div>
  );
}
