"use client";

import { useState } from "react";

// ── Dummy data ──
const DUMMY_CARDS = [
  {
    id: "1",
    icon: "📄",
    label: "config.py",
    type: "read" as const,
    content: `from pydantic_settings import BaseSettings\n\nclass Settings(BaseSettings):\n    db_host: str = "localhost"\n    db_port: int = 5432\n    debug: bool = False\n\n    class Config:\n        env_file = ".env"`,
  },
  {
    id: "2",
    icon: "✏️",
    label: "config.py",
    type: "diff" as const,
    oldLines: [
      '    db_host: str = "localhost"',
      "    db_port: int = 5432",
    ],
    newLines: [
      '    db_host: str = Field(default="localhost", env="DB_HOST")',
      '    db_port: int = Field(default=5432, env="DB_PORT")',
      '    db_name: str = Field(default="app", env="DB_NAME")',
    ],
  },
  {
    id: "3",
    icon: "✏️",
    label: "test_config.py",
    type: "diff" as const,
    oldLines: [],
    newLines: [
      "import pytest",
      "from config import Settings",
      "",
      '@pytest.mark.subtask("st-1")',
      "def test_default_settings():",
      "    s = Settings()",
      '    assert s.db_host == "localhost"',
      "    assert s.db_port == 5432",
    ],
  },
  {
    id: "4",
    icon: "💻",
    label: "pytest tests/",
    type: "bash" as const,
    command: "pytest tests/test_config.py -v",
    output: `tests/test_config.py::test_default_settings PASSED\ntests/test_config.py::test_env_override PASSED\n\n2 passed in 0.34s`,
  },
  {
    id: "5",
    icon: "💻",
    label: "git commit",
    type: "bash" as const,
    command: 'git commit -m "feat(#11): externalize config"',
    output: `[feature/issue-11-config 3a1f2c8] feat(#11): externalize config\n 2 files changed, 18 insertions(+), 3 deletions(-)`,
  },
];

type Card = (typeof DUMMY_CARDS)[number];

function CardContent({ card }: { card: Card }) {
  if (card.type === "read") {
    return (
      <pre className="text-[11px] leading-[1.6] font-mono text-[var(--text-secondary)] whitespace-pre-wrap p-4">
        {card.content}
      </pre>
    );
  }
  if (card.type === "diff") {
    return (
      <div className="p-4 text-[11px] font-mono leading-[1.6]">
        {(card.oldLines ?? []).map((line, i) => (
          <div key={`o${i}`} className="text-red-400/80 bg-red-400/[0.06] px-2 py-0.5 rounded-sm">
            <span className="text-red-400/40 mr-2 select-none">−</span>{line}
          </div>
        ))}
        {(card.oldLines ?? []).length > 0 && (card.newLines ?? []).length > 0 && <div className="h-1.5" />}
        {(card.newLines ?? []).map((line, i) => (
          <div key={`n${i}`} className="text-emerald-400/80 bg-emerald-400/[0.06] px-2 py-0.5 rounded-sm">
            <span className="text-emerald-400/40 mr-2 select-none">+</span>{line || " "}
          </div>
        ))}
      </div>
    );
  }
  if (card.type === "bash") {
    return (
      <div className="p-4 text-[11px] font-mono leading-[1.6]">
        <div className="text-[var(--accent)] mb-2">
          <span className="text-[var(--text-muted)] select-none">$ </span>{card.command}
        </div>
        <pre className="text-[var(--text-muted)] whitespace-pre-wrap">{card.output}</pre>
      </div>
    );
  }
  return null;
}

const CARD_W = 380;
const CARD_H = 420;
const TITLE_BAR_H = 32;
const PEEK = 44; // horizontal peek width for inactive cards

export default function CodePanel() {
  const [activeIndex, setActiveIndex] = useState(DUMMY_CARDS.length - 1);
  const numCards = DUMMY_CARDS.length;
  const totalW = CARD_W + (numCards - 1) * PEEK;

  return (
    <div className="fixed right-5 top-[50%] -translate-y-1/2 z-10 animate-codePanelIn">
      <div className="relative" style={{ width: totalW, height: CARD_H }}>
        {DUMMY_CARDS.map((card, i) => {
          const isActive = i === activeIndex;
          const distFromActive = i - activeIndex;

          // Horizontal positioning: cards before active peek on left, after on right
          let xOffset: number;
          if (isActive) {
            xOffset = activeIndex * PEEK;
          } else if (i < activeIndex) {
            xOffset = i * PEEK;
          } else {
            xOffset = activeIndex * PEEK + CARD_W + (i - activeIndex - 1) * PEEK;
          }

          return (
            <div
              key={card.id}
              className={`absolute top-0 transition-all duration-300 ease-out ${
                isActive ? "z-20" : "z-10 cursor-pointer"
              }`}
              style={{
                left: xOffset,
                zIndex: isActive ? 20 : 10 - Math.abs(distFromActive),
              }}
              onClick={() => !isActive && setActiveIndex(i)}
            >
              {isActive ? (
                /* Full card */
                <div
                  className="island-glass rounded-2xl overflow-hidden shadow-2xl"
                  style={{ width: CARD_W, height: CARD_H }}
                >
                  {/* Title bar */}
                  <div
                    className="px-3 flex items-center gap-2 border-b border-white/[0.06] flex-shrink-0"
                    style={{ height: TITLE_BAR_H }}
                  >
                    <span className="text-[11px]">{card.icon}</span>
                    <span className="text-[11px] font-mono text-[var(--text-primary)] font-medium truncate">
                      {card.label}
                    </span>
                    <span className="ml-auto text-[9px] text-[var(--text-muted)] uppercase tracking-wider">
                      {card.type}
                    </span>
                  </div>
                  {/* Content */}
                  <div className="overflow-auto" style={{ height: CARD_H - TITLE_BAR_H }}>
                    <CardContent card={card} />
                  </div>
                </div>
              ) : (
                /* Peek: vertical strip */
                <div
                  className={`island-glass overflow-hidden hover:brightness-125 transition-all ${
                    i < activeIndex ? "rounded-l-xl" : "rounded-r-xl"
                  }`}
                  style={{ width: PEEK, height: CARD_H }}
                >
                  <div className="flex flex-col items-center pt-3 gap-2 h-full">
                    <span className="text-[10px] opacity-70">{card.icon}</span>
                    <span
                      className="text-[9px] font-mono text-[var(--text-muted)] whitespace-nowrap"
                      style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
                    >
                      {card.label}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
