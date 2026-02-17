"use client";

import { useMemo } from "react";
import { ToolBlock } from "@/lib/types";

/* ── Types ─────────────────────────────────────────── */

interface Subtask {
  id: string;
  title: string;
  description?: string | null;
  status: string; // "pending" | "in_progress" | "completed"
  completed_at?: string | null;
}

interface Issue {
  id?: string;
  github_repo: string;
  github_issue_number: number;
  github_issue_url?: string | null;
  title: string;
  description?: string | null;
  state: string; // "open" | "closed"
  labels: string[];
  assignees: string[];
  subtasks: Subtask[];
}

/* ── Helpers ───────────────────────────────────────── */

function extractIssueList(toolOutput: unknown): Issue[] | null {
  if (!toolOutput) return null;

  // Direct array of issues
  if (Array.isArray(toolOutput)) {
    if (toolOutput.length > 0 && toolOutput[0].github_issue_number != null && toolOutput[0].title) {
      return toolOutput as Issue[];
    }
    return null;
  }

  // Wrapped in a key
  if (typeof toolOutput === "object") {
    for (const val of Object.values(toolOutput as Record<string, unknown>)) {
      if (Array.isArray(val) && val.length > 0 && val[0]?.github_issue_number != null) {
        return val as Issue[];
      }
    }
  }

  // String fallback
  if (typeof toolOutput === "string") {
    try {
      return extractIssueList(JSON.parse(toolOutput));
    } catch { /* ignore */ }
  }

  return null;
}

function extractSingleIssue(toolOutput: unknown): Issue | null {
  if (!toolOutput || typeof toolOutput !== "object" || Array.isArray(toolOutput)) return null;
  const out = toolOutput as Record<string, unknown>;
  if (out.github_issue_number != null && out.title) return out as unknown as Issue;

  // String fallback
  if (typeof toolOutput === "string") {
    try {
      return extractSingleIssue(JSON.parse(toolOutput));
    } catch { /* ignore */ }
  }
  return null;
}

/* ── Sub-components ────────────────────────────────── */

