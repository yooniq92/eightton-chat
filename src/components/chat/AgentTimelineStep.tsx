"use client";

import { useState, useEffect, useRef } from "react";
import { AgentGroup } from "@/lib/types";
import { API_URL } from "@/lib/api";
import ToolTimelineItem from "./ToolTimelineItem";

interface AgentTimelineStepProps {
  group: AgentGroup;
}

export default function AgentTimelineStep({ group }: AgentTimelineStepProps) {
  const { agent, tools } = group;
  const isRunning = agent.status === "running";
  const isError = agent.status === "error";
  const [collapsed, setCollapsed] = useState(false);
  const prevRunningRef = useRef(isRunning);

  const iconUrl = agent.icon ? `${API_URL}${agent.icon}` : null;

  // Auto-collapse 800ms after agent completes
  useEffect(() => {
    if (prevRunningRef.current && !isRunning && tools.length > 0) {
      const timer = setTimeout(() => setCollapsed(true), 800);
      return () => clearTimeout(timer);
    }
    prevRunningRef.current = isRunning;
  }, [isRunning, tools.length]);

  return (
    <div className="relative flex items-start gap-0">
      {/* Timeline node */}
      <div className="flex-shrink-0 relative z-10">
        <div
          className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
            isRunning
              ? "border-[var(--accent)] bg-[var(--bg-primary)] timeline-node-running"
              : isError
              ? "border-red-400 bg-[var(--bg-primary)]"
              : "border-emerald-400 bg-[var(--bg-primary)]"
          }`}
        >
          {isRunning ? (
            <span className="w-2.5 h-2.5 border-[1.5px] border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          ) : isError ? (
            <svg className="w-2.5 h-2.5 text-red-400" viewBox="0 0 10 10" fill="none">
              <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="w-2.5 h-2.5 text-emerald-400" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </div>

      {/* Agent content */}
      <div className="flex-1 ml-3 min-w-0 -mt-0.5">
        {/* Agent header */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-2.5 w-full text-left py-1 rounded hover:bg-[var(--bg-surface)] transition-colors px-2 -ml-2"
        >
          {iconUrl ? (
            <img
              src={iconUrl}
              alt={agent.server || agent.toolName}
              className="w-6 h-6 rounded flex-shrink-0 object-contain"
            />
          ) : (
            <span className="flex-shrink-0 w-6 h-6 rounded bg-[var(--bg-surface-active)] flex items-center justify-center text-[10px] font-bold text-[var(--text-muted)]">
              {agent.toolName.slice(0, 2).toUpperCase()}
            </span>
          )}

          <span className="font-mono text-sm font-semibold text-[var(--text-secondary)]">
            {agent.toolName}
          </span>

          {agent.server && (
            <span className="text-[10px] text-[var(--text-muted)] px-1.5 py-0.5 rounded bg-[var(--bg-surface)]">
              {agent.server}
            </span>
          )}

          {isRunning && (
            <span className="text-xs text-[var(--text-muted)] ml-auto">Running...</span>
          )}

          {isError && (
            <span className="text-xs text-red-400/80 ml-auto">Failed</span>
          )}

          {!isRunning && collapsed && tools.length > 0 && (
            <span className="text-[10px] text-[var(--text-muted)] ml-auto px-1.5 py-0.5 rounded-full bg-[var(--bg-surface)]">
              {tools.length} tool{tools.length !== 1 ? "s" : ""}
            </span>
          )}
        </button>

        {/* Tool list */}
        {!collapsed && tools.length > 0 && (
          <div className="mt-1 mb-1 ml-1">
            {tools.map((tool) => (
              <ToolTimelineItem key={tool.id} toolBlock={tool} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
