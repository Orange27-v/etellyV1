"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Chrome,
  Code2,
  Cpu,
  Download,
  EyeOff,
  FileText,
  Headphones,
  Smartphone,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  GoogleMeetIcon,
  HackerRankIcon,
  LeetCodeIcon,
  SlackIcon,
  TeamsIcon,
  WebexIcon,
  ZoomIcon
} from "@/components/platform-icons";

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

const HERO_SLIDES = [
  { id: "copilot", step: "01", label: "Stealth Copilot" },
  { id: "pipeline", step: "02", label: "Live Pipeline" },
  { id: "calls", step: "03", label: "All Video Calls" }
];

const VIDEO_APPS = [
  { name: "Zoom", Icon: ZoomIcon, status: "Hidden" },
  { name: "Google Meet", Icon: GoogleMeetIcon, status: "Hidden" },
  { name: "Microsoft Teams", Icon: TeamsIcon, status: "Hidden" },
  { name: "Webex", Icon: WebexIcon, status: "Hidden" },
  { name: "Slack Huddles", Icon: SlackIcon, status: "Hidden" }
];

function FloatingPlatformIcons({
  parallax,
  light = false
}: {
  parallax: { x: number; y: number };
  light?: boolean;
}) {
  const tiles = [
    // Left side spread (top -> bottom)
    {
      id: "l-zoom",
      pos: "left-3 top-12",
      rotate: "-rotate-12",
      size: "h-16 w-16",
      depth: 0.9,
      blur: "",
      opacity: light ? "opacity-95" : "opacity-95",
      node: <ZoomIcon className="h-9 w-9" />
    },
    {
      id: "l-meet",
      pos: "left-10 top-[40%]",
      rotate: "rotate-10",
      size: "h-15 w-15",
      depth: 0.65,
      blur: "blur-[0.5px]",
      opacity: light ? "opacity-90" : "opacity-85",
      node: <GoogleMeetIcon className="h-8 w-8" />
    },
    {
      id: "l-slack",
      pos: "left-4 bottom-32",
      rotate: "-rotate-8",
      size: "h-14 w-14",
      depth: 0.5,
      blur: "blur-[1px]",
      opacity: light ? "opacity-85" : "opacity-80",
      node: <SlackIcon className="h-8 w-8" />
    },
    {
      id: "l-hackerrank",
      pos: "left-16 bottom-16",
      rotate: "rotate-12",
      size: "h-14 w-14",
      depth: 0.4,
      blur: "blur-[1.2px]",
      opacity: light ? "opacity-80" : "opacity-75",
      node: <HackerRankIcon className="h-7 w-7" />
    },
    // Right side spread (top -> bottom)
    {
      id: "r-teams",
      pos: "right-4 top-12",
      rotate: "rotate-12",
      size: "h-16 w-16",
      depth: 0.95,
      blur: "",
      opacity: light ? "opacity-95" : "opacity-95",
      node: <TeamsIcon className="h-9 w-9" />
    },
    {
      id: "r-webex",
      pos: "right-10 top-[38%]",
      rotate: "-rotate-10",
      size: "h-15 w-15",
      depth: 0.7,
      blur: "blur-[0.5px]",
      opacity: light ? "opacity-90" : "opacity-85",
      node: <WebexIcon className="h-8 w-8" />
    },
    {
      id: "r-leetcode",
      pos: "right-5 bottom-32",
      rotate: "rotate-8",
      size: "h-14 w-14",
      depth: 0.5,
      blur: "blur-[1px]",
      opacity: light ? "opacity-85" : "opacity-80",
      node: <LeetCodeIcon className="h-8 w-8" />
    },
    {
      id: "r-whatsapp",
      pos: "right-16 bottom-16",
      rotate: "-rotate-12",
      size: "h-14 w-14",
      depth: 0.4,
      blur: "blur-[1.2px]",
      opacity: light ? "opacity-80" : "opacity-75",
      node: <WhatsAppIcon className="h-7 w-7 text-[#25D366]" />
    }
  ];

  return (
    <div aria-hidden="true" className="pointer-events-none hidden md:block absolute inset-0 z-[5]">
      {tiles.map((t) => (
        <div
          key={t.id}
          className={`absolute ${t.pos} ${t.size} ${t.rotate} ${t.blur} ${t.opacity} flex items-center justify-center rounded-[18px] bg-white shadow-[0_14px_34px_rgba(30,14,56,0.26)] ring-1 ring-[#2A1650]/10 transition-transform duration-200 ease-out`}
          style={{
            transform: `translate3d(${parallax.x * t.depth}px, ${parallax.y * t.depth}px, 0)`
          }}
        >
          {t.node}
        </div>
      ))}
    </div>
  );
}

