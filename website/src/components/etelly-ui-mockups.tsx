"use client";

import { Camera, Chrome, MessageSquare, MicOff, Monitor, Move, Power, RefreshCw, Settings, Volume2 } from "lucide-react";

/**
 * Pixel-accurate UI drawing of the real EtellyAI Windows 3-Tier Stealth HUD
 * (8px outer cards, 2px inner buttons/controls, fully-rounded red Power button, no bullet sub-headings).
 */
export function StealthHudMockup() {
  return (
    <div className="relative w-full h-full bg-[#09090b] p-4 sm:p-6 flex items-center justify-center overflow-hidden">
      <img
        src="/images/desktop-clean.png"
        alt="Windows 11 desktop with EtellyAI Stealth HUD floating above"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="pointer-events-none absolute inset-0 bg-black/25" />
      <div className="relative z-10 w-full max-w-[680px] space-y-2 text-[#f4f4f5] font-sans select-none">
        {/* TOP CV BAR */}
        <div className="rounded-[8px] border border-white/12 bg-[#18181b]/95 px-3 py-2 flex items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[#252526] border border-white/80">
              <span className="block w-2.5 space-y-[2px]">
                <span className="block h-[1.5px] bg-white rounded-full" />
                <span className="block h-[1.5px] w-2 bg-white rounded-full" />
                <span className="block h-[1.5px] bg-white rounded-full" />
              </span>
            </span>
            <span className="text-xs font-semibold text-white">Etelly</span>
            <span className="hidden sm:inline text-[11px] text-zinc-400 truncate">
              CV / Notes: <span className="text-zinc-200">Senior_SWE_Resume.pdf</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[10.5px]">
            <span className="rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-200">
              Upload CV / Notes
            </span>
            <span className="hidden sm:inline rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-200">
              Shortcuts
            </span>
            <span className="rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-200">
              Phone
            </span>
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full border border-red-500/45 bg-red-500/15 text-red-400"
              title="Quit EtellyAI"
            >
              <Power className="h-3 w-3" />
            </span>
          </div>
        </div>

        {/* TIER 1: ACTION TOOLBAR */}
        <div className="rounded-[8px] border border-white/12 bg-[#18181b]/95 px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-zinc-300">
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] bg-white/[0.05]">
              <Monitor className="h-3.5 w-3.5" />
            </span>
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] text-zinc-500">
              <MicOff className="h-3.5 w-3.5" />
            </span>
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] bg-white/[0.08] text-white">
              <Volume2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-200">
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1">
              <Camera className="h-3 w-3" /> Screenshot
            </span>
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1">
              <MessageSquare className="h-3 w-3" /> Chat
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] border border-white/10 text-zinc-300">
              <Move className="h-3 w-3" />
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] border border-white/10 text-zinc-300">
              <Settings className="h-3 w-3" />
            </span>
            <span className="rounded-[2px] bg-white/15 px-2.5 py-1 font-semibold text-white">
              End
            </span>
          </div>
        </div>

        {/* TIER 2: LIVE TRANSCRIPT STRIP */}
        <div className="rounded-[8px] border border-white/12 bg-[#18181b]/95 px-3 py-2 flex items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-white/25 bg-white/10">
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          </span>
          <div className="flex-1 min-w-0 rounded-[2px] border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[11.5px] text-zinc-100 truncate">
            How do you design an idempotent payment API that handles retries safely?
          </div>
          <span className="hidden sm:inline shrink-0 rounded-[2px] border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white">
            Speaker Live
          </span>
        </div>

        {/* TIER 3: ANSWER CARD (SCROLLABLE REEL + FOOTER) */}
        <div className="rounded-[8px] border border-white/12 bg-[#18181b]/95 p-3 space-y-2.5">
          <div className="rounded-[2px] border border-white/[0.08] bg-[#121215] p-3 space-y-2">
            <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
              <span className="truncate">How do you design an idempotent payment API?</span>
              <span className="font-mono shrink-0">12:44</span>
            </div>
            <p className="text-[12.5px] font-medium text-white leading-snug">
              I require a client-generated Idempotency-Key header on every write and persist it atomically in the same database transaction as the ledger entry.
            </p>
            <ul className="space-y-1 text-[11.5px] text-zinc-300 leading-snug">
              <li>– Store the request hash and cached response body keyed by the idempotency token.</li>
              <li>– Return the original result on retries instead of executing a second charge.</li>
              <li>– Pair unique DB constraints with short-lived distributed locks to prevent race conditions.</li>
            </ul>
          </div>

          {/* Card Footer */}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px]">
            <div className="flex items-center gap-2 text-zinc-400">
              <span>Answer 1/1</span>
              <span className="inline-flex items-center gap-1 text-zinc-300">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                Success
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-[2px] border border-white/25 bg-white/10 px-2 py-1 font-medium text-white">
                Auto: ON
              </span>
              <span className="rounded-[2px] border border-white/12 px-2 py-1 text-zinc-300">
                Pause
              </span>
              <span className="hidden sm:inline rounded-[2px] border border-white/12 px-2 py-1 text-zinc-300">
                More Detail
              </span>
              <span className="rounded-[2px] bg-white px-2.5 py-1 font-semibold text-ink">
                Answer ↵
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-accurate UI drawing of the EtellyAI Web Remote running inside a mobile web browser
 * (exact RemoteControlServer.cs layout: URL bar, Connected pill, Answer/Transcript view, full-width stacked buttons).
 */
