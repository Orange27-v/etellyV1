import Link from "next/link";
import {
  ArrowRight,
  Chrome,
  Code2,
  Cpu,
  FileText,
  KeyRound,
  Keyboard,
  Mic,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { ChromeExtensionMockup } from "@/components/etelly-ui-mockups";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const IMPORTANCE_PILLARS = [
  {
    icon: Chrome,
    title: "Lives Right Inside Chrome's Side Panel",
    desc: "Dock EtellyAI beside Google Meet, coding portals, or assessment tabs without switching windows or installing desktop software.",
  },
  {
    icon: Code2,
    title: "Reads Page & Highlighted Context",
    desc: "Highlight any prompt, coding problem, or technical question on the page and press Alt+Shift+E to get an immediate structured answer.",
  },
  {
    icon: Wallet,
    title: "One Key, One Shared Credit Pool",
    desc: "Paste your EtellyAI License Key once in the extension to link it to your unified account—credits and CV Foundry resumes stay synced automatically.",
  },
];

const CAPABILITIES = [
  {
    icon: Mic,
    title: "Live Tab Audio & Speech Capture",
    desc: "Click Listen to transcribe browser-based interviews and meetings in real time, with automatic speech fallback when networks are restrictive.",
  },
  {
    icon: Cpu,
    title: "Full 16-Model Selector",
    desc: "Choose from the exact same 16 frontier AI models available on the Desktop Assistant, dynamically synced from your EtellyAI account.",
  },
  {
    icon: Zap,
    title: "Auto-Answer & Instant Detail Expansion",
    desc: "Toggle Auto mode to answer spoken questions automatically after a pause, or hit Detail to expand any answer into deeper bullets and code.",
  },
  {
    icon: FileText,
    title: "Synced CV Foundry Personalization",
    desc: "Your active resume from CV Foundry automatically shapes answers inside Chrome so responses sound authentically like your real career.",
  },
  {
    icon: Keyboard,
    title: "Right-Click & Shortcut Triggers",
    desc: "Use Alt+Shift+E or right-click highlighted text on any webpage to send it straight into the side panel for instant analysis.",
  },
  {
    icon: ShieldCheck,
    title: "Clean, Zero-Secret Architecture",
    desc: "No third-party keys ever stored in your browser. Every request authenticates cleanly with your linked EtellyAI account and updates your live balance.",
  },
];

const SETUP_STEPS = [
  {
    step: "01",
    title: "Create Your Free Account",
    desc: "Click Try for Free to sign in with Google and receive 1,500 free trial credits plus your copyable License Key.",
  },
  {
    step: "02",
    title: "Open the Chrome Side Panel",
    desc: "Pin the EtellyAI extension in Chrome and click the toolbar icon (or press Alt+Shift+E) to open the side panel beside any tab.",
  },
  {
    step: "03",
    title: "Paste Your License Key Once",
    desc: "Enter your EtellyAI key in the extension's connect screen. Your credit balance, 16 AI models, and CV sync immediately.",
  },
  {
    step: "04",
    title: "Listen, Highlight, or Ask",
    desc: "Use Listen during browser video calls, highlight technical prompts on any tab, or type follow-up questions directly in the panel.",
  },
];

export default function ChromeExtensionAppPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteHeader />

      <main>
        {/* 1. HERO SECTION */}
        <section
          className="bg-surface border-b border-line"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-2 items-center">
              <div className="space-y-5">
                <p className="text-eyebrow uppercase text-brand-ink">Chrome Side Panel Extension</p>
                <h1 className="text-h2 text-ink text-balance">
                  Your browser-native copilot for online interviews &amp; assessments.
                </h1>
                <p className="text-body text-ink-2 max-w-[54ch]">
                  Dock EtellyAI right beside Google Meet, coding assessments, or research tabs. Capture live audio, analyze highlighted prompts, and share the exact same unified wallet and CV as your desktop app.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link href="/dashboard">
                    <Button size="lg">
                      <KeyRound className="h-4 w-4" />
                      Try for Free &amp; Get Key
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/apps/desktop">
                    <Button variant="secondary" size="lg">
                      See Desktop Assistant
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Live Extension UI Showcase */}
              <div className="rounded-[8px] border border-line bg-surface-2 p-4 sm:p-6 shadow-2">
                <ChromeExtensionMockup />
              </div>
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
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Why Use the Extension</p>
              <h2 className="text-h2 text-ink text-balance">
                Fast, lightweight assistance on any Chrome device.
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

        {/* 3. CAPABILITIES */}
        <section
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Extension Capabilities</p>
              <h2 className="text-h2 text-ink text-balance">Built for browser interviews, coding tests &amp; study.</h2>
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
              <h2 className="text-h2 text-ink text-balance">Link your key once and stay synced everywhere.</h2>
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
              <p className="text-eyebrow uppercase text-hl mb-3">Chrome Extension</p>
              <h2 className="text-h2 text-white text-balance">
                Get your free account and copyable License Key in seconds.
              </h2>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/dashboard">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <Sparkles className="h-4 w-4" />
                    Try for Free
                  </Button>
                </Link>
                <Link href="/apps/phone-remote">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    See Phone Web Remote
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
