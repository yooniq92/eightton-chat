"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { ToolBlock } from "@/lib/types";
import { useChatStore } from "@/stores/chatStore";
import { rollbackWorkflow } from "@/lib/api";

/* ── Types ─────────────────────────────────────────── */

interface SubtaskInfo {
  subtask_id: string;
  status: string; // "in_progress" | "completed"
}

interface ActivityMsg {
  id: string;
  icon: "edit" | "write" | "bash" | "subtask" | "commit" | "branch" | "read" | "search";
  text: string;
  status: "running" | "completed" | "error";
  detail?: string;
}

interface CodeChangeData {
  branch: string | null;
  subtasks: SubtaskInfo[];
  changedFiles: string[];
  commits: string[];
  activities: ActivityMsg[];
}

type RollbackState = "idle" | "confirm" | "loading" | "done" | "error";

/* ── Content → message strings ────────────────────── */

function cleanLine(line: string): string {
  return line
    .trim()
    .replace(/^#{1,4}\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/^[-*]\s+/, "")
    .trim();
}

/**
 * Parse subagent streaming tokens into per-line messages.
 * More granular than section-based parsing — each line becomes a message.
 */
function parseSubagentContent(content: string): string[] {
  if (!content || !content.trim()) return [];

  return content
    .split("\n")
    .map((line) => {
      const cleaned = cleanLine(line);
      if (!cleaned || cleaned.length < 4) return null;
      return cleaned;
    })
    .filter(Boolean) as string[];
}

/**
 * Parse supervisor/final content into section-level messages.
 * Each double-newline section → one message (first line).
 */
function parseContentToMessages(content: string, isStreaming: boolean): string[] {
  if (!content || !content.trim()) return [];

  const sections = content.split(/\n{2,}|(?=^#{1,4}\s)/m);

  const complete = isStreaming && sections.length > 1
    ? sections.slice(0, -1)
    : sections;

  return complete
    .map((section) => {
      const firstLine = cleanLine(section.split("\n")[0]);
      if (!firstLine || firstLine.length < 4) return null;
      return firstLine;
    })
    .filter(Boolean) as string[];
}

/* ── Data extraction ──────────────────────────────── */

function shortenPath(filePath: string): string {
  return filePath.replace(/^\/[^/]+\/[^/]+\/[^/]+\/[^/]+\/[^/]+\//, "");
}

function extractCodeChanges(toolBlocks: ToolBlock[]): CodeChangeData | null {
  let branch: string | null = null;
  const subtaskMap = new Map<string, SubtaskInfo>();
  const fileSet = new Set<string>();
  const commitList: string[] = [];
  const activities: ActivityMsg[] = [];

  let hasClaudeCodeBlocks = false;

  for (const tb of toolBlocks) {
    const isClaudeCode = tb.server === "claude-code";
    const isEightton = tb.server === "eightton";

    // Branch: claude-code_agent -> Bash with "checkout -b feature/..."
    if (isClaudeCode && tb.toolName === "Bash") {
      hasClaudeCodeBlocks = true;
      const cmd = (tb.toolInput as Record<string, string>)?.command || "";

      const branchMatch = cmd.match(/checkout\s+-b\s+(feature\/\S+)/);
      if (branchMatch) {
        branch = branchMatch[1];
        activities.push({
          id: tb.id, icon: "branch", status: tb.status as ActivityMsg["status"],
          text: `Branch: ${branchMatch[1]}`,
          detail: cmd,
        });
      }

      // Detect commit: simple -m "msg" or heredoc $(cat <<'EOF'\nmsg\nEOF)
      let commitMsg: string | null = null;
      const simpleCommit = cmd.match(/git\s+commit\s+-m\s+["']([^"'\n]+)["']/);
      if (simpleCommit) {
        commitMsg = simpleCommit[1];
      } else if (/git\s+commit/.test(cmd) && /\$\(cat\s*<</.test(cmd)) {
        // Heredoc: extract first non-empty line after <<'EOF' or <<EOF
        const heredocMatch = cmd.match(/<<'?EOF'?\s*\n(.+?)(?:\n|$)/);
        if (heredocMatch) {
          commitMsg = heredocMatch[1].trim();
        }
      }
      if (commitMsg) {
        if (tb.status === "completed") commitList.push(commitMsg);
        activities.push({
          id: tb.id, icon: "commit", status: tb.status as ActivityMsg["status"],
          text: commitMsg,
          detail: cmd,
        });
      }

      // Generic bash (not branch/commit)
      if (!branchMatch && !commitMsg) {
        const shortCmd = cmd.length > 60 ? cmd.slice(0, 57) + "..." : cmd;
        activities.push({
          id: tb.id, icon: "bash", status: tb.status as ActivityMsg["status"],
          text: `$ ${shortCmd}`,
          detail: cmd,
        });
      }
    }

    // Changed files: claude-code_agent -> Edit/Write
    if (isClaudeCode && (tb.toolName === "Edit" || tb.toolName === "Write")) {
      hasClaudeCodeBlocks = true;
      const filePath = (tb.toolInput as Record<string, string>)?.file_path;
      if (filePath) {
        const short = shortenPath(filePath);
        if (tb.status === "completed") fileSet.add(short);
        const verb = tb.toolName === "Edit" ? "Editing" : "Writing";
        activities.push({
          id: tb.id,
          icon: tb.toolName === "Edit" ? "edit" : "write",
          status: tb.status as ActivityMsg["status"],
          text: `${verb} ${short}`,
          detail: filePath,
        });
      }
    }

    // Read: claude-code_agent -> Read
    if (isClaudeCode && tb.toolName === "Read") {
      hasClaudeCodeBlocks = true;
      const filePath = (tb.toolInput as Record<string, string>)?.file_path;
      if (filePath) {
        activities.push({
          id: tb.id,
          icon: "read",
          status: tb.status as ActivityMsg["status"],
          text: `Reading ${shortenPath(filePath)}`,
          detail: filePath,
        });
      }
    }

    // Search: claude-code_agent -> Glob/Grep
    if (isClaudeCode && (tb.toolName === "Glob" || tb.toolName === "Grep")) {
      hasClaudeCodeBlocks = true;
      const pattern = (tb.toolInput as Record<string, string>)?.pattern || "";
      activities.push({
        id: tb.id,
        icon: "search",
        status: tb.status as ActivityMsg["status"],
        text: `${tb.toolName}: ${pattern.length > 50 ? pattern.slice(0, 47) + "..." : pattern}`,
        detail: pattern,
      });
    }

    // Subtasks: eightton_agent -> patch subtask tool
    if (isEightton && tb.toolName.includes("patch_issues") && tb.toolName.includes("subtasks")) {
      const input = tb.toolInput as Record<string, string>;
      const subtaskId = input?.subtask_id;
      const status = input?.status;
      if (subtaskId && (status === "in_progress" || status === "completed")) {
        subtaskMap.set(subtaskId, { subtask_id: subtaskId, status });
        activities.push({
          id: tb.id,
          icon: "subtask",
          status: tb.status as ActivityMsg["status"],
          text: `${subtaskId} → ${status}`,
        });
      }
    }
  }

  if (!hasClaudeCodeBlocks) return null;

  const subtasks = Array.from(subtaskMap.values());
  const changedFiles = Array.from(fileSet);

  if (!branch && subtasks.length === 0 && changedFiles.length === 0 && commitList.length === 0 && activities.length === 0) {
    return null;
  }

  return { branch, subtasks, changedFiles, commits: commitList, activities };
}

/* ── Sub-components ───────────────────────────────── */

function SubtaskBadge({ subtask }: { subtask: SubtaskInfo }) {
  const isCompleted = subtask.status === "completed";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-medium ${
        isCompleted
          ? "bg-[var(--cc-success)]/10 text-[var(--cc-success)]"
          : "bg-[var(--cc-accent-dim)] text-[var(--cc-accent)]"
      }`}
    >
      {isCompleted ? (
        <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
          <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <span className="w-2.5 h-2.5 border-[1.5px] border-current border-t-transparent rounded-full animate-spin" />
      )}
      {subtask.subtask_id}
    </span>
  );
}

function TerminalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="16" height="14" rx="2" />
      <path d="M6 8l3 3-3 3" />
      <path d="M11 14h4" />
    </svg>
  );
}

function BranchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor">
      <path d="M9.5 3.25a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6A2.5 2.5 0 0 1 3.5 6v-.628a2.25 2.25 0 1 1 1.5 0V6a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25Zm-6 0a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Zm8.25-.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM4.25 12a2.25 2.25 0 1 1 0 .002v-.001Zm0 .75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z" />
    </svg>
  );
}

/* ── Messages Feed (max 3 visible, slide-up) ── */

const MSG_H = 24; // px per row (slightly smaller than activity)
const MSG_VISIBLE = 3;

function MessagesFeed({ messages }: { messages: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const canExpand = messages.length > MSG_VISIBLE;
  const overflow = Math.max(0, messages.length - MSG_VISIBLE);
  const collapsedTranslateY = -(overflow * MSG_H);
  const collapsedHeight = Math.min(messages.length, MSG_VISIBLE) * MSG_H;

  const MAX_EXPANDED_H = 8 * MSG_H;
  const expandedHeight = Math.min(messages.length * MSG_H, MAX_EXPANDED_H);

  const toggleExpand = () => {
    const next = !expanded;
    if (!next && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setExpanded(next);
    if (next) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  };

  if (messages.length === 0) return null;

  return (
    <div className="px-4 py-2.5 cc-section">
      <button
        onClick={canExpand ? toggleExpand : undefined}
        className={`flex items-center gap-2 mb-1 w-full text-left ${
          canExpand ? "cursor-pointer group" : ""
        }`}
      >
        <span className="text-[11px] text-[var(--cc-text-dim)] font-medium uppercase tracking-wider font-mono group-hover:text-[var(--cc-text)] transition-colors">
          Messages
        </span>
        {canExpand && (
          <>
            <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--cc-accent-dim)] text-[10px] text-[var(--cc-accent)] font-mono font-bold">{messages.length}</span>
            <svg
              className={`w-2.5 h-2.5 text-[var(--cc-text-faint)] transition-transform duration-300 ${
                expanded ? "rotate-180" : ""
              }`}
              viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
            >
              <path d="M2.5 4L5 6.5 7.5 4" />
            </svg>
          </>
        )}
      </button>

      <div
        ref={scrollRef}
        className={expanded ? "overflow-y-auto code-feed-scroll" : "overflow-hidden"}
        style={{
          height: expanded ? expandedHeight : collapsedHeight,
          transition: "height 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          style={{
            transform: expanded ? "translateY(0)" : `translateY(${collapsedTranslateY}px)`,
            transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {messages.map((msg, i) => {
            const isHidden = !expanded && i < overflow;
            return (
              <div
                key={i}
                className="flex items-center gap-2"
                style={{
                  height: MSG_H,
                  opacity: isHidden ? 0 : 1,
                  transition: "opacity 0.3s ease",
                }}
              >
                <span className="text-[10px] text-[var(--cc-accent)] font-mono opacity-50">{'>'}</span>
                <div className="overflow-x-auto flex-1 min-w-0 code-feed-scroll">
                  <span className="text-[11px] text-[var(--cc-text-dim)] font-mono whitespace-nowrap leading-none">
                    {msg}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Activity Feed (max 3 visible, smooth translateY) ── */

const ITEM_H = 28; // px per row
const VISIBLE = 3;

const ACTIVITY_ICONS: Record<ActivityMsg["icon"], React.ReactNode> = {
  edit: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11.5 1.5l3 3L5 14H2v-3L11.5 1.5z" />
    </svg>
  ),
  write: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 14h12M2 2h8l4 4v8" />
    </svg>
  ),
  bash: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6l3 3-3 3M8 12h5" />
    </svg>
  ),
  subtask: (
    <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6l3 3 5-5" />
    </svg>
  ),
  commit: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v4M8 11v4" />
    </svg>
  ),
  branch: (
    <BranchIcon className="w-3 h-3" />
  ),
  read: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 2h4l2 2h6v10H2V2z" />
    </svg>
  ),
  search: (
    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7" cy="7" r="4" />
      <path d="M10 10l4 4" />
    </svg>
  ),
};

function StatusDot({ status }: { status: ActivityMsg["status"] }) {
  if (status === "running") {
    return (
      <span className="w-2 h-2 flex-shrink-0 rounded-full bg-[var(--cc-accent)] cc-pulse" />
    );
  }
  if (status === "completed") {
    return (
      <svg className="w-2.5 h-2.5 flex-shrink-0 text-[var(--cc-success)]" viewBox="0 0 10 10" fill="none">
        <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // error — X icon
  return (
    <svg className="w-2.5 h-2.5 flex-shrink-0 text-[var(--cc-error)]" viewBox="0 0 10 10" fill="none">
      <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ActivityRow({
  activity,
  expandedId,
  onToggle,
}: {
  activity: ActivityMsg;
  expandedId: string | null;
  onToggle: (id: string) => void;
}) {
  const isOpen = expandedId === activity.id;
  return (
    <div>
      <button
        onClick={() => onToggle(activity.id)}
        className="flex items-center gap-2 w-full text-left group"
        style={{ height: ITEM_H }}
      >
        <StatusDot status={activity.status} />
        <span className="flex-shrink-0 text-[var(--cc-text-dim)] group-hover:text-[var(--cc-accent)] transition-colors">
          {ACTIVITY_ICONS[activity.icon]}
        </span>
        <span className={`text-[12px] font-mono truncate leading-none transition-colors ${
          activity.status === "running"
            ? "text-[var(--cc-text)]"
            : "text-[var(--cc-text-dim)] group-hover:text-[var(--cc-text)]"
        }`}>
          {activity.text}
        </span>
        {activity.detail && (
          <svg
            className={`w-2.5 h-2.5 ml-auto flex-shrink-0 text-[var(--cc-text-faint)] transition-transform duration-200 ${
              isOpen ? "rotate-180" : ""
            }`}
            viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
          >
            <path d="M2.5 4L5 6.5 7.5 4" />
          </svg>
        )}
      </button>
      {isOpen && activity.detail && (
        <div className="pl-[34px] pb-1.5 pt-0.5">
          <code className="text-[10px] font-mono text-[var(--cc-text-faint)] break-all leading-relaxed block">
            {activity.detail}
          </code>
        </div>
      )}
    </div>
  );
}

function ActivityFeed({ activities }: { activities: ActivityMsg[] }) {
  const [expanded, setExpanded] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const canExpand = activities.length > VISIBLE;

  // Collapsed: shift inner track so last 3 are visible
  const overflow = Math.max(0, activities.length - VISIBLE);
  const collapsedTranslateY = -(overflow * ITEM_H);
  const collapsedHeight = Math.min(activities.length, VISIBLE) * ITEM_H;

  // Expanded: show all, max-height capped for scroll
  const MAX_EXPANDED_H = 8 * ITEM_H;
  const expandedHeight = Math.min(activities.length * ITEM_H, MAX_EXPANDED_H);

  const toggleExpand = () => {
    const next = !expanded;
    if (!next && scrollRef.current) {
      // Reset scroll before collapsing so translateY works correctly
      scrollRef.current.scrollTop = 0;
    }
    setExpanded(next);
    if (next) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  };

  const toggleDetail = (id: string) => setExpandedId(expandedId === id ? null : id);

  if (activities.length === 0) return null;

  return (
    <div className="px-4 py-2.5 cc-section">
      {/* Header — clickable to expand */}
      <button
        onClick={canExpand ? toggleExpand : undefined}
        className={`flex items-center gap-2 mb-1.5 w-full text-left ${
          canExpand ? "cursor-pointer group" : ""
        }`}
      >
        <span className="text-[11px] text-[var(--cc-text-dim)] font-medium uppercase tracking-wider font-mono group-hover:text-[var(--cc-text)] transition-colors">
          Activity
        </span>
        {canExpand && (
          <>
            <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--cc-accent-dim)] text-[10px] text-[var(--cc-accent)] font-mono font-bold">
              {activities.length}
            </span>
            <svg
              className={`w-2.5 h-2.5 text-[var(--cc-text-faint)] transition-transform duration-300 ${
                expanded ? "rotate-180" : ""
              }`}
              viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
            >
              <path d="M2.5 4L5 6.5 7.5 4" />
            </svg>
          </>
        )}
      </button>

      {/* Feed viewport */}
      <div
        ref={scrollRef}
        className={expanded ? "overflow-y-auto code-feed-scroll" : "overflow-hidden"}
        style={{
          height: expanded ? expandedHeight : collapsedHeight,
          transition: "height 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Inner track */}
        <div
          style={{
            transform: expanded ? "translateY(0)" : `translateY(${collapsedTranslateY}px)`,
            transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {activities.map((a, i) => {
            const isHidden = !expanded && i < overflow;
            return (
              <div
                key={a.id}
                style={{
                  opacity: isHidden ? 0 : 1,
                  transition: "opacity 0.3s ease",
                }}
              >
                <ActivityRow
                  activity={a}
                  expandedId={expandedId}
                  onToggle={toggleDetail}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Main Component ───────────────────────────────── */

export default function ClaudeCodeCard({
  toolBlocks,
  content,
  subagentContent,
  isStreaming = false,
}: {
  toolBlocks: ToolBlock[];
  content?: string;
  subagentContent?: string;
  isStreaming?: boolean;
}) {
  const currentThreadId = useChatStore((s) => s.currentThreadId);
  const [rollbackState, setRollbackState] = useState<RollbackState>("idle");
  const [rollbackResult, setRollbackResult] = useState<{
    subtasks_rolled_back: string[];
    branch_deleted: string | null;
  } | null>(null);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  const data = useMemo(() => extractCodeChanges(toolBlocks), [toolBlocks]);

  // Parse LLM text content into message strings for MessagesFeed
  // During streaming: use subagent tokens (line-level) if available
  // After streaming: use supervisor content (section-level)
  const parsedMessages = useMemo(() => {
    if (isStreaming && subagentContent) {
      return parseSubagentContent(subagentContent);
    }
    return parseContentToMessages(content || "", isStreaming);
  }, [content, subagentContent, isStreaming]);

  if (!data) return null;

  const handleRollback = async () => {
    if (!currentThreadId) return;
    setRollbackState("loading");
    setRollbackError(null);
    try {
      const res = await rollbackWorkflow(currentThreadId);
      setRollbackResult(res.results);
      setRollbackState("done");
    } catch (e) {
      setRollbackError(e instanceof Error ? e.message : "Rollback failed");
      setRollbackState("error");
    }
  };

  return (
    <div className="claude-code-card rounded-xl overflow-hidden mb-3 animate-card-reveal">
      {/* Header */}
      <div className="cc-header flex items-center gap-2.5 px-4 py-3">
        <TerminalIcon className="w-4 h-4 text-[var(--cc-accent)]" />
        <span className="text-[13px] font-semibold font-mono text-[var(--cc-text)]">Claude Code</span>
        {isStreaming && (
          <span className="flex items-center gap-1.5 text-[10px] text-[var(--cc-accent)] font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--cc-accent)] cc-pulse" />
            running
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {data.changedFiles.length > 0 && (
            <span className="text-[11px] text-[var(--cc-text-dim)] font-mono">
              {data.changedFiles.length} file{data.changedFiles.length !== 1 ? "s" : ""}
            </span>
          )}
          {/* Rollback button — hidden during streaming */}
          {!isStreaming && rollbackState === "idle" && (
            <button
              onClick={() => setRollbackState("confirm")}
              className="px-2 py-0.5 rounded text-[11px] font-mono font-medium text-[var(--cc-error)] bg-[var(--cc-error)]/10 border border-[var(--cc-error)]/20 hover:bg-[var(--cc-error)]/20 transition-colors"
            >
              Rollback
            </button>
          )}
          {rollbackState === "done" && (
            <span className="text-[11px] text-[var(--cc-success)] font-mono font-medium">Rolled back</span>
          )}
        </div>
      </div>

      {/* Rollback confirm bar */}
      {rollbackState === "confirm" && (
        <div className="px-4 py-2.5 bg-[var(--cc-error)]/5 cc-section flex items-center gap-3">
          <span className="text-[12px] font-mono text-[var(--cc-error)] flex-1">
            Git changes and subtask status will be reset.
          </span>
          <button
            onClick={handleRollback}
            className="px-2.5 py-1 rounded text-[11px] font-mono font-semibold text-white bg-[var(--cc-error)]/80 hover:bg-[var(--cc-error)] transition-colors"
          >
            Yes, rollback
          </button>
          <button
            onClick={() => setRollbackState("idle")}
            className="px-2.5 py-1 rounded text-[11px] font-mono text-[var(--cc-text-dim)] hover:text-[var(--cc-text)] transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Rollback loading */}
      {rollbackState === "loading" && (
        <div className="px-4 py-2.5 cc-section flex items-center gap-2">
          <span className="w-3 h-3 border-2 border-[var(--cc-accent)] border-t-transparent rounded-full animate-spin" />
          <span className="text-[12px] font-mono text-[var(--cc-text-dim)]">Rolling back...</span>
        </div>
      )}

      {/* Rollback done */}
      {rollbackState === "done" && rollbackResult && (
        <div className="px-4 py-2.5 bg-[var(--cc-success)]/5 cc-section">
          <div className="text-[12px] font-mono text-[var(--cc-success)] space-y-0.5">
            {rollbackResult.subtasks_rolled_back.length > 0 && (
              <p>Subtasks rolled back: {rollbackResult.subtasks_rolled_back.join(", ")}</p>
            )}
            {rollbackResult.branch_deleted && (
              <p>Branch deleted: {rollbackResult.branch_deleted}</p>
            )}
            {rollbackResult.subtasks_rolled_back.length === 0 && !rollbackResult.branch_deleted && (
              <p>No changes to rollback.</p>
            )}
          </div>
        </div>
      )}

      {/* Rollback error */}
      {rollbackState === "error" && (
        <div className="px-4 py-2.5 bg-[var(--cc-error)]/5 cc-section flex items-center gap-3">
          <span className="text-[12px] font-mono text-[var(--cc-error)] flex-1">{rollbackError}</span>
          <button
            onClick={handleRollback}
            className="px-2.5 py-1 rounded text-[11px] font-mono font-medium text-[var(--cc-error)] hover:opacity-80 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Branch */}
      {data.branch && (
        <div className="px-4 py-2.5 cc-section flex items-center gap-2">
          <BranchIcon className="w-3.5 h-3.5 text-[var(--cc-accent)] flex-shrink-0" />
          <span className="text-[12px] font-mono text-[var(--cc-accent)]">{data.branch}</span>
        </div>
      )}

      {/* Subtasks */}
      {data.subtasks.length > 0 && (
        <div className="px-4 py-2.5 cc-section">
          <div className="text-[11px] text-[var(--cc-text-dim)] font-medium font-mono uppercase tracking-wider mb-2">
            Subtasks
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.subtasks.map((st) => (
              <SubtaskBadge key={st.subtask_id} subtask={st} />
            ))}
          </div>
        </div>
      )}

      {/* Messages Feed — accumulated LLM text */}
      {parsedMessages.length > 0 && (
        <MessagesFeed messages={parsedMessages} />
      )}

      {/* Activity Feed — tool operations only */}
      {data.activities.length > 0 && (
        <ActivityFeed activities={data.activities} />
      )}

      {/* Changed Files — hidden during streaming */}
      {!isStreaming && data.changedFiles.length > 0 && (
        <div className="px-4 py-2.5 cc-section">
          <div className="text-[11px] text-[var(--cc-text-dim)] font-medium font-mono uppercase tracking-wider mb-1.5">
            Changed Files ({data.changedFiles.length})
          </div>
          <div className="space-y-0.5">
            {data.changedFiles.map((file) => (
              <div key={file} className="flex items-center gap-2 text-[12px] font-mono text-[var(--cc-text-dim)] leading-relaxed truncate">
                <span className="text-[var(--cc-accent)] text-[10px]">M</span>
                {file}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Commits — hidden during streaming */}
      {!isStreaming && data.commits.length > 0 && (
        <div className="px-4 py-2.5">
          <div className="text-[11px] text-[var(--cc-text-dim)] font-medium font-mono uppercase tracking-wider mb-1.5">
            Commits ({data.commits.length})
          </div>
          <div className="space-y-1">
            {data.commits.map((msg, i) => (
              <div key={i} className="flex items-center gap-2 text-[12px] font-mono leading-relaxed truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--cc-accent)] flex-shrink-0" />
                <span className="text-[var(--cc-text)]">{msg}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
