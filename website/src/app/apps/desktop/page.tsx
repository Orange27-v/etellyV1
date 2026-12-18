import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Cpu,
  Download,
  EyeOff,
  FileText,
  Headphones,
  KeyRound,
  Keyboard,
  Minimize2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { StealthHudMockup } from "@/components/etelly-ui-mockups";
import {
  GoogleMeetIcon,
  SlackIcon,
  TeamsIcon,
  WebexIcon,
  ZoomIcon,
} from "@/components/platform-icons";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const IMPORTANCE_PILLARS = [
  {
    icon: EyeOff,
    title: "Invisible During Screen Sharing",
    desc: "Built for native desktop display protection so your floating Desktop Assistant stays completely invisible to Zoom, Google Meet, Microsoft Teams, Webex, and screen recorders.",
  },
  {
    icon: Headphones,
    title: "Speaker-Only Live Listening",
    desc: "Captures only the interviewer's voice coming through your speakers—never your own mic—so live transcripts stay focused on the exact question being asked.",
  },
  {
    icon: Minimize2,
    title: "One-Click Right-Edge Collapse",
    desc: "Collapse the entire HUD into a sleek, whisper-quiet ETELLY tab tucked flush against the right edge of your screen, and restore it with one click anytime.",
  },
];

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: "Expressive, Human-Sounding Answers",
    desc: "Generates crisp, conversational first-person answers with a lead thesis, scannable bullet points, and a closing cue—never robotic scripts.",
  },
  {
    icon: Cpu,
    title: "16 Frontier AI Models (Low / Mid / High)",
    desc: "Switch directly from the dedicated Models button between fast everyday models and flagship coding & system-design models on the fly.",
  },
  {
    icon: Camera,
    title: "Instant Screen & Code Vision",
    desc: "Press Ctrl+Shift+Enter to capture live coding problems, architecture diagrams, or whiteboard prompts and receive clean working code + complexity.",
  },
  {
    icon: Keyboard,
    title: "Full Keyboard-First Control",
    desc: "Trigger answers (Ctrl+Enter), scroll responses (↑/↓), step through history (←/→), or toggle click-through mode without ever losing focus.",
  },
  {
    icon: FileText,
    title: "Auto-Synced CV Foundry Context",
    desc: "Your Master and tailored resumes from CV Foundry sync straight into the Desktop Assistant so every answer reflects your real projects and metrics.",
  },
  {
    icon: ShieldCheck,
    title: "Unified Credit Wallet & Real-Time Sync",
    desc: "Powered by your central EtellyAI account—credits purchased via Paystack sync live across Desktop, Chrome Extension, and Web.",
  },
];

const SETUP_STEPS = [
  {
    step: "01",
    title: "Download the Desktop App",
    desc: "Grab EtellyAI for Windows 10 & 11 today (macOS Intel & Apple Silicon coming soon) from our Download page.",
  },
  {
    step: "02",
    title: "Sign In & Copy Your Key",
    desc: "Click Try for Free to sign in with Google, claim 1,500 free trial credits, and copy your signed License Key from your dashboard.",
  },
  {
    step: "03",
    title: "Paste Key & Pick Your Mode",
    desc: "Paste your key in Settings once, pick your interview mode (Resume & Talk, Coding & Fix, System Design), and choose your preferred AI model.",
  },
  {
    step: "04",
    title: "Join Any Call & Stay Invisible",
    desc: "Start your session before joining Zoom, Meet, or Teams. Let Auto-Answer listen silently or tap Ctrl+Enter whenever you want a crisp response.",
  },
];

export default function DesktopHudAppPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteHeader />

      <main>
        {/* 1. HERO SECTION */}
        <section
          className="bg-surface border-b border-line"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8 space-y-10">
            <div className="mx-auto max-w-3xl text-center space-y-5">
              <p className="text-eyebrow uppercase text-brand-ink">
                Desktop Assistant · Windows Available · macOS Coming Soon
              </p>
              <h1 className="text-h2 text-ink text-balance">
                Invisible on screen share. Instant in your corner.
              </h1>
              <p className="text-body text-ink-2 mx-auto max-w-[58ch]">
                A native, whisper-quiet Desktop Assistant that floats above every video call, listens only to your interviewer, and delivers structured, human-sounding answers without ever appearing on screen share.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link href="/download">
                  <Button size="lg">
                    <Download className="h-4 w-4" />
                    Download Desktop App
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="secondary" size="lg">
                    <KeyRound className="h-4 w-4 text-brand" />
                    Try for Free
                  </Button>
                </Link>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <ZoomIcon className="h-4 w-4" /> Zoom
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <GoogleMeetIcon className="h-4 w-4" /> Google Meet
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <TeamsIcon className="h-4 w-4" /> Teams
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <WebexIcon className="h-4 w-4" /> Webex
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
                  <SlackIcon className="h-4 w-4" /> Slack
                </span>
              </div>
            </div>

            {/* Real Interactive Desktop Assistant Visual */}
            <div className="mx-auto max-w-5xl">
              <StealthHudMockup />
            </div>
          </div>
        </section>

        {/* 2. WHY IT MATTERS */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Built for Real Interviews</p>
              <h2 className="text-h2 text-ink text-balance">
                Engineered to stay calm, fast, and completely unseen.
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {IMPORTANCE_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title}>
                    <CardHeader>
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{item.title}</CardTitle>
                      <CardDescription className="pt-1.5 leading-relaxed">{item.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. FULL CAPABILITIES */}
        <section
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Desktop Capabilities</p>
              <h2 className="text-h2 text-ink text-balance">Every control you need, right at your fingertips.</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((c) => {
                const Icon = c.icon;
                return (
                  <Card key={c.title}>
                    <CardHeader>
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{c.title}</CardTitle>
                      <CardDescription className="pt-1.5 leading-relaxed">{c.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. HOW TO GET STARTED */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Quick Setup</p>
              <h2 className="text-h2 text-ink text-balance">Up and running in under two minutes.</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {SETUP_STEPS.map((s) => (
                <Card key={s.step}>
                  <CardHeader>
                    <span className="text-eyebrow text-brand-ink mb-2">{s.step}</span>
                    <CardTitle>{s.title}</CardTitle>
                    <CardDescription className="pt-1.5 leading-relaxed">{s.desc}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 5. CONTAINED DARK FINAL CTA */}
        <section className="bg-surface py-12">
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="rounded-[8px] bg-surface-3 px-8 py-14 text-center text-white shadow-2 border border-white/10">
              <p className="text-eyebrow uppercase text-hl mb-3">Desktop Assistant</p>
              <h2 className="text-h2 text-white text-balance">
                Start free with 1,500 credits and download EtellyAI for Desktop.
              </h2>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/download">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <Download className="h-4 w-4" />
                    Go to Downloads
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    Try for Free
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
