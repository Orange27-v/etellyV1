import Link from "next/link";
import {
  ArrowRight,
  Download,
  Eye,
  KeyRound,
  MessageSquare,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PhoneWebRemoteMockup } from "@/components/etelly-ui-mockups";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const IMPORTANCE_PILLARS = [
  {
    icon: Eye,
    title: "Keep Your Cursor & Eyes Natural",
    desc: "Never move your mouse away from your video call or coding editor. Trigger answers, scroll, or expand detail silently from your phone on your desk.",
  },
  {
    icon: QrCode,
    title: "Instant QR Pairing — Zero App Download",
    desc: "Scan the QR code inside your Desktop Assistant with any iPhone or Android camera. It opens directly in your mobile browser with zero app store install.",
  },
  {
    icon: Wifi,
    title: "Private Local Wi-Fi Connection",
    desc: "Communicates directly with your Desktop Assistant over your local network with a fresh session token you can regenerate anytime with one click.",
  },
];

const CAPABILITIES = [
  {
    icon: Zap,
    title: "One-Tap Answer & Detail Triggers",
    desc: "Tap Answer to generate a response from the live transcript, or tap Detail to dive deeper into technical examples and trade-offs.",
  },
  {
    icon: MessageSquare,
    title: "Silent Follow-Up Chat Input",
    desc: "Type quick custom follow-up prompts on your phone without touching your laptop keyboard while your microphone is live.",
  },
  {
    icon: Smartphone,
    title: "Live Transcript & Response Mirror",
    desc: "Read the live incoming question and structured AI response right on your phone screen in crisp, high-contrast mobile typography.",
  },
  {
    icon: RefreshCw,
    title: "Instant Token Regeneration",
    desc: "Hit Regenerate inside the Phone panel on Windows at any time to invalidate old links and generate a brand-new private QR pairing code.",
  },
  {
    icon: ShieldCheck,
    title: "Remote Session & Screen Controls",
    desc: "Start or stop live listening, clear transcripts, trigger screenshot analysis, and step backward or forward through previous answers.",
  },
  {
    icon: Sparkles,
    title: "Included Free With Desktop Assistant",
    desc: "Built straight into EtellyAI for Windows—no separate subscription, no extra setup, and zero additional credit cost to pair your phone.",
  },
];

const SETUP_STEPS = [
  {
    step: "01",
    title: "Open EtellyAI on Windows",
    desc: "Launch your Desktop Assistant and make sure your laptop and phone are connected to the same Wi-Fi network.",
  },
  {
    step: "02",
    title: "Click Phone in the Top Bar",
    desc: "Open the Phone Remote popover in your Desktop Assistant to reveal your live private QR code and pairing link.",
  },
  {
    step: "03",
    title: "Scan With Any Phone Camera",
    desc: "Point your iPhone or Android camera at the QR code—your private mobile remote opens instantly in Safari or Chrome.",
  },
  {
    step: "04",
    title: "Control Everything Silently",
    desc: "Trigger answers, send follow-ups, capture screenshots, and read responses from your phone while keeping full focus on your call.",
  },
];

export default function PhoneRemoteAppPage() {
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
                <p className="text-eyebrow uppercase text-brand-ink">Phone Web Remote</p>
                <h1 className="text-h2 text-ink text-balance">
                  Control your Desktop Assistant silently from your phone.
                </h1>
                <p className="text-body text-ink-2 max-w-[54ch]">
                  Scan a QR code to pair any smartphone with your Desktop Assistant over local Wi-Fi. Trigger answers, read responses, capture screenshots, and send follow-up prompts without moving your laptop mouse.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link href="/dashboard">
                    <Button size="lg">
                      <KeyRound className="h-4 w-4" />
                      Try for Free
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                    <Button variant="secondary" size="lg">
                      <Download className="h-4 w-4" />
                      Download Windows App
                    </Button>
                  </a>
                </div>
              </div>

              {/* Live Phone Web Remote Device Frame Showcase */}
              <div className="flex items-center justify-center rounded-[8px] border border-line bg-surface-2 min-h-[520px] lg:min-h-[580px] overflow-visible shadow-2">
                <PhoneWebRemoteMockup compact />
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
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Why Use Phone Remote</p>
              <h2 className="text-h2 text-ink text-balance">
                Hands-free desktop control that looks completely natural.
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
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Remote Capabilities</p>
              <h2 className="text-h2 text-ink text-balance">Full Desktop Assistant power in the palm of your hand.</h2>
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

        {/* 4. HOW TO PAIR */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Pair in 10 Seconds</p>
              <h2 className="text-h2 text-ink text-balance">Four quick steps from QR scan to live control.</h2>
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
              <p className="text-eyebrow uppercase text-hl mb-3">Phone Web Remote</p>
              <h2 className="text-h2 text-white text-balance">
                Included free inside EtellyAI for Windows.
              </h2>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a href="/downloads/EtellyAI.Windows.exe" download="EtellyAI.exe">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <Download className="h-4 w-4" />
                    Download .exe
                  </Button>
                </a>
                <Link href="/dashboard">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    Try for Free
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
