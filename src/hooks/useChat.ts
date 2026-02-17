"use client";

import { useCallback } from "react";
import { useChatStore } from "@/stores/chatStore";
import { useSSE } from "./useSSE";
import { Message } from "@/lib/types";

export function useChat() {
  const {
    currentThreadId,
    messages,
    isStreaming,
    selectedModel,
    addMessage,
    startNewThread,
  } = useChatStore();
  const { startStream, stopStream } = useSSE();

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim()) return;

      // Guard against double-send - check and set streaming state immediately
      const store = useChatStore.getState();
      if (store.isStreaming) return;
      store.setIsStreaming(true);

      let threadId = currentThreadId;
      if (!threadId) {
        threadId = await startNewThread();
      }

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: content.trim(),
        createdAt: new Date().toISOString(),
      };
      addMessage(userMessage);

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        toolBlocks: [],
        createdAt: new Date().toISOString(),
      };
      addMessage(assistantMessage);

      await startStream(threadId, content.trim(), selectedModel);
    },
    [currentThreadId, isStreaming, selectedModel, addMessage, startNewThread, startStream]
  );

  return { messages, isStreaming, sendMessage, stopStream };
}
