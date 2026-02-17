"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ToolBlock } from "@/lib/types";
import { useChatStore } from "@/stores/chatStore";
import { groupToolBlocks, isAgentGroup } from "@/lib/agentGroups";
import WorkflowTimeline from "./WorkflowTimeline";
import { API_URL } from "@/lib/api";

type IslandMode = "hidden" | "expanded" | "summary";

export default function AgentIslandBar() {
  const { messages, isStreaming } = useChatStore();
  const [mode, setMode] = useState<IslandMode>("hidden");
  const [snapshot, setSnapshot] = useState<ToolBlock[] | null>(null);
  const prevStreamingRef = useRef(isStreaming);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  const lastMsg = messages[messages.length - 1];
  const liveToolBlocks =
    lastMsg?.role === "assistant" && isStreaming && lastMsg.toolBlocks?.length
      ? lastMsg.toolBlocks
      : null;

  // Mode transitions
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;

    if (isStreaming && liveToolBlocks) {
      if (collapseTimerRef.current) {
        clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = null;
      }
      setMode("expanded");
    } else if (wasStreaming && !isStreaming) {
      const lastAssistant = messages[messages.length - 1];
      if (lastAssistant?.role === "assistant" && lastAssistant.toolBlocks?.length) {
        setSnapshot([...lastAssistant.toolBlocks]);
        collapseTimerRef.current = setTimeout(() => {
          setMode("summary");
          collapseTimerRef.current = null;
        }, 800);
      } else {
        setMode("hidden");
        setSnapshot(null);
      }
    }
  }, [isStreaming, liveToolBlocks, messages]);

  // Smooth auto-scroll with custom easing (slow & buttery)
  useEffect(() => {
    const el = scrollRef.current;
    if (mode !== "expanded" || !el) return;

    cancelAnimationFrame(rafRef.current);
    const target = el.scrollHeight - el.clientHeight;
    const start = el.scrollTop;
    const distance = target - start;
    if (distance <= 0) return;

    const duration = 600;
    let t0: number | null = null;

    function step(ts: number) {
      if (!t0) t0 = ts;
      const p = Math.min((ts - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3); // cubic ease-out
      el!.scrollTop = start + distance * ease;
      if (p < 1) rafRef.current = requestAnimationFrame(step);
    }
    rafRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafRef.current);
  }, [mode, liveToolBlocks?.length]);

  // Clear summary when a new user message is sent
  useEffect(() => {
    if (lastMsg?.role === "user" && mode !== "hidden") {
      setMode("hidden");
      setSnapshot(null);
      if (collapseTimerRef.current) {
        clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = null;
      }
    }
  }, [lastMsg?.role, lastMsg?.id, mode]);

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const toggleExpand = useCallback(() => {
    setMode((prev) => (prev === "summary" ? "expanded" : "summary"));
  }, []);

  const displayBlocks = mode === "expanded" && isStreaming ? liveToolBlocks : snapshot;

  if (mode === "hidden" || !displayBlocks) return null;

  // Summary data — last agent only
  const items = groupToolBlocks(displayBlocks);
  const agents = items.filter(isAgentGroup);
  const lastAgent = agents.length > 0
    ? {
        name: agents[agents.length - 1].agent.toolName,
        icon: agents[agents.length - 1].agent.icon,
      }
    : null;
  const totalTools = displayBlocks.filter((b) => !b.id.startsWith("agent-")).length;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20">
      <div className="island-glass rounded-3xl overflow-hidden animate-islandSlideDown w-[560px] max-w-[calc(100vw-2rem)]">
        {mode === "expanded" && (
          <div ref={scrollRef} className="max-h-[135px] overflow-y-auto island-scroll px-3 pt-3 pb-1.5">
            <WorkflowTimeline toolBlocks={displayBlocks} />
          </div>
        )}

        {mode === "summary" && lastAgent && (
          <button
            onClick={toggleExpand}
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:brightness-110 transition-all"
          >
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.06] text-xs text-[var(--text-secondary)]">
              {lastAgent.icon ? (
                <img src={`${API_URL}${lastAgent.icon}`} alt={lastAgent.name} className="w-3.5 h-3.5 rounded object-contain" />
              ) : (
                <span className="w-3.5 h-3.5 rounded bg-white/[0.08] flex items-center justify-center text-[8px] font-bold text-[var(--text-muted)]">
                  {lastAgent.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="font-mono">{lastAgent.name}</span>
              <svg className="w-3 h-3 text-emerald-400" viewBox="0 0 12 12" fill="none">
                <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="ml-auto text-[11px] text-[var(--text-muted)] px-2 py-0.5 rounded-full bg-white/[0.06]">
              {totalTools} tool{totalTools !== 1 ? "s" : ""}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
