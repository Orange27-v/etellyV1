"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Chrome, EyeOff, Globe } from "lucide-react";
import {
  ChromeExtensionMockup,
  PhoneWebRemoteMockup,
  StealthHudMockup
} from "@/components/etelly-ui-mockups";

interface Slide {
  id: string;
  step: string;
  label: string;
  eyebrow: string;
  caption: string;
  icon: typeof EyeOff;
}

const SLIDES: Slide[] = [
  {
    id: "hud",
    step: "01",
    label: "Stealth Windows HUD",
    eyebrow: "WDA_EXCLUDEFROMCAPTURE • Deepgram Nova-3",
    caption: "Exact 3-tier Windows HUD with CV bar, Speaker-Only live transcript, clean answers without sub-headings, and rounded Power button.",
    icon: EyeOff
  },
  {
    id: "remote",
    step: "02",
    label: "Browser Web Remote",
    eyebrow: "Runs in Any Phone Browser • Local Wi-Fi QR",
    caption: "No app install needed — scan the QR code to open the full-width Web Remote directly in Safari or Chrome on your phone.",
    icon: Globe
  },
  {
    id: "chrome",
    step: "03",
    label: "Chrome Side Panel",
    eyebrow: "100% Independent MV3 • Tab Audio + Code Reader",
    caption: "Standalone Chrome Side Panel with Deepgram Nova-3 tab audio, Monaco/CodeMirror extraction, and streaming answers.",
    icon: Chrome
  }
];

export function HeroShowcaseSlider() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length);
    }, 6000);
    return () => clearInterval(id);
  }, [paused]);

  const current = SLIDES[active];

  const goPrev = () => setActive((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  const goNext = () => setActive((prev) => (prev + 1) % SLIDES.length);

  return (
    <div
      className="mt-8 animate-hero-up-delay-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Interactive Slide Switcher Bar */}
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        {SLIDES.map((s, idx) => {
          const Icon = s.icon;
          const isActive = idx === active;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(idx)}
              className={`relative overflow-hidden rounded-[8px] border px-4 py-3 text-left transition-all duration-200 cursor-pointer ${
                isActive
                  ? "border-ink bg-ink text-white shadow-1"
                  : "border-line bg-surface-2 text-ink-2 hover:border-ink/30 hover:text-ink"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{s.label}</span>
                </span>
                <span className={`font-mono text-[11px] ${isActive ? "text-zinc-400" : "text-ink-3"}`}>
                  {s.step}
                </span>
              </div>
              {isActive && !paused && (
                <span
                  key={`prog-${active}`}
                  className="animate-slide-progress absolute inset-x-0 bottom-0 h-[2px] bg-white/80"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Sliding Viewport */}
      <div className="relative overflow-hidden rounded-[8px] border border-line bg-surface-3 shadow-2">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          <div className="w-full shrink-0 min-h-[430px] sm:min-h-[470px]">
            <StealthHudMockup />
          </div>
          <div className="w-full shrink-0 min-h-[430px] sm:min-h-[470px]">
            <PhoneWebRemoteMockup />
          </div>
          <div className="w-full shrink-0 min-h-[430px] sm:min-h-[470px]">
            <ChromeExtensionMockup />
          </div>
        </div>

        {/* Left / Right Controls */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous slide"
          className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/20 bg-ink/80 text-white backdrop-blur-md transition-colors hover:bg-ink cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next slide"
          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/20 bg-ink/80 text-white backdrop-blur-md transition-colors hover:bg-ink cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Bottom Caption Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/10 bg-surface-3 px-5 py-3.5 text-white">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {current.eyebrow}
            </div>
            <p className="text-xs sm:text-caption text-zinc-200">{current.caption}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Go to ${s.label}`}
                className={`h-1.5 rounded-[8px] transition-all duration-300 cursor-pointer ${
                  idx === active ? "w-7 bg-white" : "w-2 bg-white/30 hover:bg-white/55"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
