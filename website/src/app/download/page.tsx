"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Chrome,
  Clock,
  Cpu,
  Download,
  KeyRound,
  Laptop,
  Monitor,
  Smartphone,
  Users,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getWindowsDownloadUrl } from "@/lib/downloads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function useCountUp(target: number, durationMs = 1400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);
  return value;
}

export default function DownloadPage() {
  const usersCount = useCountUp(12480, 1500);
  const interviewsCount = useCountUp(48900, 1700);
  const cvsCount = useCountUp(19250, 1600);
  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteHeader />

      <main>
        {/* HERO */}
        <section
          className="bg-surface border-b border-line"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center space-y-4">
              <p className="text-eyebrow uppercase text-brand-ink">Downloads</p>
              <h1 className="text-h2 text-ink text-balance">
                Get EtellyAI on your device.
              </h1>
              <p className="text-body text-ink-2">
                Download the stealth Desktop Assistant for Windows today. Native macOS builds for Apple Silicon and Intel Macs are coming soon.
              </p>

              {/* Animated Count-Up User & Community Metrics */}
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
                <div className="rounded-[8px] border border-line bg-surface-2 px-4 py-3.5 text-center">
                  <div className="inline-flex items-center gap-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                    <Users className="h-5 w-5 text-brand" />
                    <span>{usersCount.toLocaleString()}+</span>
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-ink-2">Active EtellyAI Users</div>
                </div>
                <div className="rounded-[8px] border border-line bg-surface-2 px-4 py-3.5 text-center">
                  <div className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-ink">
                    {interviewsCount.toLocaleString()}+
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-ink-2">Interviews Assisted</div>
                </div>
                <div className="rounded-[8px] border border-line bg-surface-2 px-4 py-3.5 text-center">
                  <div className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                    {cvsCount.toLocaleString()}+
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-ink-2">CVs Tailored in Foundry</div>
                </div>
              </div>
            </div>

            {/* HERO PRODUCT PREVIEW BANNER */}
            <div className="mt-10 mx-auto max-w-4xl overflow-hidden rounded-[14px] border border-line bg-surface-2 shadow-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <img
                  src="/images/hero-hud.jpg"
                  alt="EtellyAI Desktop Assistant running privately during a live interview"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B1035]/85 via-[#1B1035]/35 to-transparent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center rounded-full bg-white/15 backdrop-blur px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Windows 10 &amp; 11 · Native Desktop App
                    </span>
                    <p className="mt-1.5 text-sm sm:text-base font-semibold text-white">
                      Invisible to screen sharing, instant answers beside your call.
                    </p>
                  </div>
                  <a href={getWindowsDownloadUrl()} download="EtellyAI.exe" className="shrink-0">
                    <Button size="sm" className="bg-white text-ink hover:bg-zinc-100 font-semibold">
                      <Download className="h-3.5 w-3.5" />
                      Download (.exe)
                    </Button>
                  </a>
                </div>
              </div>
            </div>

            {/* 3-COLUMN DESKTOP DOWNLOAD CARDS */}
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {/* WINDOWS — LIVE NOW */}
              <Card className="border-brand ring-1 ring-brand/20 flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-line bg-surface-2">
                    <img
                      src="/images/desktop-clean.png"
                      alt="EtellyAI Desktop Assistant on Windows"
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <CardHeader>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                        <Monitor className="h-5 w-5" />
                      </div>
                      <Badge variant="success">Available Now</Badge>
                    </div>
                    <CardTitle className="text-xl">Windows (10 &amp; 11)</CardTitle>
                    <CardDescription className="pt-1">
                      64-bit native Desktop Assistant (.exe) with screen-share invisibility, speaker-only audio, and Phone Web Remote.
                    </CardDescription>
                  </CardHeader>
                </div>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-xs text-ink-2">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Windows 10 / 11 (x64)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>16 AI Models + Right-Edge Collapse</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Includes built-in Phone Web Remote</span>
                    </li>
                  </ul>
                  <a href={getWindowsDownloadUrl()} download="EtellyAI.exe" className="block">
                    <Button className="w-full" size="default">
                      <Download className="h-4 w-4" />
                      Download for Windows (.exe)
                    </Button>
                  </a>
                </CardContent>
              </Card>

              {/* MACOS APPLE SILICON — COMING SOON */}
              <Card className="bg-surface-2/60 flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-surface border border-line text-ink-2">
                      <Cpu className="h-5 w-5" />
                    </div>
                    <Badge variant="warning">Coming Soon</Badge>
                  </div>
                  <CardTitle className="text-xl">macOS — Apple Silicon</CardTitle>
                  <CardDescription className="pt-1">
                    Native ARM64 build optimized for M1, M2, M3, and M4 MacBooks and iMacs.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-xs text-ink-2">
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>macOS Sonoma &amp; Sequoia (M-series)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Native stealth window &amp; system audio</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Shared unified credit wallet &amp; CV sync</span>
                    </li>
                  </ul>
                  <Button variant="secondary" className="w-full" disabled>
                    <Clock className="h-4 w-4" />
                    Apple Silicon — Coming Soon
                  </Button>
                </CardContent>
              </Card>

              {/* MACOS INTEL CHIP — COMING SOON */}
              <Card className="bg-surface-2/60 flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-surface border border-line text-ink-2">
                      <Laptop className="h-5 w-5" />
                    </div>
                    <Badge variant="warning">Coming Soon</Badge>
                  </div>
                  <CardTitle className="text-xl">macOS — Intel Chip</CardTitle>
                  <CardDescription className="pt-1">
                    Dedicated x86_64 macOS build for Intel-powered MacBook Pro, MacBook Air, and iMac systems.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-xs text-ink-2">
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Intel Mac (x86_64)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Screen-share hidden overlay</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span>Shared unified credit wallet &amp; CV sync</span>
                    </li>
                  </ul>
                  <Button variant="secondary" className="w-full" disabled>
                    <Clock className="h-4 w-4" />
                    Intel Mac — Coming Soon
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* COMPANION PLATFORMS */}
        <section
          className="bg-surface-2"
          style={{ paddingTop: "var(--space-section)", paddingBottom: "var(--space-section)" }}
        >
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="mx-auto max-w-[var(--container-measure)] text-center mb-9">
              <p className="text-eyebrow uppercase text-brand-ink mb-2">Also Available Today</p>
              <h2 className="text-h2 text-ink text-balance">Use EtellyAI on Chrome &amp; Mobile too.</h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-line bg-surface-2">
                    <img
                      src="/images/hero-slide-2-interview.jpg"
                      alt="Using EtellyAI Chrome Side Panel during a live interview"
                      loading="lazy"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <CardHeader>
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Chrome className="h-5 w-5" />
                    </div>
                    <CardTitle>Chrome Side Panel Extension</CardTitle>
                    <CardDescription className="pt-1">
                      Works on Windows and macOS right inside Chrome — great for Mac users while the native macOS desktop app is on the way.
                    </CardDescription>
                  </CardHeader>
                </div>
                <CardContent>
                  <Link href="/apps/chrome-extension">
                    <Button variant="secondary" size="sm">Learn About Chrome Extension</Button>
                  </Link>
                </CardContent>
              </Card>

              <Card className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-line bg-surface-2">
                    <img
                      src="/images/phone-remote.jpg"
                      alt="EtellyAI Phone Web Remote paired with Desktop Assistant"
                      loading="lazy"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <CardHeader>
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Smartphone className="h-5 w-5" />
                    </div>
                    <CardTitle>Phone Web Remote</CardTitle>
                    <CardDescription className="pt-1">
                      Zero app store download needed — scan the QR code inside your Desktop Assistant to control everything from any iPhone or Android browser.
                    </CardDescription>
                  </CardHeader>
                </div>
                <CardContent>
                  <Link href="/apps/phone-remote">
                    <Button variant="secondary" size="sm">Learn About Phone Remote</Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-surface py-12">
          <div className="mx-auto w-full max-w-[var(--container-content)] px-6 sm:px-8">
            <div className="rounded-[8px] bg-surface-3 px-8 py-12 text-center text-white shadow-2 border border-white/10">
              <p className="text-eyebrow uppercase text-hl mb-3">1,500 Free Credits Included</p>
              <h2 className="text-h2 text-white text-balance">
                Create your free account to get your License Key.
              </h2>
              <div className="mt-7 flex justify-center">
                <Link href="/dashboard">
                  <Button size="lg" className="bg-white text-ink hover:bg-zinc-200">
                    <KeyRound className="h-4 w-4" />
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
