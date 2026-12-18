"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Chrome,
  Code2,
  Cpu,
  Download,
  EyeOff,
  FileText,
  Headphones,
  KeyRound,
  Keyboard,
  Lock,
  Menu,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  X,
  Zap
} from "lucide-react";
import { EtellyHero } from "@/components/etelly-hero";
import { BrandMark } from "@/components/brand-mark";
import { SiteHeader } from "@/components/site-header";
import { ChromeExtensionMockup, PhoneWebRemoteMockup } from "@/components/etelly-ui-mockups";
import { HeroShowcaseSlider } from "@/components/hero-showcase-slider";
import { SupportedModelsGrid } from "@/components/model-logos";
import { FloatingSectionIcons, PlatformCompatibilityStrip } from "@/components/platform-icons";
import { TaskMarquee } from "@/components/task-marquee";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const WHATSAPP_URL =
  "https://wa.me/2348085746088?text=Hi%2C%20I%20would%20like%20to%20get%20an%20EtellyAI%20license%20key.";

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.29-1.65a11.87 11.87 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.18-3.47-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.73.98.99-3.64-.24-.37a9.87 9.87 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.47-4.45 9.88-9.9 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

const METRICS = [
  { value: "300ms", label: "Real-time speech endpointing" },
  { value: "100%", label: "Hidden from Windows screen capture" },
  { value: "2 min", label: "Idle auto-stop credit protection" },
  { value: "Offline", label: "Instant local license verification" }
];

const STEPS = [
  {
    step: "01",
    title: "Upload CV & pick your model",
    desc: "Drop your PDF, DOCX, TXT, or Markdown resume once and choose GPT-4o mini, GPT-4o, or Gemini. EtellyAI stores your context privately on your device."
  },
  {
    step: "02",
    title: "Speaker-only live listening",
    desc: "Captures your computer speaker directly for real-time speech transcription without touching your mic—auto-stopping after 2 minutes of silence."
  },
  {
    step: "03",
    title: "Direct answers in real time",
    desc: "Clean first-person sentences stream into a stealth overlay hidden from screen capture, with Auto-Answer, Pause, More Detail, and downward Q&A reel."
  }
];

const MODES = [
  {
    icon: FileText,
    tag: "CV Foundry",
    title: "Tailoring Your CV for Every Role",
    desc: "Applying to multiple roles? Paste each job description to rewrite your real impact bullets, spot missing ATS keywords, and export a recruiter-ready PDF in seconds."
  },
  {
    icon: Headphones,
    tag: "AI Simulation",
    title: "Rehearsing Before the Real Call",
    desc: "Practice Behavioral (STAR), Technical, or Hiring Manager rounds out loud with a realistic voice interviewer and get a 0–100 scorecard with stronger sample answers."
  },
  {
    icon: EyeOff,
    tag: "Desktop Assistant",
    title: "Live Zoom, Meet & Teams Interviews",
    desc: "When an interviewer asks a tough follow-up, the stealth Desktop Assistant listens only to their voice and surfaces natural, first-person talking points—invisible on screen share."
  },
  {
    icon: Code2,
    tag: "Desktop Assistant + Chrome Extension",
    title: "Live Coding & Online Assessments",
    desc: "Facing a timed coding test, SQL round, or debugging screen? Press Ctrl+Shift+Enter or highlight the prompt in Chrome's Side Panel for clean working code and complexity."
  },
  {
    icon: Smartphone,
    tag: "Phone Web Remote",
    title: "Hands-Free Control While Presenting",
    desc: "Sharing your laptop screen and want to keep your cursor still? Scan a QR code to trigger answers, scroll responses, and send follow-ups silently from your phone."
  },
  {
    icon: Cpu,
    tag: "16 Frontier Models",
    title: "System Design & Client Discovery Calls",
    desc: "Switch between fast everyday models and flagship reasoning models in one click for architecture trade-offs, technical demos, and high-stakes stakeholder Q&A."
  }
];

