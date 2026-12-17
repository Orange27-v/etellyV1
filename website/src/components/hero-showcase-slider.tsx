"use client";

import { EyeOff } from "lucide-react";
import { StealthHudMockup } from "@/components/etelly-ui-mockups";

export function HeroShowcaseSlider() {
  return (
    <div className="mt-8 animate-hero-up-delay-3">
      {/* Standalone Stealth Windows HUD Full-Bleed Showcase */}
      <div className="relative overflow-hidden rounded-[8px] border border-line bg-surface-3 shadow-2">
        <div className="w-full min-h-[540px] sm:min-h-[600px]">
          <StealthHudMockup />
        </div>

        {/* Frosted Bottom Caption Overlay */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/15 bg-[#141024]/84 px-5 py-3.5 text-white backdrop-blur-xl">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C9B5FF]">
              <EyeOff className="h-3.5 w-3.5" />
              <span>Stealth Windows HUD • WDA_EXCLUDEFROMCAPTURE • Speaker-Only Audio</span>
            </div>
            <p className="text-xs sm:text-caption text-zinc-200">
              Stays invisible during screen sharing while capturing speaker audio and streaming clean, direct answers in real time.
            </p>
          </div>
          <span className="shrink-0 rounded-[4px] border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white">
            Live Interactive Preview
          </span>
        </div>
      </div>
    </div>
  );
}
