"use client";

import { useEffect, useRef, useState } from "react";
import { Code2, Cpu, Download, EyeOff, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const WHATSAPP_URL =
  "https://wa.me/2348085746088?text=Hi%2C%20I%20would%20like%20to%20get%20an%20EtellyAI%20license%20key.";

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.29-1.65a11.87 11.87 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.18-3.47-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.73.98.99-3.64-.24-.37a9.87 9.87 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.47-4.45 9.88-9.9 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

const LIVE_MODES = [
  { icon: FileText, title: "Resume Deep-Dive", sub: "First-person CV context", time: "01:42" },
  { icon: Code2, title: "Code & Vision", sub: "Ctrl+Shift+Enter → GPT-4o", time: "03:18" },
  { icon: Cpu, title: "System Design", sub: "Deep Reasoning active", time: "02:05" }
];

const TRANSCRIPTS = [
  {
    q: "How do you prevent duplicate writes at scale?",
    a: "I enforce idempotency keys at the API edge with atomic upserts so retries stay safe."
  },
  {
    q: "Walk me through your highest-impact backend project.",
    a: "I re-architected our streaming pipeline, cutting p95 latency by 62% with zero downtime."
  },
  {
    q: "What is the time complexity of your solution?",
    a: "Single-pass hash map gives O(n) time and O(n) space, avoiding nested loops."
  }
];

const WAVE_HEIGHTS = [55, 95, 45, 80, 30, 70, 40, 90, 50, 85, 35, 75, 60, 45];

export function AutomaraHero() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [tIdx, setTIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTIdx((i) => (i + 1) % TRANSCRIPTS.length), 4800);
    return () => clearInterval(id);
  }, []);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 16, y: ny * 12 });
  }

  const currentTranscript = TRANSCRIPTS[tIdx];

  return (
    <section className="bg-surface pt-20 pb-8">
      <div className="mx-auto w-full max-w-[var(--container-content)] px-4 sm:px-6">
        <div
          ref={frameRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setParallax({ x: 0, y: 0 })}
          className="relative isolate overflow-hidden rounded-[8px] border border-[#3D2470] text-white shadow-2 min-h-[680px] lg:h-[710px]"
          style={{
            background:
              "radial-gradient(ellipse 28% 64% at 51% 46%, #9C9DDD 0%, #8E89BE 48%, transparent 100%), linear-gradient(110deg, #1E0E38 0%, #3A2468 46%, #3A2468 56%, #1E0E38 100%)"
          }}
        >
          {/* Giant Architectural Watermark */}
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-4 -z-10 text-center font-extrabold uppercase leading-[0.84] tracking-[-0.05em] text-white/[0.1] whitespace-nowrap text-[clamp(4.5rem,14vw,12.5rem)]"
          >
            STEALTH AI
          </span>

          {/* Centered Full-Color Portrait with Feathered Edge Mask */}
          <div className="pointer-events-none absolute inset-0 -z-10">
            <img
              src="/images/hero-voice-person.jpg"
              alt="Candidate speaking live with EtellyAI Stealth HUD"
              className="mx-auto h-full w-full object-cover object-top opacity-75"
              style={{
                WebkitMaskImage:
                  "linear-gradient(90deg, transparent, #000 24%, #000 76%, transparent), linear-gradient(180deg, transparent, #000 14%)",
                WebkitMaskComposite: "source-in",
                maskImage:
                  "linear-gradient(90deg, transparent, #000 24%, #000 76%, transparent), linear-gradient(180deg, transparent, #000 14%)",
                maskComposite: "intersect"
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1E0E38]/90 via-transparent to-[#1E0E38]/70" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E0E38]/85 via-transparent to-transparent" />
          </div>

          {/* Responsive Inner Stage */}
          <div className="relative z-10 grid h-full gap-8 p-6 sm:p-10 lg:p-12 lg:grid-cols-12">
            {/* LEFT COLUMN: Editorial Headline + CTAs + Bottom Preview Card */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="max-w-[560px]">
                <div className="animate-hero-up flex items-center justify-between max-w-[380px] border-b border-white/20 pb-3 mb-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-300">
                  <span>Stealth Interview Copilot</span>
                  <span>Windows + Chrome</span>
                </div>

                <h1 className="animate-hero-up-delay-1 text-[clamp(2.35rem,4.2vw,3.8rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                  AI copilot that{" "}
                  <span className="font-editorial-serif text-[1.12em] text-[#C9B5FF]">
                    listens, answers
                  </span>{" "}
                  and stays invisible.
                </h1>

                <p className="animate-hero-up-delay-2 mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-white/80">
                  EtellyAI captures your computer speaker with Deepgram Nova-3, streams concise first-person answers from GPT-4o &amp; Gemini, and stays 100% hidden from screen capture.
                </p>

                <div className="animate-hero-up-delay-2 mt-7 flex flex-wrap items-center gap-3">
                  <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                    <Button size="lg" className="bg-[#C9B5FF] text-[#2A1650] hover:bg-[#d8c8ff]">
                      <Download className="h-4 w-4" />
                      Download for Windows (.exe)
                    </Button>
                  </a>
                  <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                    >
                      <WhatsAppIcon className="h-4 w-4 text-[#C9B5FF]" />
                      Get License
                    </Button>
                  </a>
                </div>

                <div className="animate-hero-up-delay-3 mt-5 flex flex-wrap items-center gap-3 text-xs text-white/80">
                  <span className="inline-flex items-center -space-x-2" aria-hidden="true">
                    <img src="/images/team-2.jpg" alt="" className="h-7 w-7 rounded-full border-2 border-[#2A1650] object-cover" />
                    <img src="/images/team-3.jpg" alt="" className="h-7 w-7 rounded-full border-2 border-[#2A1650] object-cover" />
                    <img src="/images/team-4.jpg" alt="" className="h-7 w-7 rounded-full border-2 border-[#2A1650] object-cover" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="tracking-tight text-[#C9B5FF]">★★★★★</span>
                    <strong className="text-white">4.9/5</strong>
                    <span className="text-white/70">from 200+ candidates</span>
                  </span>
                </div>
              </div>

              {/* Bottom-Left Preview Thumb (Automara hero-s__video pattern) */}
              <div className="animate-hero-up-delay-3 hidden sm:flex items-center gap-4 max-w-[430px] rounded-[8px] border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                <a
                  href="#ecosystem"
                  className="relative h-20 w-32 shrink-0 overflow-hidden rounded-[8px] border border-white/20 block group"
                >
                  <img
                    src="/images/banner-voice.jpg"
                    alt="Live interview audio with EtellyAI"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-[#1E0E38]/30">
                    <EyeOff className="h-4 w-4 text-[#C9B5FF]" />
                  </span>
                </a>
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-white">Speaker-Only Stealth Audio</div>
                  <p className="text-[12px] leading-snug text-white/80">
                    Captures interviewer audio cleanly via WASAPI loopback while staying hidden from screen capture.
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Mouse-Parallax Floating Glass HUD Widgets */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-4 lg:items-end">
              {/* Floating Card 1: Active Modes List */}
              <div
                className="w-full lg:w-[340px] transition-transform duration-200 ease-out"
                style={{
                  transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.45}px, 0)`
                }}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-white">Active interview modes</span>
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    3 ready
                  </span>
                </div>
                <ul className="space-y-2">
                  {LIVE_MODES.map((m) => {
                    const Icon = m.icon;
                    return (
                      <li
                        key={m.title}
                        className="flex items-center gap-3 rounded-[8px] border border-white/15 bg-white/[0.08] p-2.5 backdrop-blur-md"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#C9B5FF] text-[#2A1650]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <b className="block text-xs font-semibold text-white truncate">{m.title}</b>
                          <span className="block text-[11px] text-zinc-300 truncate">{m.sub}</span>
                        </span>
                        <time className="font-mono text-[11px] text-zinc-400">{m.time}</time>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Floating Card 2: Live Transcript + Direct Answer */}
              <div
                className="w-full lg:w-[340px] rounded-[8px] border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md transition-transform duration-200 ease-out space-y-2.5"
                style={{
                  transform: `translate3d(${parallax.x * 0.8}px, ${parallax.y * 0.8}px, 0)`
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Live transcript</span>
                  <span className="rounded-[8px] bg-white/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-200">
                    Nova-3 &middot; 300ms
                  </span>
                </div>
                <p className="max-w-[90%] rounded-[8px] bg-white/12 px-3 py-2 text-xs leading-relaxed text-zinc-100">
                  <b className="block text-[10px] uppercase tracking-wider text-zinc-400 mb-0.5">
                    Interviewer
                  </b>
                  {currentTranscript.q}
                </p>
                <p className="ml-auto max-w-[92%] rounded-[8px] bg-[#C9B5FF] px-3 py-2 text-xs leading-relaxed text-[#2A1650] font-medium">
                  <b className="block text-[10px] uppercase tracking-wider text-[#2A1650]/70 mb-0.5">
                    EtellyAI
                  </b>
                  {currentTranscript.a}
                </p>
              </div>

              {/* Floating Card 3: Live Speaker Audio Waveform Pill */}
              <div
                className="w-full lg:w-[340px] transition-transform duration-200 ease-out"
                style={{
                  transform: `translate3d(${parallax.x * 1.1}px, ${parallax.y * 1.1}px, 0)`
                }}
              >
                <div className="mb-1.5 hidden lg:flex items-center justify-end gap-1.5 text-[11px] italic text-[#C9B5FF]">
                  <span>speaker-only, hidden from screen capture</span>
                  <svg className="h-4 w-6 text-[#C9B5FF]" viewBox="0 0 36 20" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <path d="M2 4 C 14 4, 24 8, 30 17" />
                    <path d="M24 15 L30 17 L32 11" />
                  </svg>
                </div>
                <div className="flex items-center gap-3 rounded-[8px] border border-white/20 bg-[#140A28]/70 px-3.5 py-2.5 backdrop-blur-md">
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#C9B5FF] text-[#2A1650]">
                    <Sparkles className="h-4 w-4" />
                    <span className="animate-ring-white absolute inset-0 rounded-[8px] border border-[#C9B5FF]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">Etelly &middot; Speaker Live</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#C9B5FF] animate-pulse" />
                      <span>Listening &middot; Auto ON</span>
                    </div>
                  </div>
                  <div className="ml-auto flex h-5 items-end gap-[2.5px]" aria-hidden="true">
                    {WAVE_HEIGHTS.map((h, i) => (
                      <span
                        key={i}
                        className="animate-wave-bar w-[2.5px] rounded-[2px] bg-[#C9B5FF]"
                        style={{
                          height: `${h}%`,
                          animationDelay: `${(i % 5) * 0.14}s`
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