const FEATURES = [
  {
    icon: EyeOff,
    title: "Undetectable Desktop Assistant",
    desc: "Uses native Windows display protection so you see the Desktop Assistant over any window while Zoom, Meet, and Teams capture nothing."
  },
  {
    icon: Headphones,
    title: "Speaker-Only Live STT",
    desc: "Zero mic conflict. Captures computer speaker output cleanly with fast 300ms endpointing and 2-minute idle credit protection."
  },
  {
    icon: FileText,
    title: "CV & Screenshot Vision",
    desc: "Injects your parsed CV and lets you press Ctrl+Shift+Enter to send coding problems, rubrics, or diagrams directly to GPT-4o."
  },
  {
    icon: KeyRound,
    title: "Offline-First Signed Keys",
    desc: "Cryptographic license verification unlocks your plan and credits locally in milliseconds—works seamlessly online or offline."
  },
  {
    icon: Sparkles,
    title: "Clean, Direct Answers",
    desc: "No cluttered sub-headings or filler. Plain spoken sentences in a scrollable downward reel with arrow-key navigation."
  },
  {
    icon: Wifi,
    title: "Hotspot-Resilient Networking",
    desc: "Built-in network fallback and connection pre-warming keep latency low even on unstable mobile hotspots."
  }
];

const SHORTCUTS = [
  { key: "Enter / Ctrl+Enter", desc: "Generate AI answer immediately" },
  { key: "Ctrl + Shift + Enter", desc: "Capture screenshot & send to AI Vision" },
  { key: "A", desc: "Toggle Auto-Answer ON / OFF" },
  { key: "P", desc: "Pause or resume Auto-Answer" },
  { key: "C", desc: "Clear live transcript & current answer" },
  { key: "Ctrl + Alt + E", desc: "Focus Mode (lock cursor inside Assistant)" },
  { key: "Ctrl + Alt + T", desc: "Hover / Click-Through mode" }
];

const COMPARISON = [
  {
    feature: "Screen-share invisibility",
    etelly: "Completely hidden from screen sharing and call recordings on Zoom, Meet, and Teams",
    others: "Visible whenever you share your full screen or browser window"
  },
  {
    feature: "Audio capture",
    etelly: "Captures speaker output directly without ever touching your microphone",
    others: "Competes with your call microphone or requires awkward audio routing"
  },
  {
    feature: "Idle credit protection",
    etelly: "Automatically pauses live listening after 2 minutes without speech",
    others: "Keeps running in silence and draining credits if left open"
  },
  {
    feature: "Hotspot reliability",
    etelly: "Automatic network fallback and pre-warmed connections for low latency",
    others: "Drops connections on unstable mobile hotspots"
  },
  {
    feature: "License activation",
    etelly: "Instant local key verification with zero login delays",
    others: "Requires constant server round-trips just to launch"
  }
];

const AI_MODELS = [
  {
    badge: "Default • Fastest",
    name: "GPT-4o mini",
    desc: "Sub-second real-time token streaming engineered for crisp behavioral, resume, and rapid follow-up interview questions."
  },
  {
    badge: "Deep Reasoning & Vision",
    name: "GPT-4o",
    desc: "Powers Screenshot Vision (Ctrl+Shift+Enter), Domain & System Design mode, and on-demand More Detail expansions."
  },
  {
    badge: "Fast Alternative",
    name: "Gemini 2.5 Flash",
    desc: "Switch in one click on both the Desktop Assistant and standalone Chrome Side Panel for clean, concise answers."
  }
];

const PRIVACY_PILLARS = [
  {
    icon: Lock,
    title: "Private On-Device Storage",
    desc: "Your CV, notes, Q&A history, and license stay encrypted on your own Windows PC—never uploaded to a third-party profile."
  },
  {
    icon: Headphones,
    title: "Zero Audio Saved to Disk",
    desc: "Live speaker audio is processed in memory for instant transcription and discarded immediately—no recordings stored."
  },
  {
    icon: Zap,
    title: "Instant Offline Unlock",
    desc: "No bloated account portal required to launch. Paste your signed license key once and your credits unlock locally in milliseconds."
  }
];