function StateBadge({ state }: { state: string }) {
  const isOpen = state.toLowerCase() === "open";
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
        isOpen
          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
          : "bg-purple-500/15 text-purple-400 border border-purple-500/20"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? "bg-emerald-400" : "bg-purple-400"}`} />
      {isOpen ? "Open" : "Closed"}
    </span>
  );
}

function LabelBadge({ label }: { label: string }) {
  return (
    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-surface-active)] text-[var(--text-muted)] border border-[var(--border-color)]">
      {label}
    </span>
  );
}

function SubtaskStatus({ status }: { status: string }) {
  if (status === "completed") {
    return (
      <svg className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4.5 8l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="w-3.5 h-3.5 flex-shrink-0 flex items-center justify-center">
        <span className="w-2.5 h-2.5 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </span>
    );
  }
  return (
    <svg className="w-3.5 h-3.5 text-[var(--text-faint)] flex-shrink-0" viewBox="0 0 16 16" fill="none">
      <rect x="1" y="1" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IssueIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
      <path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z" />
    </svg>
  );
}

/* ── Issue List Card ───────────────────────────────── */

function IssueListView({ issues, repo }: { issues: Issue[]; repo?: string }) {
  const openCount = issues.filter((i) => i.state === "open").length;
  const closedCount = issues.filter((i) => i.state === "closed").length;

  return (
    <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-color)]">
        <IssueIcon className="w-4 h-4 text-[var(--accent)]" />
        <span className="text-[13px] font-semibold text-[var(--text-primary)]">Issues</span>
        {repo && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-muted)] font-mono">
            {repo}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2.5 text-[11px] font-medium">
          {openCount > 0 && <span className="text-emerald-400">{openCount} open</span>}
          {closedCount > 0 && <span className="text-purple-400">{closedCount} closed</span>}
        </div>
      </div>

      {/* Issue rows */}
      <div className="divide-y divide-[var(--border-color)]">
        {issues.map((issue) => (
          <div
            key={issue.github_issue_number}
            className="flex items-start gap-3 px-4 py-2.5 hover:bg-[var(--bg-surface)]/40 transition-colors"
          >
            {/* Issue number */}
            <span className="flex-shrink-0 text-[12px] font-mono text-[var(--accent)] pt-0.5 w-8 text-right">
              #{issue.github_issue_number}
            </span>

            {/* Title + labels */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13px] text-[var(--text-primary)] leading-snug">
                  {issue.title}
                </span>
                {issue.labels.map((label) => (
                  <LabelBadge key={label} label={label} />
                ))}
              </div>
              {issue.assignees.length > 0 && (
                <span className="text-[11px] text-[var(--text-faint)] mt-0.5 block">
                  {issue.assignees.join(", ")}
                </span>
              )}
            </div>

            {/* State */}
            <div className="flex-shrink-0">
              <StateBadge state={issue.state} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Issue Detail Card ─────────────────────────────── */

function IssueDetailView({ issue }: { issue: Issue }) {
  const completedCount = issue.subtasks.filter((s) => s.status === "completed").length;
  const totalSubtasks = issue.subtasks.length;
  const progress = totalSubtasks > 0 ? Math.round((completedCount / totalSubtasks) * 100) : 0;

  return (
    <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-color)]">
        <div className="flex items-start gap-2.5">
          <IssueIcon className="w-4 h-4 text-[var(--accent)] mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                {issue.title}
              </span>
              <span className="text-[12px] font-mono text-[var(--text-muted)]">
                #{issue.github_issue_number}
              </span>
              <StateBadge state={issue.state} />
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {issue.labels.map((label) => (
                <LabelBadge key={label} label={label} />
              ))}
              {issue.assignees.length > 0 && (
                <span className="text-[11px] text-[var(--text-faint)]">
                  {issue.assignees.join(", ")}
                </span>
              )}
              {issue.github_repo && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-faint)] font-mono">
                  {issue.github_repo}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Subtasks */}
      {totalSubtasks > 0 && (
        <div className="border-b border-[var(--border-color)]">
          {/* Progress bar */}
          <div className="px-4 py-2 flex items-center gap-3">
            <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-surface-active)] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium flex-shrink-0">
              {completedCount}/{totalSubtasks}
            </span>
          </div>

          {/* Subtask list */}
          <div className="px-4 pb-3 space-y-1.5">
            {issue.subtasks.map((st) => (
              <div key={st.id} className="flex items-start gap-2">
                <div className="mt-0.5">
                  <SubtaskStatus status={st.status} />
                </div>
                <span
                  className={`text-[13px] leading-snug ${
                    st.status === "completed"
                      ? "text-[var(--text-faint)] line-through"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {st.title}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Main Component ────────────────────────────────── */

export default function IssueCard({ toolBlocks }: { toolBlocks: ToolBlock[] }) {
  const cards = useMemo(() => {
    const result: { key: string; node: React.ReactNode }[] = [];

    for (const tb of toolBlocks) {
      if (tb.status !== "completed") continue;

      const isIssueTool =
        tb.server === "eightton" &&
        (tb.toolName === "get_issues" || tb.toolName === "get_issue");
      if (!isIssueTool) continue;

      // Issue list
      if (tb.toolName === "get_issues") {
        const issues = extractIssueList(tb.toolOutput);
        if (issues && issues.length > 0) {
          const repo = issues[0]?.github_repo || (tb.toolInput as Record<string, unknown>)?.github_repo as string;
          result.push({ key: tb.id, node: <IssueListView issues={issues} repo={repo} /> });
          continue;
        }
      }

      // Single issue detail
      if (tb.toolName === "get_issue") {
        const issue = extractSingleIssue(tb.toolOutput);
        if (issue) {
          result.push({ key: tb.id, node: <IssueDetailView issue={issue} /> });
          continue;
        }
      }
    }

    return result;
  }, [toolBlocks]);

  if (cards.length === 0) return null;

  return (
    <div className="space-y-3 mb-3 animate-card-reveal">
      {cards.map((c) => (
        <div key={c.key}>{c.node}</div>
      ))}
    </div>
  );
}
