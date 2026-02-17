"use client";

import { useThreads } from "@/hooks/useThreads";
import { useChatStore } from "@/stores/chatStore";
import ThreadItem from "./ThreadItem";

export default function Sidebar() {
  const { threads, currentThreadId, selectThread, newThread, removeThread } = useThreads();
  const { sidebarOpen, toggleSidebar } = useChatStore();

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[var(--overlay)] z-20 md:hidden"
          onClick={toggleSidebar}
        />
      )}

      <aside
        className={`fixed md:relative z-30 h-full flex flex-col
                    bg-[var(--bg-sidebar)] backdrop-blur-xl
                    border-r border-[var(--border-color)] transition-all duration-200
                    ${sidebarOpen ? "w-64" : "w-0"} overflow-hidden`}
      >
        <div className="px-3 py-3 border-b border-[var(--border-color)]">
          <button
            onClick={newThread}
            className="w-full px-3 py-2.5 text-sm rounded-xl
                       bg-[var(--bg-surface)] border border-[var(--border-color)]
                       text-[var(--text-secondary)] hover:text-[var(--text-primary)]
                       hover:bg-[var(--bg-surface-hover)] transition-colors text-center"
          >
            + New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {threads.map((thread) => (
            <ThreadItem
              key={thread.id}
              thread={thread}
              isActive={thread.id === currentThreadId}
              onSelect={() => selectThread(thread.id)}
              onDelete={() => removeThread(thread.id)}
            />
          ))}
          {threads.length === 0 && (
            <p className="px-3 py-8 text-sm text-[var(--text-muted)] text-center">
              No conversations yet
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