const PLANS = [
  {
    name: "Starter Pass",
    price: "₦15,000",
    credits: "15,000 Credits",
    capacity: "~15–20 full interviews",
    featured: false,
    items: ["Speaker-only live transcription", "Auto-Answer & Phone Remote", "30-day offline signed key"]
  },
  {
    name: "Standard Pass",
    price: "₦25,000",
    credits: "25,000 Credits",
    capacity: "~30–40 interviews + coding",
    featured: true,
    items: ["Everything in Starter", "GPT-4o Deep Reasoning & Detail", "Screenshot vision analysis"]
  },
  {
    name: "Pro Pass",
    price: "₦45,000",
    credits: "50,000 Credits",
    capacity: "~65–80 interviews + priority",
    featured: false,
    items: ["Unlimited STT within credits", "Priority GPT-4o & Gemini", "Multi-session CV memory"]
  }
];

const FAQS = [
  {
    q: "Is EtellyAI visible when I share my screen on Zoom, Google Meet, or Teams?",
    a: "No. The EtellyAI Windows desktop app uses native Windows screen-capture protection, so it remains completely invisible to screen-sharing and recording apps while staying crisp and readable on your monitor."
  },
  {
    q: "Does it interfere with my microphone during a call?",
    a: "No. EtellyAI runs in Speaker-Only Mode by default, capturing only your computer's audio output (the interviewer's voice) without touching or sharing your microphone."
  },
  {
    q: "What happens if I forget to stop a session?",
    a: "EtellyAI monitors live audio and transcript activity and automatically pauses live listening after 2 minutes without speech or audio—protecting your credits from ever draining while idle."
  },
  {
    q: "How do the Windows Desktop App and Chrome Extension differ?",
    a: "They are 100% independent. Use the Windows Desktop App for full screen-share invisibility, speaker-only audio, screenshot vision, and Phone Remote. Use the standalone Chrome Extension when you want a lightweight Side Panel directly inside Chrome."
  },
  {
    q: "How is my CV and interview history stored?",
    a: "Everything stays strictly on your local Windows machine in encrypted local storage. Your resume is only used as context when you request an answer."
  },
  {
    q: "How do credit passes and license keys work?",
    a: "There are no recurring subscriptions. Pick a prepaid credit pass (1 Credit = 1,000 output tokens), paste your signed license key into Settings, and your balance unlocks instantly—even offline."
  }
];

