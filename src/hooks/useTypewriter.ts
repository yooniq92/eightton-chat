"use client";

import { useState, useEffect, useRef } from "react";

export function useTypewriter(content: string, isActive: boolean, speed = 15) {
  const [displayed, setDisplayed] = useState("");
  const indexRef = useRef(0);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    if (!isActive) {
      setDisplayed(content);
      indexRef.current = content.length;
      return;
    }

    const animate = (time: number) => {
      if (time - lastTimeRef.current >= speed) {
        lastTimeRef.current = time;
        if (indexRef.current < content.length) {
          // Reveal multiple chars per frame for faster chunks
          const charsToAdd = Math.min(3, content.length - indexRef.current);
          indexRef.current += charsToAdd;
          setDisplayed(content.slice(0, indexRef.current));
        }
      }
      if (indexRef.current < content.length) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [content, isActive, speed]);

  return displayed;
}
