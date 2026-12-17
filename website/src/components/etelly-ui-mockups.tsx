"use client";

import { useEffect, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Chrome,
  Copy,
  FileText,
  Maximize2,
  MessageSquare,
  MicOff,
  Monitor,
  Move,
  Power,
  RefreshCw,
  Settings,
  ThumbsDown,
  ThumbsUp,
  Volume2
} from "lucide-react";

const HUD_BACKGROUNDS = [
  { id: "bg-1", label: "Workspace", src: "/images/bg-app-1.jpg" },
  { id: "bg-2", label: "Analytics", src: "/images/bg-app-2.jpg" },
  { id: "bg-3", label: "Dashboard", src: "/images/bg-app-3.jpg" }
];

interface HudScenario {
  mode: string;
  time: string;
  question: string;
  summary: string;
  bullets: string[];
}

const HUD_SCENARIOS: HudScenario[] = [
  {
    mode: "Mercor Resume Deep-Dive",
    time: "12:44",
    question: "How do you design an idempotent payment API that handles retries safely?",
    summary:
      "I require a client-generated Idempotency-Key header on every write and persist it atomically in the same database transaction as the ledger entry.",
    bullets: [
      "Store the request hash and cached response body keyed by the idempotency token.",
      "Return the original result on retries instead of executing a second charge.",
      "Pair unique DB constraints with short-lived locks to prevent concurrent race conditions."
    ]
  },
  {
    mode: "System Design & Architecture",
    time: "12:46",
    question: "How would you keep WebSocket latency under 200ms across unstable networks?",
    summary:
      "I keep a warm multiplexed WebSocket pool with binary framing, regional edge routing, and automatic exponential backoff with jitter on drops.",
    bullets: [
      "Pre-resolve DNS with fallback resolvers so reconnects never stall on local ISP timeouts.",
      "Buffer 20ms audio frames in memory and flush immediately once the socket re-opens.",
      "Pause idle streams automatically after silence to protect bandwidth and session credits."
    ]
  },
  {
    mode: "Behavioral & Leadership",
    time: "12:49",
    question: "Tell me about a time you resolved a high-severity production incident under pressure.",
    summary:
      "When our checkout queue backed up during a peak launch, I isolated a lock contention hot spot within twelve minutes and rolled out a safe mitigation.",
    bullets: [
      "Shifted non-critical webhook writes to an async worker to restore p99 latency under 180ms.",
      "Communicated clear 10-minute status updates to support and leadership until full recovery.",
      "Added automated load-test gates and connection pool alerts so the bottleneck never recurred."
    ]
  }
];

/**
 * Pixel-accurate, live-animated UI build of the real EtellyAI Windows 3-Tier Stealth HUD
 * floating over the 3 rotating user-supplied app backgrounds.
 * Simulates real Deepgram live transcription + OpenRouter word-by-word streaming.
 */