export function PhoneWebRemoteMockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`w-full h-full bg-[#0A0A0C] flex items-center justify-center ${compact ? "p-3" : "p-6"}`}>
      <div
        className={`w-full ${
          compact ? "max-w-[360px]" : "max-w-[420px]"
        } rounded-[8px] border border-white/15 bg-[#121215] overflow-hidden shadow-2 text-white select-none`}
      >
        {/* Mobile Web Browser Chrome (URL Bar) */}
        <div className="border-b border-white/10 bg-[#1a1a1f] px-3 py-2 flex items-center gap-2 text-[11px] text-zinc-400">
          <div className="flex-1 rounded-[4px] bg-[#0e0e11] border border-white/10 px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 truncate">
            http://192.168.1.42:5077/?token=etelly
          </div>
          <RefreshCw className="h-3 w-3 shrink-0 text-zinc-400" />
        </div>

        {/* Web Remote App Body */}
        <div className={`${compact ? "p-3 space-y-2" : "p-4 space-y-3"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Etelly Web Remote</span>
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              Connected
            </span>
          </div>

          {/* Live Answer / Input Preview Box */}
          <div className="rounded-[6px] border border-white/10 bg-[#19191e] p-2.5 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Live Answer</div>
            <p className="text-[11px] text-zinc-200 leading-snug line-clamp-2">
              I enforce idempotency keys at the API edge with atomic upserts so retries stay safe.
            </p>
          </div>

          {/* Full-Width Stacked Browser Buttons (matching RemoteControlServer.cs) */}
          <div className="space-y-1.5">
            <div className="w-full rounded-[6px] bg-white py-2 text-center text-xs font-semibold text-ink">
              Answer Now
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium">
              <div className="rounded-[6px] border border-white/25 bg-white/12 py-1.5 text-center text-white">
                Auto: ON
              </div>
              <div className="rounded-[6px] border border-white/12 bg-white/[0.04] py-1.5 text-center text-zinc-200">
                Pause Auto
              </div>
              <div className="rounded-[6px] border border-white/12 bg-white/[0.04] py-1.5 text-center text-zinc-200">
                More Detail
              </div>
              <div className="rounded-[6px] border border-white/12 bg-white/[0.04] py-1.5 text-center text-zinc-200">
                Screenshot
              </div>
            </div>
            {!compact && (
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium">
                <div className="rounded-[6px] border border-white/10 py-1.5 text-center text-zinc-400">
                  Clear
                </div>
                <div className="rounded-[6px] border border-white/15 py-1.5 text-center text-zinc-200">
                  End Session
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-accurate UI drawing of the Standalone EtellyAI Chrome Extension Side Panel
 * (exact sidepanel.html layout: Etelly mark, 4o-mini/4o/Gemini pills, Live tab STT button, reel, Ask input, Answer/Auto/Detail/Copy).
 */
export function ChromeExtensionMockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`w-full h-full bg-[#0A0A0C] flex items-center justify-center ${compact ? "p-3" : "p-6 sm:p-8"}`}>
      <div className="w-full max-w-[780px] h-full rounded-[8px] border border-white/15 bg-[#121215] overflow-hidden flex flex-col text-white select-none shadow-2">
        {/* Chrome Browser Top Tab Strip */}
        <div className="border-b border-white/10 bg-[#1a1a1f] px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px] text-zinc-400">
          <div className="flex items-center gap-2 min-w-0">
            <Chrome className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
            <span className="rounded-[4px] bg-[#121215] px-2.5 py-0.5 text-zinc-200 truncate">
              Merge Intervals — Coding Assessment
            </span>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-zinc-400">Side Panel</span>
        </div>

        {/* Split Browser Viewport: Coding Page (Left) + Exact EtellyAI Side Panel (Right) */}
        <div className="flex-1 grid grid-cols-12 min-h-0">
          {/* Webpage / Code Editor */}
          <div className="col-span-7 border-r border-white/10 bg-[#151519] p-3.5 font-mono text-[11px] text-zinc-300 flex flex-col justify-between overflow-hidden">
            <div className="space-y-1.5">
              <div className="text-[10px] text-zinc-500 pb-1 border-b border-white/[0.06]">
                solution.ts — Monaco Editor
              </div>
              <p><span className="text-white font-semibold">function</span> merge(intervals: number[][]) {"{"}</p>
              <p className="pl-3 text-zinc-400">intervals.sort((a, b) =&gt; a[0] - b[0]);</p>
              <p className="pl-3 text-zinc-400">const out = [intervals[0]];</p>
              <p className="pl-3 text-zinc-400">for (const [s, e] of intervals.slice(1)) {"{"}</p>
              <p className="pl-5 text-zinc-200">const last = out[out.length - 1];</p>
              <p className="pl-5 text-zinc-200">if (s &lt;= last[1]) last[1] = Math.max(last[1], e);</p>
              <p className="pl-5 text-zinc-200">else out.push([s, e]);</p>
              <p className="pl-3 text-zinc-400">{"}"}</p>
              <p>{"}"}</p>
            </div>
            {!compact && (
              <div className="text-[10px] text-zinc-500">Tab Audio + Code Context Captured</div>
            )}
          </div>

          {/* Exact EtellyAI Standalone Chrome Side Panel */}
          <div className="col-span-5 bg-[#141416] p-2.5 flex flex-col justify-between gap-2 overflow-hidden">
            {/* Side Panel Top Bar */}
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-semibold text-white">Etelly</span>
              <div className="flex items-center gap-0.5 rounded-[4px] bg-[#1c1c1f] p-0.5 border border-white/10">
                <span className="rounded-[3px] bg-white px-1.5 py-0.5 font-semibold text-ink">4o-mini</span>
                <span className="px-1 text-zinc-400">4o</span>
                <span className="hidden sm:inline px-1 text-zinc-400">Gemini</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-white/25 bg-white/10 px-1.5 py-0.5 text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                Live
              </span>
            </div>

            {/* Direct Answer Reel */}
            <div className="flex-1 space-y-1.5 overflow-hidden">
              <p className="text-[11px] font-medium text-white leading-snug">
                Sort intervals by start time in O(n log n), then sweep once to merge overlapping ranges.
              </p>
              <ul className="space-y-1 text-[10px] text-zinc-300 leading-snug">
                <li>– Compare current start against the last merged end.</li>
                <li>– Extend end with Math.max when intervals overlap.</li>
              </ul>
            </div>

            {/* Bottom Input + 4 Exact Buttons */}
            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="rounded-[4px] border border-white/12 bg-[#1c1c1f] px-2 py-1 text-[10px] text-zinc-500">
                Ask…
              </div>
              <div className="grid grid-cols-4 gap-1 text-[9.5px] font-medium">
                <span className="rounded-[4px] bg-white py-1 text-center font-semibold text-ink">Answer</span>
                <span className="rounded-[4px] border border-white/25 bg-white/10 py-1 text-center text-white">Auto</span>
                <span className="rounded-[4px] border border-white/10 py-1 text-center text-zinc-300">Detail</span>
                <span className="rounded-[4px] border border-white/10 py-1 text-center text-zinc-300">Copy</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