export default function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [customPlanCredits, setCustomPlanCredits] = useState<string>("5000");

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Shared top navigation across all pages */}
      <SiteHeader />

      <main className="flex-1">
        {/* 1. ETELLY INTERACTIVE HERO */}
        <EtellyHero />

        {/* 1B. PRODUCT HUD SHOWCASE + METRICS + PLATFORMS */}
        <section className="bg-surface pt-10 pb-16">
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="my-6 sm:my-10">
              <HeroShowcaseSlider />
            </div>

            {/* Key Metrics Strip */}
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-[8px] border border-line bg-surface-2/70 px-5 py-4 text-center sm:text-left"
                >
                  <div className="text-2xl font-semibold tracking-tight text-ink">{m.value}</div>
                  <div className="mt-0.5 text-caption text-ink-2">{m.label}</div>
                </div>
              ))}
            </div>

            {/* Video Conferencing & Coding Platform Icons Strip */}
            <PlatformCompatibilityStrip />
          </div>
        </section>

        {/* CROSSED DIAGONAL CAPABILITIES MARQUEE */}
        <TaskMarquee />

        {/* 2. HOW IT WORKS */}
        <section
          id="how-it-works"
          className="relative overflow-hidden bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <FloatingSectionIcons variant={0} />
          <div className="relative z-10 mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">How EtellyAI Works</p>
              <h2 className="text-h2 text-ink text-balance">From question to answer in seconds.</h2>
              <p className="mt-4 text-body text-ink-2">
                Set up once in under a minute. EtellyAI handles audio capture, transcription, and streaming answers automatically.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {STEPS.map((s) => (
                <Card key={s.step}>
                  <CardHeader>
                    <span className="text-eyebrow uppercase text-brand-ink">{s.step}</span>
                    <CardTitle className="pt-1">{s.title}</CardTitle>
                    <CardDescription className="pt-1.5 leading-relaxed">{s.desc}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 3. REAL-WORLD USE CASES */}
        <section
          id="modes"
          className="relative overflow-hidden bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <FloatingSectionIcons variant={1} />
          <div className="relative z-10 mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Use Cases</p>
              <h2 className="text-h2 text-ink text-balance">From first application to final offer.</h2>
              <p className="mt-4 text-body text-ink-2">
                See how candidates use CV Foundry, AI Simulation, Desktop Assistant, Chrome Side Panel, and Phone Remote across every stage of hiring.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <Card key={m.title}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                          <Icon className="h-5 w-5" />
                        </div>
                        <Badge>{m.tag}</Badge>
                      </div>
                      <CardTitle>{m.title}</CardTitle>
                      <CardDescription className="pt-1.5 leading-relaxed">{m.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4A. STANDALONE SECTION — BROWSER WEB REMOTE (PHONE + LAPTOP) */}
        <section
          id="ecosystem"
          className="bg-surface-2 py-14 lg:py-24"
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="relative overflow-visible rounded-[8px] border border-line bg-surface shadow-2 grid lg:grid-cols-12 lg:min-h-[430px]">
              {/* Left: Clear, concise explanation */}
              <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center space-y-5">
                <div className="inline-flex items-center gap-2 text-eyebrow uppercase text-brand-ink">
                  <Smartphone className="h-4 w-4 text-brand" />
                  <span>Browser Web Remote</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-ink text-balance">
                  Control your Desktop Assistant silently from your phone.
                </h2>
                <p className="text-body text-ink-2 leading-relaxed">
                  Scan the local Wi-Fi QR code from your Desktop Assistant to open the Etelly Web Remote right in Safari or Chrome—no app download required.
                </p>
                <ul className="space-y-2.5 text-caption text-ink-2">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Trigger <strong className="text-ink">Answer Now</strong>, <strong className="text-ink">Auto</strong>, <strong className="text-ink">More Detail</strong>, or <strong className="text-ink">Screenshot</strong> without touching your laptop keyboard.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Read live streamed answers directly on your phone screen during calls.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Runs strictly over your private local Wi-Fi network with token-protected pairing.</span>
                  </li>
                </ul>
              </div>

              {/* Right: Floating 3D Phone overlay (z-30) — does not stretch section height */}
              <div className="lg:col-span-7 relative border-t lg:border-t-0 lg:border-l border-line">
                <PhoneWebRemoteMockup />
              </div>
            </div>
          </div>
        </section>

        {/* 4B. STANDALONE SECTION — INDEPENDENT CHROME EXTENSION */}
        <section
          id="chrome-extension"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="overflow-hidden rounded-[8px] border border-line bg-surface-2/60 shadow-1 grid lg:grid-cols-12">
              {/* Left: Full-bleed Standalone Chrome Side Panel preview */}
              <div className="lg:col-span-7 order-2 lg:order-1 border-t lg:border-t-0 lg:border-r border-line min-h-[440px]">
                <ChromeExtensionMockup />
              </div>

              {/* Right: Clear, concise explanation */}
              <div className="lg:col-span-5 order-1 lg:order-2 p-8 sm:p-10 flex flex-col justify-center space-y-5 bg-surface">
                <div className="inline-flex items-center gap-2 text-eyebrow uppercase text-brand-ink">
                  <Chrome className="h-4 w-4 text-brand" />
                  <span>Standalone Chrome Extension</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-ink text-balance">
                  100% independent inside Chrome&apos;s Side Panel.
                </h2>
                <p className="text-body text-ink-2 leading-relaxed">
                  Works completely on its own with zero connection required to the Windows desktop app—built for browser-based coding tests and web calls.
                </p>
                <ul className="space-y-2.5 text-caption text-ink-2">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Streams live browser tab audio for <strong className="text-ink">real-time transcription</strong>.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Reads visible problem statements and <strong className="text-ink">online code editors</strong> automatically.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-brand mt-0.5" />
                    <span>Switch between <strong className="text-ink">GPT-4o mini</strong>, <strong className="text-ink">GPT-4o</strong>, and <strong className="text-ink">Gemini 2.5 Flash</strong> in one click.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 5. CORE CAPABILITIES + KEYBOARD CONTROL */}
        <section
          id="features"
          className="relative overflow-hidden bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <FloatingSectionIcons variant={2} />
          <div className="relative z-10 mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Engineered for Focus</p>
              <h2 className="text-h2 text-ink text-balance">Every detail tuned for live calls.</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title}>
                    <CardHeader>
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{f.title}</CardTitle>
                      <CardDescription className="pt-1 leading-relaxed">{f.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>

            {/* Stealth & Keyboard Mastery Bar */}
            <Card className="mt-10 bg-surface-2/60">
              <CardHeader>
                <div className="flex items-center gap-2 text-eyebrow uppercase text-brand-ink">
                  <Keyboard className="h-4 w-4" />
                  Hands-On-Keyboard Speed
                </div>
                <CardTitle className="pt-1">Instant single-key &amp; global shortcuts</CardTitle>
                <CardDescription>
                  Keep your eyes on the interviewer—trigger answers, screenshots, pause, and focus lock without moving your mouse.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {SHORTCUTS.map((s) => (
                    <div
                      key={s.key}
                      className="flex items-center justify-between gap-3 rounded-[8px] border border-line bg-surface px-3.5 py-2.5"
                    >
                      <span className="text-xs text-ink-2">{s.desc}</span>
                      <kbd className="shrink-0 rounded-[8px] border border-line bg-surface-2 px-2 py-1 font-mono text-[11px] font-semibold text-ink">
                        {s.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 6. MULTI-MODEL AI ENGINE (Model Name + Provider Logo Only) */}
        <section
          id="models"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">AI Engine</p>
              <h2 className="text-h2 text-ink text-balance">Pick the right model for every question.</h2>
            </div>

            <SupportedModelsGrid />
          </div>
        </section>

        {/* 7. COMPARISON: WHY ETELLYAI */}
        <section
          id="compare"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Why EtellyAI</p>
              <h2 className="text-h2 text-ink text-balance">Built native for Windows, not stitched in a tab.</h2>
            </div>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-surface-2">
                      <th className="px-5 py-3.5 text-eyebrow uppercase text-ink-3">Capability</th>
                      <th className="px-5 py-3.5 text-eyebrow uppercase text-brand-ink">EtellyAI Desktop Assistant</th>
                      <th className="px-5 py-3.5 text-eyebrow uppercase text-ink-3">Typical Browser Tools</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-caption">
                    {COMPARISON.map((row) => (
                      <tr key={row.feature} className="hover:bg-surface-2/50 transition-colors">
                        <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap">{row.feature}</td>
                        <td className="px-5 py-4 text-ink">
                          <span className="inline-flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 text-brand shrink-0" />
                            <span>{row.etelly}</span>
                          </span>
                        </td>
                        <td className="px-5 py-4 text-ink-3">{row.others}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </section>

        {/* 8. PRIVACY & LOCAL-FIRST ARCHITECTURE */}
        <section
          id="privacy"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Privacy &amp; Security</p>
              <h2 className="text-h2 text-ink text-balance">Your data stays on your machine.</h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {PRIVACY_PILLARS.map((p) => {
                const Icon = p.icon;
                return (
                  <Card key={p.title}>
                    <CardHeader>
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{p.title}</CardTitle>
                      <CardDescription className="pt-1.5 leading-relaxed">{p.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8B. AI INTERVIEW SIMULATION SECTION */}
        <section
          id="simulation"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-2 items-center">
              <div className="space-y-5">
                <p className="text-eyebrow uppercase text-brand-ink">AI Interview Simulation</p>
                <h2 className="text-h2 text-ink text-balance">Practice the exact interview before you walk in.</h2>
                <p className="text-body text-ink-2 leading-relaxed">
                  Rehearse realistic voice and video mock interviews powered by your tailored CV and target job description. Switch between Behavioral (STAR), Technical, and Mixed Hiring Manager rounds at Junior, Mid, or Senior level.
                </p>
                <ul className="space-y-2.5 text-caption text-ink-2">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>Natural voice conversation with instant barge-in and optional self-view camera</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>0–100 Post-Interview Scorecard across Communication, Technical Depth, and Confidence</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>Question-by-question comparison of what you said vs. a stronger answer</span>
                  </li>
                </ul>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link href="/simulation">
                    <Button size="default">
                      <Headphones className="h-4 w-4" />
                      Learn About Simulation
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button variant="secondary" size="default">
                      <KeyRound className="h-4 w-4 text-brand" />
                      Try for Free
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="flex items-center justify-center">
                <img
                  src="/images/simulation-illustration.jpg"
                  alt="Candidate practicing a voice mock interview with EtellyAI Simulation"
                  className="w-full max-w-[480px] h-auto object-contain"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 8C. CV FOUNDRY SECTION */}
        <section
          id="cv-foundry"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-2 items-center">
              <div className="order-2 lg:order-1 flex items-center justify-center">
                <img
                  src="/images/cv-foundry-illustration.svg"
                  alt="Tailor your CV to every job description with CV Foundry"
                  className="w-full max-w-[480px] h-auto object-contain"
                />
              </div>

              <div className="order-1 lg:order-2 space-y-5">
                <p className="text-eyebrow uppercase text-brand-ink">CV Foundry · ATS Optimizer</p>
                <h2 className="text-h2 text-ink text-balance">Tailor your CV to every job description in seconds.</h2>
                <p className="text-body text-ink-2 leading-relaxed">
                  Upload your base CV once for free, paste any job description, and let CV Foundry rewrite your impact bullets, surface missing ATS keywords, and export clean recruiter-ready PDFs.
                </p>
                <ul className="space-y-2.5 text-caption text-ink-2">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>Free Master CV ingestion with honest, zero-fabrication impact bullet rewrites</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>Instant before/after ATS Match Score and missing keyword diagnostics</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    <span>Automatically syncs into AI Simulation, your Desktop Assistant, and Chrome Extension</span>
                  </li>
                </ul>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link href="/cv-foundry">
                    <Button size="default">
                      <FileText className="h-4 w-4" />
                      Learn About CV Foundry
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button variant="secondary" size="default">
                      <KeyRound className="h-4 w-4 text-brand" />
                      Try for Free
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 9. PRICING */}
        <section
          id="pricing"
          className="relative overflow-hidden bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <FloatingSectionIcons variant={3} />
          <div className="relative z-10 mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Pricing</p>
              <h2 className="text-h2 text-ink text-balance">Simple passes. No subscriptions.</h2>
              <p className="mt-4 text-body text-ink-2">
                Every pass generates a signed offline-verifiable license key that unlocks your credits instantly.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {PLANS.map((p) => (
                <Card
                  key={p.name}
                  className={p.featured ? "bg-surface-3 text-white border-ink shadow-2" : undefined}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-eyebrow uppercase ${p.featured ? "text-zinc-400" : "text-ink-3"}`}>{p.name}</span>
                      {p.featured && (
                        <span className="inline-flex items-center rounded-[8px] bg-white px-2.5 py-0.5 text-xs font-semibold text-ink">
                          Popular
                        </span>
                      )}
                    </div>
                    <div className={`pt-2 text-3xl font-semibold tracking-tight ${p.featured ? "text-white" : "text-ink"}`}>{p.price}</div>
                    <div className={`text-caption font-semibold ${p.featured ? "text-zinc-200" : "text-ink"}`}>{p.credits}</div>
                    <div className={`text-xs ${p.featured ? "text-zinc-400" : "text-ink-3"}`}>{p.capacity}</div>
                  </CardHeader>
                  <CardContent>
                    <ul className={`space-y-2.5 text-caption ${p.featured ? "text-zinc-300" : "text-ink-2"}`}>
                      {p.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className={`mt-0.5 h-4 w-4 shrink-0 ${p.featured ? "text-white" : "text-ink"}`} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* PLAN NEVER EXPIRES IMAGE CARD + CUSTOM CREDITS CALCULATOR */}
            <div className="mt-8 grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-5 overflow-hidden border-line bg-surface flex flex-col justify-between">
                <div className="bg-surface-2/80 border-b border-line p-6 flex items-center justify-center">
                  <img
                    src="/images/dashboard-hero-monoline.svg"
                    alt="EtellyAI credit plans never expire"
                    loading="lazy"
                    className="h-36 w-auto object-contain"
                  />
                </div>
                <CardContent className="p-6 space-y-2">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Plan Never Expires
                  </span>
                  <h3 className="text-lg font-semibold text-ink">
                    Pay once. Keep your credits forever.
                  </h3>
                  <p className="text-caption text-ink-2">
                    No monthly billing and no expiration dates. Your credits stay in your unified wallet until you use them across Desktop Assistant, Chrome Extension, CV Builder, and Mera.
                  </p>
                </CardContent>
              </Card>

              <Card className="lg:col-span-7 border-line bg-surface flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-ink">Customize Your Credits</CardTitle>
                      <CardDescription className="pt-1">
                        Top up the exact amount you need — starting from 5,000 credits for ₦5,000 (₦1 per credit).
                      </CardDescription>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-brand-tint px-3 py-1 text-xs font-semibold text-brand-ink shrink-0">
                      Min 5,000 cr
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    const parsed = Math.max(5000, Math.round(Number(customPlanCredits) || 5000));
                    return (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                          <div>
                            <label className="block text-xs font-semibold text-ink-2 mb-1">
                              Credits (min 5,000)
                            </label>
                            <input
                              type="number"
                              min={5000}
                              max={500000}
                              step={1000}
                              value={customPlanCredits}
                              onChange={(e) => setCustomPlanCredits(e.target.value)}
                              className="w-full h-11 rounded-[8px] border border-line bg-surface-2 px-3.5 text-base font-bold text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
                            />
                          </div>
                          <div className="rounded-[8px] border border-line bg-surface-2 px-4 py-2.5 h-11 flex items-center justify-between sm:mt-5">
                            <span className="text-xs font-medium text-ink-3">You Pay</span>
                            <span className="text-lg font-bold text-ink">
                              ₦{parsed.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {[5000, 10000, 15000, 25000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setCustomPlanCredits(String(preset))}
                              className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                                parsed === preset
                                  ? "bg-ink text-white border-ink"
                                  : "bg-surface-2 text-ink-2 border-line hover:text-ink"
                              }`}
                            >
                              {preset.toLocaleString()} cr · ₦{preset.toLocaleString()}
                            </button>
                          ))}
                        </div>

                        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <span className="text-xs text-ink-3">
                            Instant Paystack checkout · Plan never expires
                          </span>
                          <a href="/dashboard" className="shrink-0">
                            <Button size="default">
                              <KeyRound className="h-4 w-4" />
                              Buy {parsed.toLocaleString()} Credits (₦{parsed.toLocaleString()})
                            </Button>
                          </a>
                        </div>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[8px] border border-brand/30 bg-brand-tint px-6 py-5">
              <div className="flex items-start gap-3.5 text-center sm:text-left">
                <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-brand-strong text-white mt-0.5">
                  <WhatsAppIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Start Free — 1,500 Credits Included on Signup</p>
                  <p className="text-caption text-ink-2">
                    Create your account with Google to receive 1,500 free trial credits and your copyable License Key instantly, then top up anytime with Paystack.
                  </p>
                </div>
              </div>
              <a href="/dashboard" className="shrink-0">
                <Button size="default">
                  <KeyRound className="h-4 w-4" />
                  Try for Free
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* 10. FAQ ACCORDION */}
        <section
          id="faq"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">FAQ</p>
              <h2 className="text-h2 text-ink text-balance">Common questions, direct answers.</h2>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-[8px] border border-line bg-surface transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink cursor-pointer"
                    >
                      <span className="text-[15px]">{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-ink-3 transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-caption text-ink-2 leading-relaxed border-t border-line/60 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. CONTAINED DARK FINAL CTA */}
        <section className="bg-surface py-12">
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="rounded-[8px] bg-surface-3 px-8 py-14 text-center text-white shadow-2 border border-white/10">
              <p className="text-eyebrow uppercase text-zinc-400 mb-3">EtellyAI</p>
              <h2 className="text-h2 text-white text-balance">Walk into your next interview prepared.</h2>
              <p className="mt-4 mx-auto max-w-[50ch] text-body text-zinc-300">
                Desktop Assistant, speaker-only live transcription, Phone Web Remote, and standalone Chrome Side Panel.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <Download className="h-4 w-4" />
                    Download for Windows (.exe)
                  </Button>
                </a>
                <a href="/dashboard">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    <KeyRound className="h-4 w-4 text-white" />
                    Try for Free
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean 4-column Footer */}
      <footer className="border-t border-line bg-surface-2">
        <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
          <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <BrandMark />
                <span className="text-base font-semibold tracking-tight text-ink">EtellyAI</span>
              </Link>
              <p className="mt-4 max-w-[38ch] text-caption text-ink-2">
                Stealth Windows desktop copilot, Phone Web Remote, and standalone Chrome extension built for live technical interviews.
              </p>
            </div>

            <nav aria-label="Platform">
              <h2 className="text-eyebrow uppercase text-ink-3">Product</h2>
              <ul className="mt-4 space-y-2.5 text-caption text-ink-2">
                <li><a href="#how-it-works" className="hover:text-ink transition-colors">How it works</a></li>
                <li><a href="#modes" className="hover:text-ink transition-colors">Interview Modes</a></li>
                <li><a href="#ecosystem" className="hover:text-ink transition-colors">Desktop &amp; Chrome</a></li>
                <li><a href="#features" className="hover:text-ink transition-colors">Features</a></li>
              </ul>
            </nav>

            <nav aria-label="Get Started">
              <h2 className="text-eyebrow uppercase text-ink-3">Get Started</h2>
              <ul className="mt-4 space-y-2.5 text-caption text-ink-2">
                <li><a href="#pricing" className="hover:text-ink transition-colors">Pricing</a></li>
                <li><a href="#faq" className="hover:text-ink transition-colors">FAQ</a></li>
              </ul>
            </nav>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 border-t border-line py-6 sm:flex-row sm:items-center text-caption text-ink-3">
            <p>&copy; {new Date().getFullYear()} EtellyAI. All rights reserved.</p>
            <p>Desktop Assistant &bull; Phone Remote &bull; Chrome Extension</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
