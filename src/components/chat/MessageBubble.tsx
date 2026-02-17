"use client";

import { useState, useMemo } from "react";
import { Message } from "@/lib/types";
import { useChatStore } from "@/stores/chatStore";
import Markdown from "@/components/common/Markdown";
import WorkflowTimeline from "./WorkflowTimeline";
import PolicyDocCard from "./PolicyDocCard";
import IssueCard from "./IssueCard";
import ClaudeCodeCard from "./ClaudeCodeCard";

/**
 * Buffer incomplete markdown tables during streaming.
 * Hides table lines until header + separator are complete and the last row ends with |.
 */
function bufferStreamingTable(content: string): string {
  const lines = content.split("\n");

  // Walk backward to find trailing table block
  let i = lines.length - 1;
  while (i >= 0 && lines[i].trim() === "") i--;

  let tableStart = -1;
  while (i >= 0) {
    const t = lines[i].trim();
    if (t.startsWith("|") || (t.includes("|") && /^[\s|:\-]+$/.test(t))) {
      tableStart = i;
      i--;
    } else {
      break;
    }
  }

  if (tableStart === -1) return content;

  const tableLines = lines.slice(tableStart);
  const hasSeparator = tableLines.some((l) => /^\|[\s\-:|]+\|$/.test(l.trim()));
  const lastLine = tableLines[tableLines.length - 1].trim();
  const lastRowComplete = lastLine.endsWith("|");

  // Show table only when header+separator exist and current row is complete
  if (hasSeparator && lastRowComplete) return content;

  // Otherwise hide the incomplete table portion
  return lines.slice(0, tableStart).join("\n");
}

interface MessageBubbleProps {
  message: Message;
  isLast?: boolean;
  isStreaming?: boolean;
}

export default function MessageBubble({ message, isLast, isStreaming }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isActiveStream = !!(isLast && isStreaming);
  const subagentBuffer = useChatStore((s) => s.subagentBuffer);

  // Check if this message has actual claude-code tool calls (not just agent blocks)
  // Must match the same tools extractCodeChanges() recognizes
  const hasCodeCard = useMemo(
    () =>
      message.toolBlocks?.some(
        (tb) =>
          tb.server === "claude-code" &&
          ["Bash", "Edit", "Write", "Read", "Glob", "Grep"].includes(tb.toolName),
      ) ?? false,
    [message.toolBlocks],
  );

  const displayContent = useMemo(
    () => (isActiveStream ? bufferStreamingTable(message.content) : message.content),
    [isActiveStream, message.content],
  );

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-5 ${!isUser ? "animate-bubble-in" : ""}`}>
      <div
        className={`relative max-w-[85%] md:max-w-[75%] px-4 py-3 rounded-2xl ${
          isUser
            ? "bg-[var(--bg-surface-active)] text-[var(--text-primary)]"
            : "bg-[var(--bg-surface)] text-[var(--text-primary)]"
        }`}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.content}</div>
        ) : (
          <>
            {/* Thinking indicator — visible while waiting for visible content */}
            {isActiveStream && !message.content && !hasCodeCard && (
              <div className="thinking-dots">
                <span /><span /><span />
              </div>
            )}

            {message.toolBlocks && message.toolBlocks.length > 0 && !isActiveStream && (
              <WorkflowTimeline toolBlocks={message.toolBlocks} />
            )}

            {/* Rich tool output cards */}
            {message.toolBlocks && message.toolBlocks.length > 0 && !isActiveStream && (
              <>
                <PolicyDocCard toolBlocks={message.toolBlocks} />
                <IssueCard toolBlocks={message.toolBlocks} />
                <ClaudeCodeCard toolBlocks={message.toolBlocks} content={message.content} isStreaming={false} />
              </>
            )}

            {/* Live code changes card during streaming */}
            {isActiveStream && message.toolBlocks && message.toolBlocks.length > 0 && (
              <ClaudeCodeCard
                toolBlocks={message.toolBlocks}
                content={message.content}
                subagentContent={isActiveStream ? subagentBuffer : undefined}
                isStreaming={true}
              />
            )}

            {/* Full markdown when no code card */}
            {displayContent && !hasCodeCard && (
              <div className={`prose prose-sm prose-invert max-w-none break-words ${
                isActiveStream ? "streaming-text typing-cursor" : ""
              }`}>
                <Markdown content={displayContent} />
              </div>
            )}
          </>
        )}


      </div>
    </div>
  );
}
