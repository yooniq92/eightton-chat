import { create } from "zustand";
import { Message, Thread, ToolBlock, LLMModel } from "@/lib/types";
import { getThreads, getThread, createThread, deleteThread, getModels } from "@/lib/api";

interface ChatState {
  threads: Thread[];
  currentThreadId: string | null;
  messages: Message[];
  isStreaming: boolean;
  streamingThreadId: string | null;
  sidebarOpen: boolean;
  models: LLMModel[];
  selectedModel: string | null;
  subagentBuffer: string;

  setThreads: (threads: Thread[]) => void;
  setCurrentThreadId: (id: string | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateLastAssistantContent: (content: string) => void;
  addToolBlock: (toolBlock: ToolBlock) => void;
  updateToolBlock: (toolBlockId: string, update: Partial<ToolBlock>) => void;
  setIsStreaming: (streaming: boolean) => void;
  setStreamingThreadId: (threadId: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSelectedModel: (modelId: string) => void;
  appendSubagentToken: (token: string) => void;
  clearSubagentBuffer: () => void;
  fetchModels: () => Promise<void>;

  fetchThreads: () => Promise<void>;
  loadThread: (threadId: string) => Promise<void>;
  startNewThread: () => Promise<string>;
  removeThread: (threadId: string) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  threads: [],
  currentThreadId: null,
  messages: [],
  isStreaming: false,
  streamingThreadId: null,
  sidebarOpen: true,
  models: [],
  selectedModel: null,
  subagentBuffer: "",

  setThreads: (threads) => set({ threads }),
  setCurrentThreadId: (id) => set({ currentThreadId: id }),
  setMessages: (messages) => set({ messages }),
  setStreamingThreadId: (threadId) => set({ streamingThreadId: threadId }),

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),

  updateLastAssistantContent: (content) =>
    set((state) => {
      const messages = [...state.messages];
      const lastIdx = messages.length - 1;
      if (lastIdx >= 0 && messages[lastIdx].role === "assistant") {
        messages[lastIdx] = {
          ...messages[lastIdx],
          content: messages[lastIdx].content + content,
        };
      }
      return { messages };
    }),

  addToolBlock: (toolBlock) =>
    set((state) => {
      const messages = [...state.messages];
      const lastIdx = messages.length - 1;
      if (lastIdx >= 0 && messages[lastIdx].role === "assistant") {
        const existing = messages[lastIdx].toolBlocks || [];
        messages[lastIdx] = {
          ...messages[lastIdx],
          toolBlocks: [...existing, toolBlock],
        };
      }
      return { messages };
    }),

  updateToolBlock: (toolBlockId, update) =>
    set((state) => {
      const messages = [...state.messages];
      const lastIdx = messages.length - 1;
      if (lastIdx >= 0 && messages[lastIdx].role === "assistant") {
        const toolBlocks = (messages[lastIdx].toolBlocks || []).map((tb) =>
          tb.id === toolBlockId ? { ...tb, ...update } : tb
        );
        messages[lastIdx] = { ...messages[lastIdx], toolBlocks };
      }
      return { messages };
    }),

  setIsStreaming: (streaming) => set({ isStreaming: streaming }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSelectedModel: (modelId) => set({ selectedModel: modelId }),

  appendSubagentToken: (token) =>
    set((state) => ({ subagentBuffer: state.subagentBuffer + token })),

  clearSubagentBuffer: () => set({ subagentBuffer: "" }),

  fetchModels: async () => {
    try {
      const models = await getModels();
      set((state) => ({
        models,
        selectedModel: state.selectedModel || (models.length > 0 ? models[0].id : null),
      }));
    } catch (error) {
      console.error("Failed to fetch models:", error);
    }
  },

  fetchThreads: async () => {
    try {
      const threads = await getThreads();
      set({ threads });
    } catch (error) {
      console.error("Failed to fetch threads:", error);
    }
  },

  loadThread: async (threadId) => {
    try {
      const { messages } = await getThread(threadId);
      set({ currentThreadId: threadId, messages });
    } catch (error) {
      console.error("Failed to load thread:", error);
    }
  },

  startNewThread: async () => {
    try {
      const thread = await createThread();
      set((state) => ({
        threads: [thread, ...state.threads],
        currentThreadId: thread.id,
        messages: [],
      }));
      return thread.id;
    } catch (error) {
      console.error("Failed to create thread:", error);
      throw error;
    }
  },

  removeThread: async (threadId) => {
    try {
      await deleteThread(threadId);
      set((state) => {
        const threads = state.threads.filter((t) => t.id !== threadId);
        const currentThreadId =
          state.currentThreadId === threadId ? null : state.currentThreadId;
        return {
          threads,
          currentThreadId,
          messages: currentThreadId === null ? [] : state.messages,
        };
      });
    } catch (error) {
      console.error("Failed to delete thread:", error);
    }
  },
}));
