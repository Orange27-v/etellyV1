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
import { BrandMark } from "@/components/brand-mark";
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

const PLATFORMS = ["Zoom", "Google Meet", "Microsoft Teams", "HackerRank", "LeetCode", "CodeSignal", "Mercor"];

const METRICS = [
  { value: "300ms", label: "Deepgram Nova-3 endpointing" },
  { value: "100%", label: "Hidden from Windows screen capture" },
  { value: "2 min", label: "Idle auto-stop credit protection" },
  { value: "Offline", label: "Instant ECDSA license verification" }
];

const STEPS = [
  {
    step: "01",
    title: "Upload CV & pick your model",
    desc: "Drop your PDF, DOCX, TXT, or Markdown resume once and choose GPT-4o mini, GPT-4o, or Gemini. EtellyAI stores your context locally in SQLite."
  },
  {
    step: "02",
    title: "Speaker-only live listening",
    desc: "WASAPI loopback captures your computer speaker directly into Deepgram Nova-3 without touching your mic—auto-stopping after 2 minutes of silence."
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
    tag: "Behavioral & Resume",
    title: "Resume Deep-Dive",
    desc: "Speaks naturally in first person using your real projects, metrics, and work history from your uploaded CV—no robotic scripts or third-person phrasing."
  },
  {
    icon: Code2,
    tag: "Technical & DSA",
    title: "Code Review & Debugging",
    desc: "Press Ctrl+Shift+Enter to send coding screens to GPT-4o Vision, or use the Chrome Extension to read Monaco, CodeMirror, and Ace editors directly."
  },
  {
    icon: ShieldCheck,
    tag: "AI Evaluation",
    title: "RLHF & Rubric Critique",
    desc: "Breaks down prompt constraints, factual accuracy, edge cases, and rubric trade-offs into crisp, scannable spoken bullet points."
  },
  {
    icon: Cpu,
    tag: "Architecture",
    title: "Domain & System Design",
    desc: "Automatically escalates to GPT-4o Deep Reasoning (or on-demand More Detail) for high-depth architecture, scaling, and reliability questions."
  }
];

const FEATURES = [
  {
    icon: EyeOff,
    title: "Undetectable Windows HUD",
    desc: "Uses native WDA_EXCLUDEFROMCAPTURE so you see the HUD over any window while Zoom, Meet, and Teams capture nothing."
  },
  {
    icon: Headphones,
    title: "Speaker-Only Nova-3 STT",
    desc: "Zero mic conflict. Captures computer speaker output at 16kHz PCM with 300ms endpointing and 2-minute idle credit protection."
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
    desc: "Built-in DNS-over-HTTPS fallback (1.1.1.1 / 8.8.8.8) and connection pre-warming keep latency low even on mobile hotspots."
  }
];

const SHORTCUTS = [
  { key: "Enter / Ctrl+Enter", desc: "Generate AI answer immediately" },
  { key: "Ctrl + Shift + Enter", desc: "Capture screenshot & send to AI Vision" },
  { key: "A", desc: "Toggle Auto-Answer ON / OFF" },
  { key: "P", desc: "Pause or resume Auto-Answer" },
  { key: "C", desc: "Clear live transcript & current answer" },
  { key: "Ctrl + Alt + E", desc: "Focus Mode (lock cursor inside HUD)" },
  { key: "Ctrl + Alt + T", desc: "Hover / Click-Through mode" }
];

const COMPARISON = [
  {
    feature: "Screen-share invisibility",
    etelly: "OS-level WDA_EXCLUDEFROMCAPTURE (hidden from Zoom, Meet, Teams)",
    others: "Visible whenever you share your full screen or browser window"
  },
  {
    feature: "Audio capture",
    etelly: "Speaker-Only WASAPI loopback — never touches your mic",
    others: "Competes with your call microphone or requires awkward audio routing"
  },
  {
    feature: "Idle credit protection",
    etelly: "Auto-stops Deepgram after 2 minutes without speech",
    others: "Keeps streaming silence and draining minutes if left open"
  },
  {
    feature: "Hotspot reliability",
    etelly: "Built-in DNS-over-HTTPS (1.1.1.1 / 8.8.8.8) + connection pre-warm",
    others: "Drops connections on flaky mobile hotspot DNS"
  },
  {
    feature: "License activation",
    etelly: "Instant offline-first ECDSA key verification",
    others: "Requires constant auth server round-trips to start"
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
    desc: "Switch in one click on both the Windows HUD and standalone Chrome Side Panel for clean, concise answers."
  }
];

