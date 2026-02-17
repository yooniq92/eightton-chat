"use client";

import { useEffect } from "react";
import { useChatStore } from "@/stores/chatStore";

export function useThreads() {
  const {
    threads,
    currentThreadId,
    fetchThreads,
    loadThread,
    startNewThread,
    removeThread,
    setCurrentThreadId,
    setMessages,
  } = useChatStore();

  useEffect(() => {
    fetchThreads();
  }, [fetchThreads]);

  const selectThread = (threadId: string) => {
    if (threadId === currentThreadId) return;

    // Abort any active stream before switching threads
    const store = useChatStore.getState();
    if (store.isStreaming) {
      store.setIsStreaming(false);
    }

    loadThread(threadId);
  };

  const newThread = () => {
    setCurrentThreadId(null);
    setMessages([]);
  };

  return {
    threads,
    currentThreadId,
    selectThread,
    newThread,
    removeThread,
  };
}
