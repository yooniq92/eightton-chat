"use client";

import { useCallback, useRef } from "react";
import { useChatStore } from "@/stores/chatStore";
import { API_URL } from "@/lib/api";

export function useSSE() {
  const abortRef = useRef<AbortController | null>(null);

  const startStream = useCallback(
    async (threadId: string, message: string, model?: string | null) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const store = useChatStore.getState();
      // setIsStreaming is now called in sendMessage before this
      store.setStreamingThreadId(threadId);

      try {
        const res = await fetch(`${API_URL}/api/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ thread_id: threadId, message, ...(model && { model }) }),
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Stream error: ${res.status}`);
        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let currentEventType = "";
        let currentAgentBlockId: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              currentEventType = line.slice(7).trim();
              continue;
            }

            if (line.startsWith("data: ")) {
              let data;
              try {
                data = JSON.parse(line.slice(6));
              } catch {
                continue;
              }

              const store = useChatStore.getState();

              // Skip updates if thread has been switched
              if (store.streamingThreadId !== threadId) {
                break;
              }

              switch (currentEventType) {
                case "token":
                case "message":
                  store.updateLastAssistantContent(data.content);
                  break;

                case "agent_start": {
                  const agentBlock = {
                    id: `agent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    toolName: data.agent,
                    toolInput: {},
                    status: "running" as const,
                    server: data.server,
                    icon: data.icon,
                  };
                  currentAgentBlockId = agentBlock.id;
                  store.addToolBlock(agentBlock);
                  break;
                }

                case "agent_end": {
                  const msgs = store.messages;
                  const lastMsg = msgs[msgs.length - 1];
                  const runningAgent = lastMsg?.toolBlocks?.find(
                    (tb) => tb.toolName === data.agent && tb.status === "running"
                  );
                  const agentStatus = data.error ? "error" as const : "completed" as const;
                  if (runningAgent) {
                    store.updateToolBlock(runningAgent.id, { status: agentStatus });
                    // Auto-complete any running child tools as error (they never got proper tool_end)
                    lastMsg?.toolBlocks
                      ?.filter(
                        (tb) =>
                          tb.parentAgentId === runningAgent.id &&
                          tb.status === "running"
                      )
                      .forEach((tb) =>
                        store.updateToolBlock(tb.id, { status: "error" })
                      );
                  }
                  currentAgentBlockId = null;
                  // Don't clear subagent buffer here — keep accumulated messages
                  // visible until the entire stream finishes (cleared in finally block)
                  break;
                }

                case "subagent_token": {
                  store.appendSubagentToken(data.content);
                  break;
                }

                case "tool_start": {
                  // Resolve parent: prefer local tracking, fallback to backend hint
                  let parentId = currentAgentBlockId || undefined;
                  if (!parentId && data.parent_agent) {
                    const msgs3 = store.messages;
                    const lastMsg3 = msgs3[msgs3.length - 1];
                    const runningParent = lastMsg3?.toolBlocks?.find(
                      (tb) => tb.id.startsWith("agent-") && tb.toolName === data.parent_agent && tb.status === "running"
                    );
                    if (runningParent) parentId = runningParent.id;
                  }
                  const toolBlock = {
                    id: `tool-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    toolName: data.tool_name,
                    toolInput: data.tool_input,
                    status: "running" as const,
                    server: data.server,
                    icon: data.icon,
                    parentAgentId: parentId,
                  };
                  store.addToolBlock(toolBlock);
                  break;
                }

                case "tool_end": {
                  const msgs2 = store.messages;
                  const lastMsg2 = msgs2[msgs2.length - 1];
                  const runningBlock = lastMsg2?.toolBlocks?.find(
                    (tb) => tb.toolName === data.tool_name && tb.status === "running"
                  );
                  if (runningBlock) {
                    const toolStatus = data.error ? "error" as const : "completed" as const;
                    store.updateToolBlock(runningBlock.id, {
                      toolOutput: data.tool_output,
                      status: toolStatus,
                    });
                  }
                  break;
                }

                case "heartbeat":
                  // Agent is alive but busy (long subagent call). No action needed.
                  break;

                case "done":
                  break;

                case "error":
                  console.error("SSE error:", data.message);
                  store.updateLastAssistantContent(
                    `\n\n> ⚠️ ${data.message || "오류가 발생했습니다."}`
                  );
                  break;
              }

              currentEventType = "";
            }
          }
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name !== "AbortError") {
          console.error("SSE error:", error);
        }
      } finally {
        const store = useChatStore.getState();
        // Only clear streaming state if this is still the active stream
        if (store.streamingThreadId === threadId) {
          store.setIsStreaming(false);
          store.setStreamingThreadId(null);
        }
        store.clearSubagentBuffer();
        store.fetchThreads();
      }
    },
    []
  );

  const stopStream = useCallback(() => {
    abortRef.current?.abort();
    const store = useChatStore.getState();
    store.setIsStreaming(false);
    store.setStreamingThreadId(null);

    // Also tell the server to stop the agent
    const threadId = store.currentThreadId;
    if (threadId) {
      fetch(`${API_URL}/api/chat/stop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread_id: threadId }),
      }).catch(() => {});
    }
  }, []);

  return { startStream, stopStream };
}