const PRIVACY_PILLARS = [
  {
    icon: Lock,
    title: "Local-First SQLite & DPAPI",
    desc: "Your CV, notes, Q&A history, and license vault stay on your own Windows PC encrypted with native DPAPI—never uploaded to a third-party profile."
  },
  {
    icon: Headphones,
    title: "Zero Audio Saved to Disk",
    desc: "WASAPI loopback streams live PCM frames in memory directly to Deepgram Nova-3 and discards them immediately—no recordings stored."
  },
  {
    icon: Zap,
    title: "Instant Offline Unlock",
    desc: "No bloated account portal required to launch. Paste your signed license key once and your credits unlock locally in milliseconds."
  }
];

const PLANS = [
  {
    name: "Free Trial",
    price: "₦0",
    credits: "1,500 Credits",
    capacity: "~1–2 mock sessions",
    featured: false,
    items: ["15-minute live STT cap", "GPT-4o mini live answers", "CV & Notes context"]
  },
  {
    name: "Starter Pass",
    price: "₦15,000",
    credits: "15,000 Credits",
    capacity: "~15–20 full interviews",
    featured: false,
    items: ["Speaker-only Deepgram Nova-3", "Auto-Answer & Phone Remote", "30-day offline signed key"]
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
    a: "No. The EtellyAI Windows desktop app uses native Windows WDA_EXCLUDEFROMCAPTURE protection, so it remains completely invisible to screen-sharing and recording apps while staying crisp and readable on your monitor."
  },
  {
    q: "Does it interfere with my microphone during a call?",
    a: "No. EtellyAI runs in Speaker-Only Mode by default using Windows WASAPI loopback, capturing only your computer's audio output (the interviewer's voice) without touching or sharing your microphone."
  },
  {
    q: "What happens if I forget to stop a session?",
    a: "EtellyAI monitors live audio and transcript activity and automatically ends the Deepgram session after 2 minutes without speech or audio—protecting your credits from ever draining while idle."
  },
  {
    q: "How do the Windows Desktop App and Chrome Extension differ?",
    a: "They are 100% independent. Use the Windows Desktop App for full OS-level screen-share invisibility, WASAPI speaker loopback, screenshot vision, and Phone Remote. Use the standalone Chrome Extension when you want a lightweight Side Panel directly inside Chrome."
  },
  {
    q: "How is my CV and interview history stored?",
    a: "Everything stays strictly on your local Windows machine in encrypted local storage and SQLite (%LOCALAPPDATA%\\EtellyAI). Your resume is only used as context when you request an answer."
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

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Minimal translucent fixed navbar */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[color,background-color,border-color] duration-300 ${
          isScrolled || menuOpen
            ? "bg-surface/85 backdrop-blur-xl border-b border-line"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-15 w-full max-w-[var(--container-content)] items-center justify-between px-6 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="text-base font-semibold tracking-tight text-ink">EtellyAI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8" aria-label="Main">
            <a href="#how-it-works" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              How it works
            </a>
            <a href="#modes" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              Modes
            </a>
            <a href="#ecosystem" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              Apps
            </a>
            <a href="#features" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              Features
            </a>
            <a href="#pricing" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              Plans
            </a>
            <a href="#faq" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm">
                <WhatsAppIcon className="h-3.5 w-3.5 text-brand" />
                Get License
              </Button>
            </a>
            <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
              <Button size="sm">
                <Download className="h-3.5 w-3.5" />
                Download .exe
              </Button>
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="md:hidden -mr-2 rounded-[8px] p-2 text-ink hover:bg-surface-2"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-line bg-surface px-6 py-4 space-y-3">
            <a href="#how-it-works" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">How it works</a>
            <a href="#modes" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">Modes</a>
            <a href="#ecosystem" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">Apps</a>
            <a href="#features" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">Features</a>
            <a href="#pricing" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">Plans</a>
            <a href="#faq" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">FAQ</a>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}>
                <Button variant="secondary" className="w-full" size="sm">
                  <WhatsAppIcon className="h-3.5 w-3.5 text-brand" />
                  Get License
                </Button>
              </a>
              <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe" onClick={() => setMenuOpen(false)}>
                <Button className="w-full" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  Download .exe
                </Button>
              </a>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 1. APPLE-STYLE EDITORIAL HERO */}
        <section className="bg-surface pt-24 pb-12 lg:pt-28 lg:pb-16">
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center">
              <p className="text-eyebrow uppercase text-brand-ink mb-4">
                Real-Time Stealth Interview Copilot
              </p>
              <h1 className="text-display text-ink text-balance">
                Clear answers. Invisible on screen.
              </h1>
              <p className="mt-5 mx-auto max-w-[54ch] text-body text-ink-2">
                EtellyAI listens to your computer speaker with Deepgram Nova-3, streams concise first-person answers tailored to your CV, and stays completely hidden from screen capture.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                  <Button size="lg">
                    <Download className="h-4 w-4" />
                    Download for Windows (.exe)
                  </Button>
                </a>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <Button variant="secondary" size="lg">
                    <WhatsAppIcon className="h-4 w-4 text-brand" />
                    Get License
                  </Button>
                </a>
              </div>
              <p className="mt-3.5 text-xs text-ink-3">
                Windows 10 / 11 (64-bit) &bull; Stealth HUD included &bull; Free Trial built in
              </p>
            </div>

            {/* Hero Studio Product Showcase Image */}
            <div className="mt-14 overflow-hidden rounded-[8px] border border-line bg-surface-2 shadow-2">
              <img
                src="/images/hero-hud.jpg"
                alt="EtellyAI Windows Stealth HUD floating cleanly over a live video interview"
                className="w-full h-auto block object-cover"
              />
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

            {/* Minimalist Platform Compatibility Strip */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-caption font-medium text-ink-3">
              <span className="text-eyebrow uppercase text-ink-3/80">Works seamlessly with</span>
              {PLATFORMS.map((p) => (
                <span key={p} className="text-ink-2 font-semibold">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 2. HOW IT WORKS */}
        <section
          id="how-it-works"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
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

        {/* 3. INTERVIEW & ASSESSMENT MODES */}
        <section
          id="modes"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Built-In Prompt Profiles</p>
              <h2 className="text-h2 text-ink text-balance">Tailored to every round of the interview.</h2>
              <p className="mt-4 text-body text-ink-2">
                Switch modes in one click—from resume storytelling and live coding to RLHF rubrics and system design.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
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

        {/* 4. APPLE-STYLE 2-TILE PRODUCT ECOSYSTEM SHOWCASE */}
        <section
          id="ecosystem"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Ecosystem</p>
              <h2 className="text-h2 text-ink text-balance">Desktop, Phone Remote, and Chrome.</h2>
              <p className="mt-4 text-body text-ink-2">
                Control your Windows HUD silently from your phone, or run the standalone Chrome Side Panel on any coding tab.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Tile 1: Dark contained showcase — Phone Web Remote */}
              <div className="overflow-hidden rounded-[8px] border border-line bg-surface-3 text-white shadow-2 flex flex-col justify-between">
                <div className="p-8 pb-6 space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-eyebrow uppercase text-brand">
                    <Smartphone className="h-3.5 w-3.5" />
                    Phone Web Remote
                  </div>
                  <h3 className="text-2xl font-semibold tracking-tight">Control silently from your desk.</h3>
                  <p className="text-caption text-zinc-300 max-w-[44ch]">
                    Scan the QR code over local Wi-Fi to trigger Answer, toggle Auto or Pause, and request More Detail with large full-width buttons.
                  </p>
                </div>
                <div className="px-6 pb-6">
                  <img
                    src="/images/phone-remote.jpg"
                    alt="EtellyAI Phone Web Remote beside a laptop"
                    className="w-full h-64 object-cover rounded-[8px] border border-white/10"
                  />
                </div>
              </div>

              {/* Tile 2: Light showcase — Standalone Chrome Extension */}
              <div className="overflow-hidden rounded-[8px] border border-line bg-surface text-ink shadow-1 flex flex-col justify-between">
                <div className="p-8 pb-6 space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-eyebrow uppercase text-brand-ink">
                    <Chrome className="h-3.5 w-3.5" />
                    Standalone Chrome Extension
                  </div>
                  <h3 className="text-2xl font-semibold tracking-tight">100% independent in your browser.</h3>
                  <p className="text-caption text-ink-2 max-w-[44ch]">
                    Minimalist Manifest V3 Side Panel that captures live tab audio via Deepgram Nova-3, reads Monaco/CodeMirror editors, and streams answers directly.
                  </p>
                </div>
                <div className="px-6 pb-6">
                  <div className="h-64 rounded-[8px] border border-line bg-[#111216] p-3.5 text-white grid grid-cols-12 gap-3 overflow-hidden">
                    <div className="col-span-7 rounded-[8px] border border-white/10 bg-[#18191f] p-3 font-mono text-[11px] text-zinc-300 space-y-1.5">
                      <div className="flex items-center gap-1.5 pb-1.5 border-b border-white/10 text-[10px] text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-zinc-600" />
                        <span className="h-2 w-2 rounded-full bg-zinc-600" />
                        <span>twoSum.ts</span>
                      </div>
                      <p><span className="text-emerald-400">function</span> twoSum(nums, target) {"{"}</p>
                      <p className="pl-3 text-zinc-400">const seen = new Map();</p>
                      <p className="pl-3 text-zinc-400">for (let i = 0; i &lt; nums.length; i++) {"{"}</p>
                      <p className="pl-6 text-zinc-300">const diff = target - nums[i];</p>
                      <p className="pl-6 text-zinc-300">if (seen.has(diff)) return [seen.get(diff), i];</p>
                      <p className="pl-3 text-zinc-400">{"}"}</p>
                      <p>{"}"}</p>
                    </div>
                    <div className="col-span-5 rounded-[8px] border border-white/10 bg-[#141416] p-3 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-white">Etelly</span>
                          <span className="inline-flex items-center gap-1 rounded-[8px] bg-brand/20 px-1.5 py-0.5 text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                            Live
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-white leading-snug">
                          Use a single-pass hash map for O(n) time and O(n) space.
                        </p>
                        <ul className="space-y-1 text-[10px] text-zinc-300">
                          <li>– Store each value&apos;s index as you scan.</li>
                          <li>– Check complement before inserting.</li>
                        </ul>
                      </div>
                      <div className="grid grid-cols-3 gap-1 pt-2 border-t border-white/10 text-[10px]">
                        <span className="rounded-[8px] bg-white text-ink font-semibold text-center py-1">Answer</span>
                        <span className="rounded-[8px] bg-brand/15 text-emerald-300 text-center py-1">Auto</span>
                        <span className="rounded-[8px] bg-white/10 text-zinc-300 text-center py-1">Detail</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. CORE CAPABILITIES + KEYBOARD CONTROL */}
        <section
          id="features"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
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

        {/* 6. MULTI-MODEL AI ENGINE */}
        <section
          id="models"
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">AI Engine</p>
              <h2 className="text-h2 text-ink text-balance">Pick the right model for every question.</h2>
              <p className="mt-4 text-body text-ink-2">
                Switch models in one click inside Settings—or let EtellyAI automatically step up to GPT-4o when you hit More Detail or send a screenshot.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {AI_MODELS.map((m) => (
                <Card key={m.name}>
                  <CardHeader>
                    <Badge variant="success" className="w-fit mb-2">{m.badge}</Badge>
                    <CardTitle className="text-xl">{m.name}</CardTitle>
                    <CardDescription className="pt-1.5 leading-relaxed">{m.desc}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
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
                      <th className="px-5 py-3.5 text-eyebrow uppercase text-brand-ink">EtellyAI Windows HUD</th>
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

        {/* 9. CREDIT PLANS */}
        <section
          id="pricing"
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Credit Plans</p>
              <h2 className="text-h2 text-ink text-balance">Simple passes. No subscriptions.</h2>
              <p className="mt-4 text-body text-ink-2">
                Every pass generates a signed offline-verifiable license key that unlocks your credits instantly.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PLANS.map((p) => (
                <Card
                  key={p.name}
                  className={p.featured ? "border-brand shadow-2 ring-1 ring-brand/25" : undefined}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-eyebrow uppercase text-ink-3">{p.name}</span>
                      {p.featured && <Badge variant="success">Popular</Badge>}
                    </div>
                    <div className="pt-2 text-3xl font-semibold tracking-tight text-ink">{p.price}</div>
                    <div className="text-caption font-semibold text-brand-ink">{p.credits}</div>
                    <div className="text-xs text-ink-3">{p.capacity}</div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-caption text-ink-2">
                      {p.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 text-brand shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[8px] border border-brand/30 bg-brand-tint px-6 py-5">
              <div className="flex items-start gap-3.5 text-center sm:text-left">
                <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-brand-strong text-white mt-0.5">
                  <WhatsAppIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">How to Get Your License Key</p>
                  <p className="text-caption text-ink-2">
                    Download EtellyAI, copy your Machine ID from Settings, and request your signed license key on WhatsApp to unlock your credits immediately.
                  </p>
                </div>
              </div>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="shrink-0">
                <Button size="default">
                  <WhatsAppIcon className="h-4 w-4" />
                  Get License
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
              <p className="text-eyebrow uppercase text-brand mb-3">EtellyAI</p>
              <h2 className="text-h2 text-white text-balance">Walk into your next interview prepared.</h2>
              <p className="mt-4 mx-auto max-w-[50ch] text-body text-zinc-300">
                Stealth Windows HUD, speaker-only Deepgram Nova-3, Phone Web Remote, and standalone Chrome Side Panel.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                  <Button size="lg">
                    <Download className="h-4 w-4" />
                    Download for Windows (.exe)
                  </Button>
                </a>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <Button variant="secondary" size="lg">
                    <WhatsAppIcon className="h-4 w-4 text-brand" />
                    Get License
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
                <li><a href="#pricing" className="hover:text-ink transition-colors">Credit Plans</a></li>
                <li><a href="#faq" className="hover:text-ink transition-colors">FAQ</a></li>
              </ul>
            </nav>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 border-t border-line py-6 sm:flex-row sm:items-center text-caption text-ink-3">
            <p>&copy; {new Date().getFullYear()} EtellyAI. All rights reserved.</p>
            <p>Windows Stealth HUD &bull; Phone Remote &bull; Chrome Extension</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
