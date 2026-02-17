"use client";

import { useMemo } from "react";
import { ToolBlock } from "@/lib/types";
import { groupToolBlocks, isAgentGroup } from "@/lib/agentGroups";
import AgentTimelineStep from "./AgentTimelineStep";
import ToolTimelineItem from "./ToolTimelineItem";

interface WorkflowTimelineProps {
  toolBlocks: ToolBlock[];
}

export default function WorkflowTimeline({ toolBlocks }: WorkflowTimelineProps) {
  const items = useMemo(() => groupToolBlocks(toolBlocks), [toolBlocks]);

  if (items.length === 0) return null;

  return (
    <div className="relative">
      {/* Vertical timeline rail */}
      <div className="absolute left-[9px] top-2 bottom-2 w-[2px] bg-[var(--border-color-medium)]" />

      <div className="space-y-3">
        {items.map((item) => {
          if (isAgentGroup(item)) {
            return <AgentTimelineStep key={item.agent.id} group={item} />;
          }
          // Orphan tool — render as standalone timeline item
          const orphan = item;
          return (
            <div key={orphan.id} className="relative flex items-start gap-0">
              {/* Small node */}
              <div className="flex-shrink-0 relative z-10">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                    orphan.status === "running"
                      ? "border-[var(--accent)] bg-[var(--bg-primary)] timeline-node-running"
                      : orphan.status === "error"
                      ? "border-red-400 bg-[var(--bg-primary)]"
                      : "border-emerald-400 bg-[var(--bg-primary)]"
                  }`}
                >
                  {orphan.status === "running" ? (
                    <span className="w-2.5 h-2.5 border-[1.5px] border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                  ) : orphan.status === "error" ? (
                    <svg className="w-2.5 h-2.5 text-red-400" viewBox="0 0 10 10" fill="none">
                      <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  )}
                </div>
              </div>
              <div className="flex-1 ml-3 -mt-0.5">
                <ToolTimelineItem toolBlock={orphan} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
