import Link from "next/link";
import {
  ArrowRight,
  Award,
  Check,
  Download,
  FileText,
  Headphones,
  KeyRound,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Video,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const IMPORTANCE_PILLARS = [
  {
    icon: Target,
    title: "Eliminate First-Question Freeze",
    desc: "Reading notes silently feels easy until a hiring manager asks an unexpected follow-up out loud. Practicing aloud builds real verbal muscle memory before the actual call.",
  },
  {
    icon: TrendingUp,
    title: "Expose Blind Spots Early",
    desc: "Most candidates repeat vague claims without realizing it. Every simulation pinpoints filler, missing metrics, and weak trade-off explanations while you still have time to fix them.",
  },
  {
    icon: Award,
    title: "Walk In Already Calibrated",
    desc: "When your mock interview uses your exact CV and target job description, the real interview feels like a second take—calmer pacing, sharper stories, stronger technical depth.",
  },
];

const BENEFITS = [
  {
    icon: Layers,
    title: "Behavioral, Technical & Mixed Modes",
    desc: "Switch between STAR behavioral rounds, role-specific technical deep dives, or realistic HR + Hiring Manager mixed panels.",
  },
  {
    icon: Sparkles,
    title: "Junior, Mid & Senior Calibration",
    desc: "Question depth, system design rigor, and follow-up scrutiny automatically adapt to the exact seniority level you are targeting.",
  },
  {
    icon: Mic,
    title: "Natural Voice Loop With Barge-In",
    desc: "Speak naturally with live microphone capture. Start talking at any moment to interrupt and respond just like a real conversation.",
  },
  {
    icon: Video,
    title: "Optional Camera Self-View",
    desc: "Turn on your local camera preview to check framing, eye contact, and posture while answering under time pressure.",
  },
  {
    icon: ShieldCheck,
    title: "Structured 0–100 Scorecard",
    desc: "Receive an instant breakdown across Communication, Technical Depth, and Confidence—plus side-by-side stronger sample answers.",
  },
  {
    icon: FileText,
    title: "Connected to CV Foundry & Desktop Assistant",
    desc: "Your tailored CV and target job description flow straight from CV Foundry into Simulation and into your live Windows & Chrome tools.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Select Your CV & Job Description",
    desc: "Pick a tailored resume from CV Foundry (or your Master CV) and paste the role's job description so every question is grounded in your real experience.",
  },
  {
    step: "02",
    title: "Choose Mode & Seniority",
    desc: "Select Behavioral (STAR), Technical, or Mixed interview style and calibrate difficulty to Junior, Mid-Level, or Senior/Lead.",
  },
  {
    step: "03",
    title: "Rehearse Out Loud in Real Time",
    desc: "Answer spoken follow-up questions with your microphone and optional camera self-view—reacting naturally to probing interviewer questions.",
  },
  {
    step: "04",
    title: "Review Your Scorecard & Stronger Answers",
    desc: "End the session anytime to get your 0–100 score, dimension breakdown, and question-by-question 'What you said' vs. 'Stronger answer' coaching.",
  },
];

export default function SimulationFeaturePage() {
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
                <p className="text-eyebrow uppercase text-brand-ink">AI Interview Simulation</p>
                <h1 className="text-h2 text-ink text-balance">
                  Practice the exact interview before it counts.
                </h1>
                <p className="text-body text-ink-2 max-w-[54ch]">
                  Run realistic voice and video mock interviews tailored to your CV and target job description. Build verbal fluency, sharpen technical depth, and get scored feedback before stepping into the real room.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link href="/dashboard">
                    <Button size="lg">
                      <Headphones className="h-4 w-4" />
                      Launch in Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/cv-foundry">
                    <Button variant="secondary" size="lg">
                      Explore CV Foundry
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Clean Product Preview Card */}
              <div className="rounded-[8px] bg-surface-3 p-6 sm:p-7 text-white shadow-2 border border-white/10 space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-hl">
                      Post-Interview Scorecard
                    </p>
                    <p className="text-base font-semibold text-white mt-0.5">
                      Senior Engineering · Mixed Round
                    </p>
                  </div>
                  <div className="rounded-[8px] bg-hl text-hl-ink px-3.5 py-1.5 text-xl font-bold">
                    92/100
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3">
                    <div className="text-[11px] text-white/65">Communication</div>
                    <div className="mt-1 text-lg font-bold text-white">94%</div>
                  </div>
                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3">
                    <div className="text-[11px] text-white/65">Technical Depth</div>
                    <div className="mt-1 text-lg font-bold text-white">90%</div>
                  </div>
                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3">
                    <div className="text-[11px] text-white/65">Confidence</div>
                    <div className="mt-1 text-lg font-bold text-white">91%</div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3.5">
                    <div className="font-semibold text-hl mb-1">Interviewer Follow-Up</div>
                    <p className="text-white/85 leading-relaxed">
                      &ldquo;You mentioned cutting p95 latency by 42%. What trade-offs did you weigh on data consistency, and how did you validate the rollout?&rdquo;
                    </p>
                  </div>
                  <div className="rounded-[8px] bg-emerald-500/10 border border-emerald-400/25 p-3.5">
                    <div className="font-semibold text-emerald-300 mb-1">Stronger Answer Coaching</div>
                    <p className="text-white/85 leading-relaxed">
                      Lead with the architectural bottleneck first, state the exact metric impact, then close with the rollback safeguard you shipped.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. WHY IT MATTERS (IMPORTANCE) */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Why It Matters</p>
              <h2 className="text-h2 text-ink text-balance">
                Preparation shouldn&apos;t stop at reading bullet points.
              </h2>
              <p className="mt-3 text-body text-ink-2">
                Real interviews test how clearly you think and speak under live follow-up pressure. Simulation bridges the gap between knowing your work and delivering it persuasively.
              </p>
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

        {/* 3. CORE BENEFITS */}
        <section
          className="bg-surface"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">Key Benefits</p>
              <h2 className="text-h2 text-ink text-balance">Built to mirror real hiring panels.</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {BENEFITS.map((b) => {
                const Icon = b.icon;
                return (
                  <Card key={b.title}>
                    <CardHeader>
                      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{b.title}</CardTitle>
                      <CardDescription className="pt-1.5 leading-relaxed">{b.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. HOW TO USE IT */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-10">
              <p className="text-eyebrow uppercase text-brand-ink mb-3">How It Works</p>
              <h2 className="text-h2 text-ink text-balance">From setup to scorecard in four simple steps.</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((s) => (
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
              <p className="text-eyebrow uppercase text-hl mb-3">Ready to Rehearse?</p>
              <h2 className="text-h2 text-white text-balance">
                Sign in to launch AI Interview Simulation inside your dashboard.
              </h2>
              <p className="mt-4 mx-auto max-w-[52ch] text-body text-white/75">
                Use your unified EtellyAI credit wallet across AI Simulation, CV Foundry, Desktop Assistant, and the Chrome Extension.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/dashboard">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <KeyRound className="h-4 w-4" />
                    Try for Free
                  </Button>
                </Link>
                <Link href="/cv-foundry">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    <Check className="h-4 w-4 text-hl" />
                    See CV Foundry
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
