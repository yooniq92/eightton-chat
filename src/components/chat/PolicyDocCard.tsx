"use client";

import { useMemo } from "react";
import { ToolBlock } from "@/lib/types";

/* ── Types ─────────────────────────────────────────── */

interface PolicyRule {
  id: string;
  type: string;
  severity: string;
  description: string;
}

interface PolicyViolation {
  rule_id: string;
  rule_type: string;
  severity: string;
  description: string;
  file_path: string;
  line_number?: number | null;
  matched_pattern?: string | null;
  suggestion?: string | null;
}

/* ── Helpers ───────────────────────────────────────── */

const TYPE_LABELS: Record<string, string> = {
  protected_path: "Protected Paths",
  layer_rule: "Layer Rules",
  code_convention: "Code Conventions",
};

const TYPE_ORDER = ["protected_path", "layer_rule", "code_convention"];

/** Try to parse structured policy rules from tool output. */
function extractRules(toolOutput: unknown): PolicyRule[] | null {
  if (!toolOutput) return null;

  // Already an array
  if (Array.isArray(toolOutput)) {
    if (toolOutput.length > 0 && toolOutput[0].type && toolOutput[0].severity) {
      return toolOutput as PolicyRule[];
    }
    return null;
  }

  // Wrapped in a key (e.g. { rules: [...] })
  if (typeof toolOutput === "object") {
    for (const val of Object.values(toolOutput as Record<string, unknown>)) {
      if (Array.isArray(val) && val.length > 0 && val[0]?.type && val[0]?.severity) {
        return val as PolicyRule[];
      }
    }
  }

  // String — try JSON parse
  if (typeof toolOutput === "string") {
    try {
      const parsed = JSON.parse(toolOutput);
      return extractRules(parsed);
    } catch { /* ignore */ }
  }

  return null;
}

/** Try to parse a policy check result. */
function extractCheck(toolOutput: unknown): {
  status: string;
  violations: PolicyViolation[];
  errorCount: number;
  warningCount: number;
  filesChecked: string[];
} | null {
  if (!toolOutput || typeof toolOutput !== "object" || Array.isArray(toolOutput)) return null;
  const out = toolOutput as Record<string, unknown>;
  if (!out.status || !("violations" in out)) return null;
  return {
    status: String(out.status),
    violations: (out.violations as PolicyViolation[]) || [],
    errorCount: (out.error_count as number) ?? 0,
    warningCount: (out.warning_count as number) ?? 0,
    filesChecked: (out.files_checked as string[]) || [],
  };
}

/* ── Sub-components ────────────────────────────────── */