export function EtellyHero() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tIdx, setTIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTIdx((i) => (i + 1) % TRANSCRIPTS.length), 4800);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setSlideIdx((s) => (s + 1) % HERO_SLIDES.length), 6500);
    return () => clearInterval(id);
  }, [paused]);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 16, y: ny * 12 });
  }

  const prevSlide = () => setSlideIdx((s) => (s - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const nextSlide = () => setSlideIdx((s) => (s + 1) % HERO_SLIDES.length);
  const currentTranscript = TRANSCRIPTS[tIdx];
  const isLightSlide = slideIdx === 1;

  return (
    <section className="bg-surface pt-4 pb-8">
      <div className="mx-auto w-full max-w-[var(--container-content)] px-4 sm:px-6">
        <div
          ref={frameRef}
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => {
            setPaused(false);
            setParallax({ x: 0, y: 0 });
          }}
          className="relative isolate overflow-hidden rounded-[8px] border border-[#3D2470]/30 shadow-2 min-h-[700px] lg:h-[730px]"
        >
          {/* SLIDING TRACK (3 FULL HERO SLIDES) */}
          <div
            className="flex h-full transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${slideIdx * 100}%)` }}
          >
            {/* ================================================================
                SLIDE 1: DEEP PLUM + DOTTED GRID + PORTRAIT + floating Desktop Assistant CARDS
               ================================================================ */}
            <div
              className="relative isolate w-full shrink-0 min-h-[700px] lg:h-[730px] text-white overflow-hidden"
              style={{
                background:
                  "radial-gradient(rgba(201, 181, 255, 0.24) 1px, transparent 1px), radial-gradient(ellipse 28% 64% at 51% 46%, #9C9DDD 0%, #8E89BE 48%, transparent 100%), linear-gradient(110deg, #1E0E38 0%, #3A2468 46%, #3A2468 56%, #1E0E38 100%)",
                backgroundSize: "26px 26px, 100% 100%, 100% 100%"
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
                <div className="absolute inset-0 bg-gradient-to-t from-[#1E0E38]/90 via-transparent to-transparent" />
              </div>

              {/* Floating Tilted App Icons spread on both left & right sides */}
              <FloatingPlatformIcons parallax={parallax} />

              {/* Inner Stage */}
              {/* Floating Tilted App Icons spread on both left & right sides */}
              <FloatingPlatformIcons parallax={parallax} />

              <div className="relative z-10 grid h-full gap-8 p-6 pb-24 sm:p-10 sm:pb-24 lg:p-12 lg:pb-24 lg:grid-cols-12">
                <div className="lg:col-span-6 flex flex-col justify-between gap-6">
                  <div className="max-w-[560px]">
                    <div className="flex items-center justify-between max-w-[380px] border-b border-white/20 pb-3 mb-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-300">
                      <span>Stealth Interview Copilot</span>
                      <span>Windows + Chrome</span>
                    </div>

                    <h1 className="text-[clamp(2.35rem,4.2vw,3.8rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                      AI copilot that{" "}
                      <span className="font-editorial-serif text-[1.12em] text-[#C9B5FF]">
                        listens, answers
                      </span>{" "}
                      and stays invisible.
                    </h1>

                    <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-white/80">
                      EtellyAI captures your computer speaker in real time, streams concise first-person answers from GPT-4o &amp; Gemini, and stays 100% hidden from screen capture.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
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

                    <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/80">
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

                  <div className="hidden sm:flex items-center gap-4 max-w-[430px] rounded-[8px] border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                    <a
                      href="#ecosystem"
                      className="relative h-16 w-28 shrink-0 overflow-hidden rounded-[8px] border border-white/20 block group"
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
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-white">Speaker-Only Stealth Audio</div>
                      <p className="text-[11.5px] leading-snug text-white/80">
                        Captures interviewer audio cleanly from your speaker while staying hidden from screen capture.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Parallax Widgets */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-4 lg:items-end">
                  <div
                    className="w-full lg:w-[340px] transition-transform duration-200 ease-out"
                    style={{ transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.45}px, 0)` }}
                  >
                    <div className="flex items-center justify-between mb-2">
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

                  <div
                    className="w-full lg:w-[340px] rounded-[8px] border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md transition-transform duration-200 ease-out space-y-2.5"
                    style={{ transform: `translate3d(${parallax.x * 0.8}px, ${parallax.y * 0.8}px, 0)` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Live transcript</span>
                      <span className="rounded-[8px] bg-white/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-200">
                        Live STT &middot; 300ms
                      </span>
                    </div>
                    <p className="max-w-[90%] rounded-[8px] bg-white/12 px-3 py-2 text-xs leading-relaxed text-zinc-100">
                      <b className="block text-[10px] uppercase tracking-wider text-zinc-400 mb-0.5">Interviewer</b>
                      {currentTranscript.q}
                    </p>
                    <p className="ml-auto max-w-[92%] rounded-[8px] bg-[#C9B5FF] px-3 py-2 text-xs leading-relaxed text-[#2A1650] shadow-1">
                      <b className="block text-[10px] uppercase tracking-wider text-[#2A1650]/70 mb-0.5">EtellyAI</b>
                      {currentTranscript.a}
                    </p>
                  </div>

                  <div
                    className="hidden sm:flex items-center gap-3 rounded-[8px] border border-white/20 bg-[#1E0E38]/90 px-4 py-2.5 backdrop-blur-md shadow-2 transition-transform duration-200 ease-out"
                    style={{ transform: `translate3d(${parallax.x * 1.1}px, ${parallax.y * 1.1}px, 0)` }}
                  >
                    <span className="relative flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#C9B5FF] text-[#2A1650]">
                      <span className="animate-ring-white absolute inset-0 rounded-[8px] border border-[#C9B5FF]" />
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="leading-tight">
                      <b className="block text-xs font-semibold text-white">Etelly &middot; Desktop Assistant</b>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#C9B5FF]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C9B5FF] animate-pulse" />
                        Listening &middot; Hidden
                      </span>
                    </span>
                    <span className="ml-2 flex h-7 items-center gap-[3px]" aria-hidden="true">
                      {WAVE_HEIGHTS.map((h, i) => (
                        <span
                          key={i}
                          className="animate-wave-bar w-[2.5px] rounded-full bg-[#C9B5FF]/90"
                          style={{ height: `${h}%`, animationDelay: `${i * 0.08}s` }}
                        />
                      ))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ================================================================
                SLIDE 2: DOTTED ARCHITECTURAL CANVAS + STUDIO CANDIDATE + PIPELINE
               ================================================================ */}
            <div
              className="relative isolate w-full shrink-0 min-h-[700px] lg:h-[730px] text-[#2A1650] overflow-hidden"
              style={{
                backgroundColor: "#F6F3FC",
                backgroundImage: "radial-gradient(rgba(42, 22, 80, 0.2) 1px, transparent 1px)",
                backgroundSize: "26px 26px"
              }}
            >
              {/* Giant Subtle Watermark */}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-x-0 bottom-8 -z-10 text-center font-extrabold uppercase leading-none tracking-[-0.05em] text-[#2A1650]/[0.05] whitespace-nowrap text-[clamp(5rem,15vw,14rem)]"
              >
                REAL-TIME
              </span>

              {/* Centered Feathered Over-the-Shoulder Candidate Laptop Interview Image */}
              <div className="pointer-events-none absolute inset-0 -z-10">
                <img
                  src="/images/hero-slide-2-interview.jpg"
                  alt="Candidate facing laptop during a live video interview with EtellyAI"
                  className="mx-auto h-full w-full object-cover object-center opacity-55"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(90deg, transparent, #000 26%, #000 74%, transparent), linear-gradient(180deg, transparent, #000 10%)",
                    WebkitMaskComposite: "source-in",
                    maskImage:
                      "linear-gradient(90deg, transparent, #000 26%, #000 74%, transparent), linear-gradient(180deg, transparent, #000 10%)",
                    maskComposite: "intersect"
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#F6F3FC]/90 via-[#F6F3FC]/35 to-[#F6F3FC]/80" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#F6F3FC]/85 via-transparent to-transparent" />
              </div>

              {/* Floating Tilted App Icons spread on both left & right sides */}
              <FloatingPlatformIcons parallax={parallax} light />

              <div className="relative z-10 grid h-full items-center gap-8 p-6 pb-24 sm:p-10 sm:pb-24 lg:p-12 lg:pb-24 lg:grid-cols-12">
                {/* Left Copy */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#2A1650]/15 bg-white/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2A1650] shadow-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#7B57E0]" />
                    <span>Zero-Latency Pipeline</span>
                    <span className="text-[#7B718F]">&middot;</span>
                    <span className="text-[#7B57E0]">Speaker-Only</span>
                  </div>

                  <h2 className="text-[clamp(2.35rem,4.3vw,3.9rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#2A1650]">
                    Instant answers that stay{" "}
                    <span className="relative inline-block font-editorial-serif text-[1.12em] text-[#7B57E0] px-1">
                      invisible
                      <svg
                        viewBox="0 0 200 70"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-2 -inset-y-1 h-[120%] w-[112%] text-[#C9B5FF]"
                      >
                        <path
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          vectorEffect="non-scaling-stroke"
                          d="M14 42 C 8 14, 186 4, 192 34 C 198 62, 36 72, 12 46 C 2 34, 44 12, 124 10"
                        />
                      </svg>
                    </span>{" "}
                    on every call.
                  </h2>

                  <p className="max-w-[46ch] text-[15.5px] leading-relaxed text-[#54486B]">
                    From the moment your interviewer finishes a question, EtellyAI transcribes speaker output, applies your CV context, and streams spoken-ready answers in under a second.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                      <Button size="lg" className="bg-[#2A1650] text-white hover:bg-[#3D2470]">
                        <Download className="h-4 w-4" />
                        Download for Windows (.exe)
                      </Button>
                    </a>
                    <a href="#how-it-works">
                      <Button variant="secondary" size="lg">
                        See How It Works
                      </Button>
                    </a>
                  </div>

                  <div className="hidden sm:flex items-center gap-3 pt-1">
                    <div className="flex h-11 w-11 shrink-0 overflow-hidden rounded-[8px] border border-[#2A1650]/15 bg-white shadow-1">
                      <img src="/images/team-2.jpg" alt="" className="h-full w-full object-cover object-top" />
                    </div>
                    <div className="text-xs leading-snug text-[#54486B]">
                      <strong className="block text-[#2A1650]">No microphone conflict</strong>
                      <span>Captures speaker audio only—auto-stops after 2 min of silence.</span>
                    </div>
                  </div>
                </div>

                {/* Right Live Pipeline Diagram */}
                <div className="lg:col-span-6 flex justify-center lg:justify-end">
                  <div
                    className="relative w-full max-w-[460px] space-y-3.5 transition-transform duration-200 ease-out"
                    style={{ transform: `translate3d(${parallax.x * 0.5}px, ${parallax.y * 0.5}px, 0)` }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-9 top-10 bottom-20 w-[2px] bg-gradient-to-b from-[#C9B5FF] via-[#7B57E0] to-[#2A1650]/20"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-3 rounded-[8px] border border-[#2A1650]/12 bg-white/95 backdrop-blur-md p-4 shadow-1">
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-[#F1ECFA] text-[#7B57E0]">
                          <Headphones className="h-5 w-5" />
                        </span>
                        <div>
                          <small className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#7B718F]">
                            Trigger &middot; Speaker Audio
                          </small>
                          <b className="text-sm font-semibold text-[#2A1650]">
                            Interviewer asks a live question
                          </b>
                        </div>
                      </div>
                      <span className="rounded-[6px] bg-[#F6F3FC] px-2 py-1 font-mono text-xs font-semibold text-[#7B57E0]">
                        0.0s
                      </span>
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-3 rounded-[8px] border border-[#3D2470] bg-[#2A1650] p-4 text-white shadow-2">
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-[#C9B5FF] text-[#2A1650]">
                          <Cpu className="h-5 w-5" />
                        </span>
                        <div>
                          <small className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#C9B5FF]">
                            EtellyAI Engine &middot; CV Context
                          </small>
                          <b className="text-sm font-semibold text-white">
                            Transcribes, reasons &amp; streams answer
                          </b>
                        </div>
                      </div>
                      <span className="rounded-[6px] bg-[#C9B5FF] px-2 py-1 font-mono text-xs font-semibold text-[#2A1650]">
                        0.6s
                      </span>
                    </div>

                    <div className="relative z-10 grid grid-cols-3 gap-2 pt-1">
                      {["Hidden Assistant", "Phone Synced", "Credits Guarded"].map((item) => (
                        <div
                          key={item}
                          className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#2A1650]/12 bg-white/95 px-2.5 py-2.5 text-[11.5px] font-semibold text-[#2A1650] shadow-1"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#7B57E0] shrink-0" />
                          <span className="truncate">{item}</span>
                        </div>
                      ))}
                    </div>

                    <div className="relative z-10 flex items-center justify-between rounded-[8px] border border-[#2A1650]/12 bg-white/95 px-4 py-3 text-xs shadow-1">
                      <div>
                        <b className="text-lg font-bold text-[#2A1650]">300ms</b>{" "}
                        <span className="text-[#54486B]">avg endpoint detection</span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#F1ECFA] px-2.5 py-1 font-semibold text-[#7B57E0]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#7B57E0] animate-pulse" />
                        100% Undetectable
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ================================================================
                SLIDE 3: REDESIGNED — ALL VIDEO CALLS + CONFERENCING ICONS + PORTRAIT
               ================================================================ */}
            <div
              className="relative isolate w-full shrink-0 min-h-[700px] lg:h-[730px] text-white overflow-hidden"
              style={{
                background:
                  "radial-gradient(rgba(201, 181, 255, 0.24) 1px, transparent 1px), radial-gradient(ellipse 30% 60% at 50% 48%, #7B57E0 0%, #3A2468 55%, transparent 100%), linear-gradient(125deg, #1E0E38 0%, #2A1650 55%, #1E0E38 100%)",
                backgroundSize: "26px 26px, 100% 100%, 100% 100%"
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-x-0 top-4 -z-10 text-center font-extrabold uppercase leading-[0.84] tracking-[-0.05em] text-white/[0.08] whitespace-nowrap text-[clamp(4.5rem,14vw,12rem)]"
              >
                ALL CALLS
              </span>

              {/* Centered Feathered Studio Portrait (team-4.jpg) */}
              <div className="pointer-events-none absolute inset-0 -z-10">
                <img
                  src="/images/team-4.jpg"
                  alt="Candidate speaking confidently on Zoom and Google Meet"
                  className="mx-auto h-full w-full object-cover object-top opacity-60"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(90deg, transparent, #000 26%, #000 74%, transparent), linear-gradient(180deg, transparent, #000 14%)",
                    WebkitMaskComposite: "source-in",
                    maskImage:
                      "linear-gradient(90deg, transparent, #000 26%, #000 74%, transparent), linear-gradient(180deg, transparent, #000 14%)",
                    maskComposite: "intersect"
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#1E0E38]/94 via-[#1E0E38]/40 to-[#1E0E38]/86" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1E0E38]/92 via-transparent to-transparent" />
              </div>

              {/* Floating Tilted App Icons spread on both left & right sides */}
              <FloatingPlatformIcons parallax={parallax} />

              <div className="relative z-10 grid h-full gap-8 p-6 pb-24 sm:p-10 sm:pb-24 lg:p-12 lg:pb-24 lg:grid-cols-12">
                {/* Left Editorial Copy + Video Conferencing Icons Row */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-6">
                  <div className="max-w-[560px]">
                    <div className="flex items-center justify-between max-w-[390px] border-b border-white/20 pb-3 mb-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-300">
                      <span>Screen-Share Invisible</span>
                      <span>Phone + Chrome</span>
                    </div>

                    <h2 className="text-[clamp(2.35rem,4.2vw,3.8rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-white">
                      Built for every{" "}
                      <span className="font-editorial-serif text-[1.12em] text-[#C9B5FF]">
                        video call
                      </span>{" "}
                      and coding screen.
                    </h2>

                    <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-white/80">
                      Share your entire screen on Zoom, Google Meet, Microsoft Teams, or Webex with confidence—your Desktop Assistant stays invisible while you control answers from your PC, phone, or Chrome.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <a href="#ecosystem">
                        <Button size="lg" className="bg-[#C9B5FF] text-[#2A1650] hover:bg-[#d8c8ff]">
                          <Smartphone className="h-4 w-4" />
                          Phone Web Remote
                        </Button>
                      </a>
                      <a href="#chrome-extension">
                        <Button
                          variant="outline"
                          size="lg"
                          className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                        >
                          <Chrome className="h-4 w-4 text-[#C9B5FF]" />
                          Chrome Side Panel
                        </Button>
                      </a>
                    </div>
                  </div>

                  {/* Video Conferencing Software Icons Strip */}
                  <div className="space-y-2.5 max-w-[490px]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C9B5FF]">
                      Compatible Video Conferencing Software
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {VIDEO_APPS.map(({ name, Icon }) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-2.5 rounded-[8px] border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md"
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          <span>{name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Screen-Share Shield + Dual Companion Cards */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-4 lg:items-end">
                  {/* Card 1: Video Call Stealth Status */}
                  <div
                    className="w-full lg:w-[360px] rounded-[8px] border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md transition-transform duration-200 ease-out space-y-2.5"
                    style={{ transform: `translate3d(${parallax.x * 0.5}px, ${parallax.y * 0.5}px, 0)` }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <EyeOff className="h-3.5 w-3.5 text-[#C9B5FF]" />
                        Screen-Share Protection
                      </span>
                      <span className="rounded-[6px] border border-[#34c759]/40 bg-[#34c759]/15 px-2 py-0.5 text-[10px] font-semibold text-[#86efac]">
                        Active
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {VIDEO_APPS.slice(0, 4).map(({ name, Icon, status }) => (
                        <div
                          key={name}
                          className="flex items-center justify-between rounded-[6px] border border-white/10 bg-[#140B29]/70 px-3 py-2 text-xs"
                        >
                          <span className="inline-flex items-center gap-2.5 font-medium text-white">
                            <Icon className="h-5 w-5 shrink-0" />
                            <span>{name}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#C9B5FF]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#34c759]" />
                            {status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card 2: Companion Control Summary */}
                  <div
                    className="w-full lg:w-[360px] grid grid-cols-2 gap-2.5 transition-transform duration-200 ease-out"
                    style={{ transform: `translate3d(${parallax.x * 0.85}px, ${parallax.y * 0.85}px, 0)` }}
                  >
                    <div className="rounded-[8px] border border-white/15 bg-[#140B29]/85 p-3.5 backdrop-blur-md space-y-1.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#C9B5FF] text-[#2A1650]">
                        <Smartphone className="h-4 w-4" />
                      </span>
                      <div className="text-xs font-semibold text-white">Phone Remote</div>
                      <p className="text-[11px] leading-snug text-white/70">
                        Silent browser triggers over local Wi-Fi.
                      </p>
                    </div>
                    <div className="rounded-[8px] border border-white/15 bg-[#140B29]/85 p-3.5 backdrop-blur-md space-y-1.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#C9B5FF] text-[#2A1650]">
                        <Chrome className="h-4 w-4" />
                      </span>
                      <div className="text-xs font-semibold text-white">Chrome Panel</div>
                      <p className="text-[11px] leading-snug text-white/70">
                        100% independent tab audio &amp; code reader.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM HERO SLIDER NAVIGATION BAR */}
          <div
            className={`absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t px-4 py-3 sm:px-8 backdrop-blur-md transition-colors ${
              isLightSlide
                ? "border-[#2A1650]/12 bg-white/85 text-[#2A1650]"
                : "border-white/15 bg-[#140B29]/80 text-white"
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
              {HERO_SLIDES.map((s, idx) => {
                const active = idx === slideIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`relative overflow-hidden rounded-[6px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? isLightSlide
                          ? "bg-[#2A1650] text-white"
                          : "bg-[#C9B5FF] text-[#2A1650]"
                        : isLightSlide
                        ? "text-[#54486B] hover:bg-[#F1ECFA]"
                        : "text-white/75 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="font-mono opacity-75 mr-1.5">{s.step}</span>
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous hero slide"
                className={`flex h-8 w-8 items-center justify-center rounded-[6px] border transition-colors cursor-pointer ${
                  isLightSlide
                    ? "border-[#2A1650]/15 bg-white text-[#2A1650] hover:bg-[#F1ECFA]"
                    : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next hero slide"
                className={`flex h-8 w-8 items-center justify-center rounded-[6px] border transition-colors cursor-pointer ${
                  isLightSlide
                    ? "border-[#2A1650]/15 bg-white text-[#2A1650] hover:bg-[#F1ECFA]"
                    : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