export function StealthHudMockup() {
  const [bgIdx, setBgIdx] = useState(0);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [qChars, setQChars] = useState(0);
  const [ansWords, setAnsWords] = useState(0);
  const [phase, setPhase] = useState<"listening" | "streaming" | "done">("listening");
  const [credits, setCredits] = useState(24850);

  const scenario = HUD_SCENARIOS[scenarioIdx];
  const fullAnswerText = [scenario.summary, ...scenario.bullets].join(" || ");
  const allWords = fullAnswerText.split(" ");

  // Auto-cycle backgrounds gently
  useEffect(() => {
    const id = setInterval(() => setBgIdx((i) => (i + 1) % HUD_BACKGROUNDS.length), 5200);
    return () => clearInterval(id);
  }, []);

  // Live simulation state machine: listening -> streaming -> done -> next scenario
  useEffect(() => {
    setQChars(0);
    setAnsWords(0);
    setPhase("listening");

    let cancelled = false;
    let qTimer: ReturnType<typeof setInterval> | undefined;
    let sTimer: ReturnType<typeof setInterval> | undefined;
    let nextTimer: ReturnType<typeof setTimeout> | undefined;
    let startStreamTimer: ReturnType<typeof setTimeout> | undefined;

    let currentQ = 0;
    qTimer = setInterval(() => {
      if (cancelled) return;
      currentQ += 3;
      if (currentQ >= scenario.question.length) {
        setQChars(scenario.question.length);
        clearInterval(qTimer);
        startStreamTimer = setTimeout(() => {
          if (cancelled) return;
          setPhase("streaming");
          let w = 0;
          sTimer = setInterval(() => {
            if (cancelled) return;
            w += 2;
            if (w >= allWords.length) {
              setAnsWords(allWords.length);
              setPhase("done");
              setCredits((c) => (c > 24800 ? c - 1 : 24850));
              clearInterval(sTimer);
              nextTimer = setTimeout(() => {
                if (!cancelled) {
                  setScenarioIdx((idx) => (idx + 1) % HUD_SCENARIOS.length);
                }
              }, 3400);
            } else {
              setAnsWords(w);
            }
          }, 55);
        }, 380);
      } else {
        setQChars(currentQ);
      }
    }, 32);

    return () => {
      cancelled = true;
      if (qTimer) clearInterval(qTimer);
      if (sTimer) clearInterval(sTimer);
      if (startStreamTimer) clearTimeout(startStreamTimer);
      if (nextTimer) clearTimeout(nextTimer);
    };
  }, [scenarioIdx, scenario.question.length, allWords.length]);

  const visibleTranscript = scenario.question.slice(0, qChars);
  const streamedJoined = allWords.slice(0, ansWords).join(" ");
  const streamedParts = streamedJoined ? streamedJoined.split(" || ") : [];
  const visibleSummary = streamedParts[0] || "";
  const visibleBullets = streamedParts.slice(1).filter(Boolean);

  const prevScenario = () =>
    setScenarioIdx((i) => (i - 1 + HUD_SCENARIOS.length) % HUD_SCENARIOS.length);
  const nextScenario = () =>
    setScenarioIdx((i) => (i + 1) % HUD_SCENARIOS.length);

  return (
    <div className="relative w-full h-full min-h-[520px] sm:min-h-[580px] bg-[#F4F2FA] px-4 pt-12 pb-24 sm:px-8 sm:pt-14 sm:pb-24 flex items-center justify-center overflow-hidden select-none">
      {/* Rotating 3 uploaded app backgrounds — full uncropped contain */}
      {HUD_BACKGROUNDS.map((bg, idx) => (
        <img
          key={bg.id}
          src={bg.src}
          alt={bg.label}
          draggable={false}
          className={`pointer-events-none absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-700 ${
            idx === bgIdx ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      <div className="pointer-events-none absolute inset-0 bg-[#141024]/18" />

      {/* Background switcher pills (top-right) */}
      <div className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-[8px] border border-white/20 bg-[#141418]/80 p-1 backdrop-blur-md">
        {HUD_BACKGROUNDS.map((bg, idx) => (
          <button
            key={bg.id}
            type="button"
            onClick={() => setBgIdx(idx)}
            className={`rounded-[4px] px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
              idx === bgIdx ? "bg-white text-[#141418]" : "text-zinc-300 hover:text-white"
            }`}
          >
            {bg.label}
          </button>
        ))}
      </div>

      {/* REAL ETELLYAI 3-TIER STEALTH HUD */}
      <div className="relative z-10 w-full max-w-[660px] space-y-[7px] text-[#f4f4f5] font-sans select-none">
        {/* TOP CV / BRAND BAR */}
        <div className="rounded-[8px] border border-white/15 bg-[#18181b]/95 px-3 py-2 flex items-center justify-between gap-2 shadow-[0_14px_34px_rgba(0,0,0,0.48)] backdrop-blur-xl">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[#252526] border border-white/85">
              <span className="block w-2.5 space-y-[2px]">
                <span className="block h-[1.6px] bg-white rounded-full" />
                <span className="block h-[1.6px] w-2 bg-white rounded-full" />
                <span className="block h-[1.6px] bg-white rounded-full" />
              </span>
            </span>
            <span className="text-[12.5px] font-semibold tracking-tight text-white">Etelly</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-400 truncate pl-1">
              <FileText className="h-3 w-3 shrink-0 text-zinc-400" />
              <span>CV / Notes:</span>
              <span className="text-[#86efac] font-medium truncate">Senior_SWE_Resume.pdf</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[10.5px]">
            <span className="rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-100">
              Upload CV / Notes
            </span>
            <span className="hidden sm:inline rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-200">
              Shortcuts
            </span>
            <span className="rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1 text-zinc-200">
              Phone
            </span>
            <span
              className="flex h-[24px] w-[24px] items-center justify-center rounded-full border border-[#ef4444]/50 bg-[#ef4444]/15 text-[#ef4444]"
              title="Quit EtellyAI"
            >
              <Power className="h-3 w-3" />
            </span>
          </div>
        </div>

        {/* TIER 1: ACTION TOOLBAR */}
        <div className="rounded-[8px] border border-white/15 bg-[#18181b]/95 px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-[0_12px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          <div className="flex items-center gap-1 text-zinc-200">
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] bg-white/[0.05]">
              <Monitor className="h-3.5 w-3.5" />
              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#34c759]" />
            </span>
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] text-zinc-500">
              <MicOff className="h-3.5 w-3.5" />
            </span>
            <span className="relative flex h-6 w-6 items-center justify-center rounded-[2px] bg-white/[0.08] text-white">
              <Volume2 className="h-3.5 w-3.5" />
              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#34c759] animate-ping" />
              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#34c759]" />
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10.5px] text-zinc-100">
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1">
              <Camera className="h-3 w-3" /> Screenshot
            </span>
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-white/15 bg-white/[0.06] px-2 py-1">
              <MessageSquare className="h-3 w-3" /> Chat
            </span>
            <span className="hidden sm:inline-flex items-center rounded-[2px] border border-white/12 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-zinc-300 tabular-nums">
              {credits.toLocaleString()} cr
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10.5px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] border border-white/10 text-zinc-300">
              <Move className="h-3 w-3" />
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] border border-white/10 text-zinc-300">
              <Settings className="h-3 w-3" />
            </span>
            <span className="rounded-[2px] bg-[#ef4444]/85 px-2.5 py-1 font-semibold text-white">
              End
            </span>
          </div>
        </div>

        {/* TIER 2: LIVE TRANSCRIPT STRIP */}
        <div className="rounded-[8px] border border-white/15 bg-[#18181b]/95 px-2.5 py-2 flex items-center gap-2 shadow-[0_12px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border border-[#34c759]/45 bg-[#34c759]/15">
            <span className="h-2 w-2 rounded-full bg-[#34c759] animate-pulse" />
          </span>
          <div className="flex-1 min-w-0 rounded-[2px] border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-[11.5px] text-zinc-100 truncate">
            {visibleTranscript || <span className="text-zinc-500">Listening to speaker audio…</span>}
            {phase === "listening" && (
              <span className="ml-0.5 inline-block h-3 w-[1.5px] bg-[#34c759] align-middle animate-pulse" />
            )}
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 shrink-0 rounded-[2px] border border-[#34c759]/35 bg-[#34c759]/12 px-2 py-0.5 text-[10px] font-semibold text-[#34c759]">
            <span className="inline-flex items-end gap-[2px] h-2.5">
              <span className="w-[2px] bg-[#34c759] rounded-full animate-wave-bar h-full" style={{ animationDelay: "0ms" }} />
              <span className="w-[2px] bg-[#34c759] rounded-full animate-wave-bar h-full" style={{ animationDelay: "180ms" }} />
              <span className="w-[2px] bg-[#34c759] rounded-full animate-wave-bar h-full" style={{ animationDelay: "360ms" }} />
            </span>
            Speaker Live
          </span>
        </div>

        {/* TIER 3: TELEPROMPTER ANSWER CARD */}
        <div className="rounded-[8px] border border-white/15 bg-[#18181b]/95 p-3 space-y-2.5 shadow-[0_18px_46px_rgba(0,0,0,0.55)] backdrop-blur-xl">
          {/* Pane Header */}
          <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevScenario}
                aria-label="Previous answer"
                className="flex h-5 w-5 items-center justify-center rounded-[2px] border border-white/10 bg-white/[0.04] hover:bg-white/10 text-zinc-300 cursor-pointer"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={nextScenario}
                aria-label="Next answer"
                className="flex h-5 w-5 items-center justify-center rounded-[2px] border border-white/10 bg-white/[0.04] hover:bg-white/10 text-zinc-300 cursor-pointer"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
              <span className="text-zinc-300 font-medium pl-1">{scenario.mode}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-[2px] border border-white/10 bg-white/[0.04]">
                <Copy className="h-2.5 w-2.5" />
              </span>
              <span className="flex h-5 w-5 items-center justify-center rounded-[2px] border border-white/10 bg-white/[0.04]">
                <Maximize2 className="h-2.5 w-2.5" />
              </span>
            </div>
          </div>

          {/* Inner Response Card (2px radius, clean plain bullets without sub-headings) */}
          <div className="min-h-[126px] rounded-[2px] border border-white/[0.08] bg-[#121215]/95 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-400">
              <span className="truncate">{scenario.question}</span>
              <span className="font-mono shrink-0">{scenario.time}</span>
            </div>
            {phase === "listening" ? (
              <div className="flex items-center gap-2 pt-3 text-[11.5px] text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C9B5FF] animate-ping" />
                <span>Capturing interviewer question via Deepgram Nova-3…</span>
              </div>
            ) : (
              <>
                <p className="text-[12.5px] font-medium text-white leading-snug">
                  {visibleSummary}
                  {phase === "streaming" && visibleBullets.length === 0 && (
                    <span className="ml-1 inline-block h-3.5 w-[2px] bg-[#C9B5FF] align-middle animate-pulse" />
                  )}
                </p>
                {visibleBullets.length > 0 && (
                  <ul className="space-y-1 text-[11.5px] text-zinc-300 leading-snug">
                    {visibleBullets.map((b, i) => (
                      <li key={i}>
                        – {b}
                        {phase === "streaming" && i === visibleBullets.length - 1 && (
                          <span className="ml-1 inline-block h-3 w-[2px] bg-[#C9B5FF] align-middle animate-pulse" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* Card Footer */}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px]">
            <div className="flex items-center gap-2 text-zinc-400 shrink-0">
              <span>
                Answer {scenarioIdx + 1}/{HUD_SCENARIOS.length}
              </span>
              <ThumbsUp className="h-3 w-3 text-zinc-500" />
              <ThumbsDown className="h-3 w-3 text-zinc-500" />
              <span className="hidden sm:inline-flex items-center gap-1.5 text-zinc-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    phase === "streaming"
                      ? "bg-[#C9B5FF] animate-pulse"
                      : phase === "listening"
                      ? "bg-[#34c759] animate-pulse"
                      : "bg-[#4ec9b0]"
                  }`}
                />
                {phase === "listening" ? "Listening…" : phase === "streaming" ? "Streaming…" : "Success"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-[2px] border border-[#34c759]/45 bg-[#34c759]/12 px-2 py-1 font-medium text-[#86efac]">
                Auto: ON
              </span>
              <span className="rounded-[2px] border border-white/12 px-2 py-1 text-zinc-300">
                Pause
              </span>
              <span className="hidden sm:inline rounded-[2px] border border-white/12 px-2 py-1 text-zinc-300">
                More Detail
              </span>
              <button
                type="button"
                onClick={nextScenario}
                className={`rounded-[2px] px-2.5 py-1 font-semibold transition-all cursor-pointer ${
                  phase === "streaming"
                    ? "bg-[#C9B5FF] text-[#2A1650]"
                    : "bg-white text-[#111113] hover:bg-zinc-200"
                }`}
              >
                Answer ↵
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-accurate interactive Web Remote layered cleanly over the repo's studio
 * phone-and-laptop image (/images/phone-remote.jpg).
 */
export function PhoneWebRemoteMockup({ compact = false }: { compact?: boolean }) {
  const [autoOn, setAutoOn] = useState(true);
  const [lastAction, setLastAction] = useState("Synced with Windows HUD");

  return (
    <div
      className={`relative w-full h-full bg-[#141024] flex items-center justify-center sm:justify-start overflow-hidden select-none ${
        compact ? "p-4 min-h-[380px]" : "min-h-[460px] sm:min-h-[500px] p-6 sm:p-10"
      }`}
    >
      {/* Full-bleed studio phone + laptop photo from repo */}
      <img
        src="/images/phone-remote.jpg"
        alt="Phone next to laptop running EtellyAI Web Remote"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141024]/75 via-[#141024]/35 to-[#141024]/15" />

      {/* Layered EtellyAI Mobile Web Remote Control Card over the phone */}
      <div className="relative z-10 w-full max-w-[300px] sm:ml-4 rounded-[8px] border border-white/20 bg-[#121215]/95 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-white backdrop-blur-xl">
        {/* Mobile Web Browser URL Bar */}
        <div className="border-b border-white/10 bg-[#1a1a1f] px-3 py-2 flex items-center gap-2 text-[10.5px] text-zinc-400">
          <div className="flex-1 rounded-[2px] bg-[#0e0e11] border border-white/10 px-2 py-1 font-mono text-[10px] text-zinc-300 truncate">
            http://192.168.1.42:5077
          </div>
          <RefreshCw className="h-3 w-3 shrink-0 text-zinc-400" />
        </div>

        {/* Web Remote Body */}
        <div className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Etelly Web Remote</span>
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#34c759]/40 bg-[#34c759]/15 px-2 py-0.5 text-[10px] font-medium text-[#86efac]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34c759] animate-pulse" />
              Connected
            </span>
          </div>

          <div className="rounded-[2px] border border-white/10 bg-[#19191e] p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[9.5px] uppercase tracking-wider text-zinc-400">
              <span>Live Answer Feed</span>
              <span className="text-[#C9B5FF] normal-case font-medium">{lastAction}</span>
            </div>
            <p className="text-[11px] text-zinc-200 leading-snug">
              I enforce idempotency keys at the API edge with atomic upserts so retries never duplicate writes.
            </p>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setLastAction("Answer triggered")}
              className="w-full rounded-[2px] bg-[#C9B5FF] hover:bg-[#d8c8ff] transition-colors py-2 text-center text-xs font-semibold text-[#2A1650] cursor-pointer"
            >
              Answer Now
            </button>
            <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-medium">
              <button
                type="button"
                onClick={() => {
                  setAutoOn((v) => !v);
                  setLastAction(autoOn ? "Auto paused" : "Auto enabled");
                }}
                className={`rounded-[2px] border py-1.5 text-center transition-colors cursor-pointer ${
                  autoOn
                    ? "border-[#34c759]/45 bg-[#34c759]/15 text-[#86efac]"
                    : "border-white/15 bg-white/[0.05] text-zinc-300"
                }`}
              >
                {autoOn ? "Auto: ON" : "Auto: OFF"}
              </button>
              <button
                type="button"
                onClick={() => setLastAction("Paused Auto")}
                className="rounded-[2px] border border-white/12 bg-white/[0.05] hover:bg-white/10 py-1.5 text-center text-zinc-200 cursor-pointer"
              >
                Pause Auto
              </button>
              <button
                type="button"
                onClick={() => setLastAction("Expanding detail…")}
                className="rounded-[2px] border border-white/12 bg-white/[0.05] hover:bg-white/10 py-1.5 text-center text-zinc-200 cursor-pointer"
              >
                More Detail
              </button>
              <button
                type="button"
                onClick={() => setLastAction("Screenshot sent")}
                className="rounded-[2px] border border-white/12 bg-white/[0.05] hover:bg-white/10 py-1.5 text-center text-zinc-200 cursor-pointer"
              >
                Screenshot
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-medium">
              <button
                type="button"
                onClick={() => setLastAction("Transcript cleared")}
                className="rounded-[2px] border border-white/10 hover:bg-white/5 py-1.5 text-center text-zinc-400 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setLastAction("Session ended")}
                className="rounded-[2px] border border-[#ef4444]/40 bg-[#ef4444]/10 hover:bg-[#ef4444]/20 py-1.5 text-center text-[#fca5a5] cursor-pointer"
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-accurate UI drawing of the Standalone EtellyAI Chrome Extension Side Panel
 * floating beside the uploaded dashboard background inside Chrome.
 */
export function ChromeExtensionMockup({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative w-full h-full bg-[#1E0E38] flex items-center justify-center overflow-hidden ${
        compact ? "p-4" : "min-h-[440px] sm:min-h-[480px] p-5 sm:p-8"
      }`}
    >
      <img
        src="/images/bg-app-3.jpg"
        alt="Web dashboard background"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-[1.16]"
      />
      <div className="pointer-events-none absolute inset-0 bg-[#141024]/30" />

      <div className="relative z-10 w-full max-w-[780px] h-full rounded-[8px] border border-white/15 bg-[#121215] overflow-hidden flex flex-col text-white select-none shadow-2">
        {/* Chrome Top Tab Strip */}
        <div className="border-b border-white/10 bg-[#1a1a1f] px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px] text-zinc-400">
          <div className="flex items-center gap-2 min-w-0">
            <Chrome className="h-3.5 w-3.5 text-[#C9B5FF] shrink-0" />
            <span className="rounded-[2px] bg-[#121215] px-2.5 py-0.5 text-zinc-200 truncate">
              Dashboard &amp; Coding Portal — Chrome
            </span>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-zinc-400">Side Panel</span>
        </div>

        {/* Split Browser Viewport: Real Uploaded Web App (Left) + Exact EtellyAI Side Panel (Right) */}
        <div className="flex-1 grid grid-cols-12 min-h-0">
          <div className="col-span-7 relative border-r border-white/10 bg-white overflow-hidden">
            <img
              src="/images/bg-app-3.jpg"
              alt="Active browser tab"
              className="h-full w-full object-cover object-center scale-[1.18]"
            />
          </div>

          <div className="col-span-5 bg-[#141416] p-2.5 flex flex-col justify-between gap-2 overflow-hidden">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-semibold text-white">Etelly</span>
              <div className="flex items-center gap-0.5 rounded-[2px] bg-[#1c1c1f] p-0.5 border border-white/10">
                <span className="rounded-[2px] bg-white px-1.5 py-0.5 font-semibold text-[#111113]">4o-mini</span>
                <span className="px-1 text-zinc-400">4o</span>
                <span className="hidden sm:inline px-1 text-zinc-400">Gemini</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#34c759]/45 bg-[#34c759]/15 px-1.5 py-0.5 text-[#86efac]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34c759] animate-pulse" />
                Live
              </span>
            </div>

            <div className="flex-1 space-y-1.5 overflow-hidden">
              <p className="text-[11px] font-medium text-white leading-snug">
                Revenue grew 10% month-over-month to $86.4K with a 90% conversation rate across 12,832 orders.
              </p>
              <ul className="space-y-1 text-[10px] text-zinc-300 leading-snug">
                <li>– Direct traffic drives the largest share of conversions.</li>
                <li>– Organic and referral channels maintain steady growth.</li>
              </ul>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="rounded-[2px] border border-white/12 bg-[#1c1c1f] px-2 py-1 text-[10px] text-zinc-500">
                Ask…
              </div>
              <div className="grid grid-cols-4 gap-1 text-[9.5px] font-medium">
                <span className="rounded-[2px] bg-white py-1 text-center font-semibold text-[#111113]">Answer</span>
                <span className="rounded-[2px] border border-[#34c759]/45 bg-[#34c759]/12 py-1 text-center text-[#86efac]">Auto</span>
                <span className="rounded-[2px] border border-white/10 py-1 text-center text-zinc-300">Detail</span>
                <span className="rounded-[2px] border border-white/10 py-1 text-center text-zinc-300">Copy</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
