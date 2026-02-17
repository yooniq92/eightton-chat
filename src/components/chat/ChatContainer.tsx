"use client";

import { useState, useEffect, useCallback } from "react";
import { useChat } from "@/hooks/useChat";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

const TAGLINES = [
  "A runaway 8-ton truck with a broken handle that codes like crazy unless you take control.",
  "Writes code first, reads docs never. True junior dev energy.",
  "console.log('here'), console.log('here2'), console.log('WHY') — that's my debugger.",
  "Deploys on Friday night. Sleeps like a baby — wakes up every 2 hours crying.",
  "'It works on my machine.' Ships it. Prays.",
];

export default function ChatContainer() {
  const { messages, isStreaming, sendMessage, stopStream } = useChat();
  const isEmpty = messages.length === 0;
  const [taglineIndex, setTaglineIndex] = useState(0);
  const [taglinePhase, setTaglinePhase] = useState<"enter" | "exit">("enter");
  const [inputVisible, setInputVisible] = useState(false);

  // Delayed entrance for input (matches entrance-4 timing: 1.4s delay)
  useEffect(() => {
    const t = setTimeout(() => setInputVisible(true), 1400);
    return () => clearTimeout(t);
  }, []);

  const cycleTagline = useCallback(() => {
    setTaglinePhase("exit");
    setTimeout(() => {
      setTaglineIndex((prev) => (prev + 1) % TAGLINES.length);
      setTaglinePhase("enter");
    }, 400);
  }, []);

  useEffect(() => {
    if (!isEmpty) return;
    const timer = setInterval(cycleTagline, 4000);
    return () => clearInterval(timer);
  }, [isEmpty, cycleTagline]);

  return (
    <div className="flex-1 flex flex-col h-full relative">
      {/* Empty state greeting - fades out */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none
                       transition-all duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${isEmpty ? "opacity-100" : "opacity-0 -translate-y-10"}`}
           style={{ top: "-2%" }}>
        <h1 className="text-3xl md:text-4xl font-bold text-[var(--text-primary)] mb-2 tracking-widest animate-entrance-1">
          HI, I&apos;m EIGHTTON
        </h1>
        <p className="text-lg text-[var(--text-secondary)] mb-1 animate-entrance-2">
          What shall we develop today?
        </p>
        <p className={`text-sm text-[var(--text-muted)] animate-entrance-3 h-6`}>
          <span className={taglinePhase === "enter" ? "tagline-enter" : "tagline-exit"}>
            {TAGLINES[taglineIndex]}
          </span>
        </p>
      </div>

      {/* Messages - appear when chat starts, bottom padding for absolute input */}
      {!isEmpty && (
        <div className="flex-1 min-h-0 pb-[120px] animate-fade-in">
          <MessageList messages={messages} isStreaming={isStreaming} />
        </div>
      )}

      {/* Input - always rendered, absolute position, smooth transition */}
      <div
        className={`absolute left-0 right-0 px-4 z-10
          transition-all duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)]
          ${isEmpty ? "bottom-[22vh]" : "bottom-3"}
          ${inputVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}
      >
        <div className={`mx-auto relative transition-all duration-[1000ms] ease-[cubic-bezier(0.16,1,0.3,1)]
          ${isEmpty ? "max-w-2xl" : "max-w-5xl"}`}>
          <ChatInput onSend={sendMessage} isStreaming={isStreaming} onStop={stopStream} centered={isEmpty} />
        </div>
      </div>

      {/* Copyright - fades in with input, fades out when chatting */}
      <p className={`absolute bottom-3 left-0 right-0 text-center text-[11px] text-[var(--text-faint)]
        transition-opacity duration-[1000ms] ease-[cubic-bezier(0.16,1,0.3,1)]
        ${isEmpty && inputVisible ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        &copy; 2026 EightTon. All rights reserved.
      </p>
    </div>
  );
}
