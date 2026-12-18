import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  KeyRound,
  Layers,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const IMPORTANCE_PILLARS = [
  {
    icon: SearchCheck,
    title: "Beat Automated ATS Screening",
    desc: "Over 70% of resumes are filtered out before a human recruiter reads them simply because key role phrases and skills are missing or buried.",
  },
  {
    icon: ShieldCheck,
    title: "Zero Fabrication, Pure Clarity",
    desc: "CV Foundry never invents fake titles, companies, or degrees. It sharpens your real achievements into quantified action-verb + task + metric impact statements.",
  },
  {
    icon: RefreshCw,
    title: "One Master CV, Infinite Roles",
    desc: "Stop spending hours manually editing Word documents for every application. Tailor your resume to any job description in seconds and track your exact ATS fit.",
  },
];

const BENEFITS = [
  {
    icon: FileText,
    title: "Free Master CV Ingestion",
    desc: "Upload or paste your base resume once for free to build your structured Master Profile ready for instant tailoring.",
  },
  {
    icon: Target,
    title: "Job-Description Keyword Mapping",
    desc: "Automatically extracts hard skills, soft skills, and recruiter keywords from any job description and surfaces missing gaps.",
  },
  {
    icon: Sparkles,
    title: "Quantified Bullet Rewriting",
    desc: "Transforms passive job duties into crisp, measurable accomplishments tailored to what the hiring manager is screening for.",
  },
  {
    icon: FileCheck2,
    title: "Before & After ATS Fit Score",
    desc: "See your ATS match score jump with transparent keyword diagnostics so you apply with confidence.",
  },
  {
    icon: Download,
    title: "Recruiter-Ready PDF Export",
    desc: "Export clean, single-column ATS-safe PDFs with crisp selectable text—no broken tables or unreadable formatting.",
  },
  {
    icon: Layers,
    title: "Auto-Synced Across Every EtellyAI Tool",
    desc: "Your tailored CV and target JD automatically power AI Interview Simulation, the Desktop Assistant, and the Chrome Extension.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Save Your Master CV (Free)",
    desc: "Paste or upload your base resume once inside your EtellyAI Dashboard to establish your honest career baseline.",
  },
  {
    step: "02",
    title: "Paste Any Job Description",
    desc: "Drop in the full role description you are applying for so CV Foundry can analyze required skills and recruiter priorities.",
  },
  {
    step: "03",
    title: "Tailor & Inspect ATS Score",
    desc: "Generate a role-aligned resume version with rewritten impact bullets, prioritized skills, missing keyword alerts, and an ATS score.",
  },
  {
    step: "04",
    title: "Export PDF & Sync to Live Prep",
    desc: "Download your clean PDF to apply—and immediately rehearse or interview live with the exact same CV context synced everywhere.",
  },
];

export default function CvFoundryFeaturePage() {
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
                <p className="text-eyebrow uppercase text-brand-ink">CV Foundry · ATS Optimizer</p>
                <h1 className="text-h2 text-ink text-balance">
                  Tailor your CV to every job description in seconds.
                </h1>
                <p className="text-body text-ink-2 max-w-[54ch]">
                  Turn one Master CV into role-specific, ATS-ready resumes with quantified impact bullets, keyword gap analysis, and instant sync to your interview simulation and live assistant.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link href="/dashboard">
                    <Button size="lg">
                      <FileText className="h-4 w-4" />
                      Launch in Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/simulation">
                    <Button variant="secondary" size="lg">
                      Explore AI Simulation
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Clean Product Preview Card */}
              <div className="rounded-[8px] bg-surface-3 p-6 sm:p-7 text-white shadow-2 border border-white/10 space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-hl">
                      ATS Match Diagnostic
                    </p>
                    <p className="text-base font-semibold text-white mt-0.5">
                      Senior Product Engineer · Tailored v2
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/45 line-through">64%</span>
                    <span className="rounded-[8px] bg-hl text-hl-ink px-3 py-1.5 text-sm font-bold">
                      94% ATS Fit
                    </span>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3.5">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-300 mb-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Quantified Impact Rewrite
                    </div>
                    <p className="text-white/85 leading-relaxed">
                      Re-architected checkout services for 120k monthly users, cutting p95 latency by 42% and lifting conversion by 11% with zero downtime.
                    </p>
                  </div>

                  <div className="rounded-[8px] bg-white/5 border border-white/10 p-3.5 space-y-2">
                    <div className="font-semibold text-hl">Prioritized Role Keywords</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "System Architecture",
                        "TypeScript",
                        "API Reliability",
                        "Cross-Functional Leadership",
                        "Performance Tuning",
                        "Synced to Desktop Assistant",
                      ].map((kw) => (
                        <span
                          key={kw}
                          className="rounded-[6px] bg-white/10 border border-white/10 px-2.5 py-1 text-[11px] text-white/90"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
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
                Great candidates get ignored when their CV speaks the wrong language.
              </h2>
              <p className="mt-3 text-body text-ink-2">
                Hiring teams scan for direct alignment in under ten seconds. CV Foundry translates your real track record into the exact structure and vocabulary recruiters and ATS systems reward.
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
              <h2 className="text-h2 text-ink text-balance">Everything you need to land the shortlist.</h2>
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
              <h2 className="text-h2 text-ink text-balance">From base resume to shortlist-ready PDF in four steps.</h2>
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
              <p className="text-eyebrow uppercase text-hl mb-3">Start Tailoring Free</p>
              <h2 className="text-h2 text-white text-balance">
                Sign in to open CV Foundry inside your EtellyAI dashboard.
              </h2>
              <p className="mt-4 mx-auto max-w-[52ch] text-body text-white/75">
                Upload your Master CV for free, optimize for any job description, and automatically sync your resume into AI Simulation and your live desktop overlay.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/dashboard">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <KeyRound className="h-4 w-4" />
                    Try for Free
                  </Button>
                </Link>
                <Link href="/simulation">
                  <Button variant="outline" size="lg" className="border-white/25 text-white hover:bg-white/10 hover:text-white">
                    <Check className="h-4 w-4 text-hl" />
                    See AI Simulation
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
