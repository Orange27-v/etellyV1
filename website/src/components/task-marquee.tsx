"use client";

import { Sparkles } from "lucide-react";

const FRONT_ITEMS = [
  "Stealth Windows HUD",
  "Speaker-Only Audio",
  "GPT-4o Vision",
  "Browser Web Remote",
  "Chrome Side Panel",
  "CV Context Memory",
  "Offline License Keys",
  "2-Min Auto-Stop",
  "Zero Screen Capture",
  "Auto-Answer"
];

const BACK_ITEMS = [
  "Zoom",
  "Google Meet",
  "Microsoft Teams",
  "HackerRank",
  "LeetCode",
  "CodeSignal",
  "Mercor",
  "Live Transcription",
  "GPT-4o mini",
  "Gemini 2.5 Flash"
];

export function TaskMarquee() {
  return (
    <div
      className="etelly-marquee-wrap relative w-full overflow-hidden py-12 sm:py-14 bg-surface select-none"
      aria-hidden="true"
    >
      {/* Back crossed Deep Plum ribbon with Lilac/White reverse-scrolling text */}
      <div
        className="absolute left-[-4%] w-[108%] top-1/2 bg-[#2A1650] py-3.5 shadow-md"
        style={{ transform: "translateY(-50%) rotate(2deg)" }}
      >
        <div className="etelly-marquee-track-reverse">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
              {BACK_ITEMS.map((label) => (
                <span
                  key={`b-${dup}-${label}`}
                  className="inline-flex items-center gap-2.5 whitespace-nowrap text-sm font-semibold tracking-tight text-white/95"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#C9B5FF] shrink-0" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Front crossed Lilac ribbon with Deep Plum scrolling text */}
      <div
        className="relative z-10 left-[-4%] w-[108%] border-y border-[#2A1650]/15 bg-[#C9B5FF] py-3.5 shadow-sm"
        style={{ transform: "rotate(-1.8deg)" }}
      >
        <div className="etelly-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
              {FRONT_ITEMS.map((label) => (
                <span
                  key={`f-${dup}-${label}`}
                  className="inline-flex items-center gap-2.5 whitespace-nowrap text-sm font-semibold tracking-tight text-[#2A1650]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#2A1650] shrink-0" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