function SeverityBadge({ severity }: { severity: string }) {
  const isError = severity.toLowerCase() === "error";
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
        isError
          ? "bg-red-500/15 text-red-400 border border-red-500/20"
          : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
      }`}
    >
      {isError ? "ERROR" : "WARN"}
    </span>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

/* ── Rules Card ────────────────────────────────────── */

function PolicyRulesView({ rules, policyFile }: { rules: PolicyRule[]; policyFile?: string }) {
  const grouped = useMemo(() => {
    const map: Record<string, PolicyRule[]> = {};
    for (const r of rules) {
      const key = r.type || "other";
      (map[key] ??= []).push(r);
    }
    // Sort by defined order
    const sorted: [string, PolicyRule[]][] = [];
    for (const t of TYPE_ORDER) {
      if (map[t]) sorted.push([t, map[t]]);
    }
    for (const [k, v] of Object.entries(map)) {
      if (!TYPE_ORDER.includes(k)) sorted.push([k, v]);
    }
    return sorted;
  }, [rules]);

  const errorCount = rules.filter((r) => r.severity === "error").length;
  const warningCount = rules.filter((r) => r.severity === "warning").length;

  return (
    <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-color)]">
        <ShieldIcon className="w-4 h-4 text-[var(--accent)]" />
        <span className="text-[13px] font-semibold text-[var(--text-primary)]">Policy Rules</span>
        {policyFile && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-muted)] font-mono">
            {policyFile}
          </span>
        )}
        <div className="ml-auto flex items-center gap-3 text-[11px] font-medium">
          {errorCount > 0 && <span className="text-red-400">{errorCount} errors</span>}
          {warningCount > 0 && <span className="text-amber-400">{warningCount} warnings</span>}
          <span className="text-[var(--text-faint)]">{rules.length} rules</span>
        </div>
      </div>

      {/* Rule sections */}
      <div className="divide-y divide-[var(--border-color)]">
        {grouped.map(([type, typeRules]) => (
          <div key={type} className="px-4 py-3">
            <div className="flex items-center gap-2 mb-2.5">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                {TYPE_LABELS[type] || type}
              </span>
              <span className="text-[10px] text-[var(--text-faint)]">({typeRules.length})</span>
            </div>
            <div className="space-y-2">
              {typeRules.map((rule) => (
                <div key={rule.id} className="flex items-start gap-2.5">
                  <div className="flex-shrink-0 mt-0.5">
                    <SeverityBadge severity={rule.severity} />
                  </div>
                  <span className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                    {rule.description}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Check Result Card ─────────────────────────────── */

function PolicyCheckView({
  status,
  violations,
  errorCount,
  warningCount,
  filesChecked,
}: {
  status: string;
  violations: PolicyViolation[];
  errorCount: number;
  warningCount: number;
  filesChecked: string[];
}) {
  const isPassed = status === "passed";
  const isWarning = status === "warning";

  return (
    <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-color)]">
        <ShieldIcon className="w-4 h-4 text-[var(--accent)]" />
        <span className="text-[13px] font-semibold text-[var(--text-primary)]">Policy Check</span>
        <span
          className={`ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
            isPassed
              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
              : isWarning
                ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                : "bg-red-500/15 text-red-400 border border-red-500/20"
          }`}
        >
          {isPassed && (
            <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {status.toUpperCase()}
        </span>
      </div>

      {/* Summary bar */}
      <div className="px-4 py-2 flex items-center gap-4 text-[11px] text-[var(--text-muted)] border-b border-[var(--border-color)] bg-[var(--bg-surface)]/30">
        <span>{filesChecked.length} files checked</span>
        {errorCount > 0 && <span className="text-red-400">{errorCount} errors</span>}
        {warningCount > 0 && <span className="text-amber-400">{warningCount} warnings</span>}
        {isPassed && <span className="text-emerald-400">All checks passed</span>}
      </div>

      {/* Violations */}
      {violations.length > 0 && (
        <div className="divide-y divide-[var(--border-color)]">
          {violations.map((v, i) => (
            <div key={i} className="px-4 py-3">
              <div className="flex items-center gap-2 mb-1">
                <SeverityBadge severity={v.severity} />
                <span className="font-mono text-[11px] text-[var(--accent)]">
                  {v.file_path}
                  {v.line_number ? `:${v.line_number}` : ""}
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-primary)] leading-relaxed ml-[52px]">
                {v.description}
              </p>
              {v.suggestion && (
                <p className="text-[12px] text-[var(--text-muted)] mt-1 ml-[52px]">
                  <span className="text-amber-400/80 mr-1">hint:</span>
                  {v.suggestion}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Main Component ────────────────────────────────── */

export default function PolicyDocCard({ toolBlocks }: { toolBlocks: ToolBlock[] }) {
  const cards = useMemo(() => {
    const result: { key: string; node: React.ReactNode }[] = [];

    for (const tb of toolBlocks) {
      if (tb.status !== "completed") continue;

      const isPolicyTool =
        tb.server === "policy" ||
        tb.toolName.toLowerCase().includes("policy");
      if (!isPolicyTool) continue;

      // Try rules
      const rules = extractRules(tb.toolOutput);
      if (rules && rules.length > 0) {
        const policyFile = (tb.toolInput as Record<string, unknown>)?.policy_file as string | undefined;
        result.push({ key: tb.id, node: <PolicyRulesView rules={rules} policyFile={policyFile} /> });
        continue;
      }

      // Try check result
      const check = extractCheck(tb.toolOutput);
      if (check) {
        result.push({ key: tb.id, node: <PolicyCheckView {...check} /> });
      }
    }

    return result;
  }, [toolBlocks]);

  if (cards.length === 0) return null;

  return (
    <div className="space-y-3 mb-3">
      {cards.map((c) => (
        <div key={c.key}>{c.node}</div>
      ))}
    </div>
  );
}
