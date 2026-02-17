"use client";

import { useState, useRef, useCallback, useEffect, KeyboardEvent } from "react";
import { useChatStore } from "@/stores/chatStore";
import McpToolsPopup from "./McpToolsPopup";

interface ChatInputProps {
  onSend: (content: string) => void;
  isStreaming: boolean;
  onStop: () => void;
  centered?: boolean;
}

export default function ChatInput({ onSend, isStreaming, onStop, centered }: ChatInputProps) {
  const [value, setValue] = useState("");
  const [showMcp, setShowMcp] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelPickerRef = useRef<HTMLDivElement>(null);
  const { models, selectedModel, setSelectedModel, fetchModels } = useChatStore();

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  useEffect(() => {
    if (!showModelPicker) return;
    const handleClick = (e: MouseEvent) => {
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target as Node)) {
        setShowModelPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showModelPicker]);

  const currentModel = models.find((m) => m.id === selectedModel);

  // Provider brand color glow on model switch
  const PROVIDER_COLORS: Record<string, string> = {
    openai: "0, 170, 110",     // green
    anthropic: "204, 120, 50",  // orange
  };
  const [glowColor, setGlowColor] = useState<string | null>(null);
  const prevModelRef = useRef<string | null>(null);
  const glowTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    // Skip initial load
    if (prevModelRef.current === null) {
      prevModelRef.current = selectedModel;
      return;
    }
    if (prevModelRef.current !== selectedModel && selectedModel) {
      const provider = currentModel?.provider || "";
      const rgb = PROVIDER_COLORS[provider];
      if (rgb) {
        clearTimeout(glowTimerRef.current);
        setGlowColor(rgb);
        glowTimerRef.current = setTimeout(() => setGlowColor(null), 800);
      }
    }
    prevModelRef.current = selectedModel;
  }, [selectedModel, currentModel]);

  const adjustHeight = useCallback(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
    }
  }, []);

  const handleSend = useCallback(() => {
    const text = textareaRef.current?.value || "";
    if (!text.trim() || isStreaming) return;
    onSend(text);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.value = "";
      textareaRef.current.style.height = "auto";
    }
  }, [isStreaming, onSend]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div>
      <div className="relative">
        {showMcp && (
          <McpToolsPopup onClose={() => setShowMcp(false)} />
        )}

        <div
          className="glass-input rounded-2xl transition-all"
          style={glowColor ? {
            boxShadow: `0 0 20px rgba(${glowColor}, 0.4), 0 0 40px rgba(${glowColor}, 0.15)`,
            borderColor: `rgba(${glowColor}, 0.5)`,
            transition: "box-shadow 0.3s ease-in, border-color 0.3s ease-in",
          } : {
            boxShadow: "none",
            transition: "box-shadow 0.8s ease-out, border-color 0.8s ease-out",
          }}
        >
          {/* Top: textarea */}
          <div className="px-5 pt-4 pb-1">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                adjustHeight();
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything..."
              rows={1}
              className="w-full resize-none bg-transparent text-[var(--text-primary)]
                         placeholder-[var(--text-muted)] focus:outline-none
                         text-[14px] leading-6 max-h-[200px]"
            />
          </div>

          {/* Bottom: toolbar */}
          <div className="flex items-center justify-between px-4 pb-3.5 pt-0">
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => setShowMcp(!showMcp)}
                className="w-7 h-7 flex items-center justify-center rounded-full
                           text-[var(--text-muted)] hover:text-[var(--text-secondary)]
                           hover:bg-[var(--bg-surface)] transition-colors"
                aria-label="Tools"
              >
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <circle cx="9" cy="9" r="7" />
                  <path d="M9 6v6M6 9h6" />
                </svg>
              </button>

              {/* Model selector */}
              <div className="relative" ref={modelPickerRef}>
                <button
                  onClick={() => setShowModelPicker(!showModelPicker)}
                  className="h-7 px-2.5 flex items-center gap-1.5 rounded-full
                             text-[11px] font-medium
                             text-[var(--text-muted)] hover:text-[var(--text-secondary)]
                             hover:bg-[var(--bg-surface)] transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M2 4h12M4 8h8M6 12h4" />
                  </svg>
                  {currentModel?.name || "Model"}
                </button>
                {showModelPicker && (
                  <div className="absolute bottom-full left-0 mb-2 py-1 min-w-[180px]
                                  rounded-xl border border-[var(--glass-glow-border)]
                                  bg-[var(--bg-secondary)]/95 backdrop-blur-xl shadow-xl z-50">
                    {models.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSelectedModel(m.id);
                          setShowModelPicker(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between
                                    hover:bg-[var(--bg-surface-active)] transition-colors
                                    ${m.id === selectedModel
                                      ? "text-[var(--text-primary)] font-medium"
                                      : "text-[var(--text-secondary)]"
                                    }`}
                      >
                        <span>{m.name}</span>
                        <span className="text-[10px] text-[var(--text-muted)] uppercase">{m.provider}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {isStreaming ? (
                <button
                  onClick={onStop}
                  className="w-7 h-7 flex items-center justify-center rounded-lg
                             bg-black/80 text-white hover:bg-black transition-colors"
                  aria-label="Stop"
                >
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
                    <rect x="2" y="2" width="8" height="8" rx="1.5" />
                  </svg>
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!value.trim()}
                  className="w-7 h-7 flex items-center justify-center rounded-lg
                             bg-[var(--bg-surface-active)] text-[var(--text-secondary)]
                             hover:bg-[var(--bg-surface-strong)] hover:text-[var(--text-primary)]
                             disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                  aria-label="Send"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 12V4M8 4L4 8M8 4L12 8" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
