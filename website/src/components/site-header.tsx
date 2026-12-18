"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Chrome,
  Download,
  FileText,
  Headphones,
  KeyRound,
  Menu,
  Monitor,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const appsRef = useRef<HTMLDivElement | null>(null);
  const featuresRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (appsRef.current && !appsRef.current.contains(e.target as Node)) {
        setAppsOpen(false);
      }
      if (featuresRef.current && !featuresRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAppsOpen(false);
        setFeaturesOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[var(--container-content)] items-center justify-between px-6 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-ink">
          <BrandMark className="h-7 w-7" />
          <span className="text-[17px]">EtellyAI</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8" aria-label="Main">
          <Link href="/#how-it-works" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
            How it works
          </Link>
          <Link href="/#modes" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
            Use Cases
          </Link>

          {/* Apps Dropdown: Desktop Assistant, Chrome Extension, Phone Web Remote */}
          <div
            ref={appsRef}
            className="relative"
            onMouseEnter={() => { setAppsOpen(true); setFeaturesOpen(false); }}
            onMouseLeave={() => setAppsOpen(false)}
          >
            <button
              type="button"
              onClick={() => { setAppsOpen((o) => !o); setFeaturesOpen(false); }}
              aria-expanded={appsOpen}
              className="inline-flex items-center gap-1 text-caption font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer py-2"
            >
              <span>Apps</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${appsOpen ? "rotate-180" : ""}`}
              />
            </button>

            {appsOpen && (
              <div className="absolute left-0 top-full pt-1 w-76 z-50">
                <div className="rounded-[8px] border border-line bg-surface p-2 shadow-2 space-y-1">
                  <Link
                    href="/apps/desktop"
                    onClick={() => setAppsOpen(false)}
                    className="flex items-start gap-3 rounded-[8px] p-2.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Monitor className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-ink">Desktop Assistant</div>
                      <div className="text-[11px] text-ink-3 leading-snug">
                        Invisible stealth overlay (Windows now · macOS soon)
                      </div>
                    </div>
                  </Link>

                  <Link
                    href="/apps/chrome-extension"
                    onClick={() => setAppsOpen(false)}
                    className="flex items-start gap-3 rounded-[8px] p-2.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Chrome className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-ink">Chrome Side Panel</div>
                      <div className="text-[11px] text-ink-3 leading-snug">
                        Browser-native copilot for online calls &amp; coding tabs
                      </div>
                    </div>
                  </Link>

                  <Link
                    href="/apps/phone-remote"
                    onClick={() => setAppsOpen(false)}
                    className="flex items-start gap-3 rounded-[8px] p-2.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-ink">Phone Web Remote</div>
                      <div className="text-[11px] text-ink-3 leading-snug">
                        Silent QR-paired mobile controller over local Wi-Fi
                      </div>
                    </div>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Features Dropdown: Interview Simulation & CV Foundry */}
          <div
            ref={featuresRef}
            className="relative"
            onMouseEnter={() => { setFeaturesOpen(true); setAppsOpen(false); }}
            onMouseLeave={() => setFeaturesOpen(false)}
          >
            <button
              type="button"
              onClick={() => { setFeaturesOpen((o) => !o); setAppsOpen(false); }}
              aria-expanded={featuresOpen}
              className="inline-flex items-center gap-1 text-caption font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer py-2"
            >
              <span>Features</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${featuresOpen ? "rotate-180" : ""}`}
              />
            </button>

            {featuresOpen && (
              <div className="absolute left-0 top-full pt-1 w-76 z-50">
                <div className="rounded-[8px] border border-line bg-surface p-2 shadow-2 space-y-1">
                  <Link
                    href="/simulation"
                    onClick={() => setFeaturesOpen(false)}
                    className="flex items-start gap-3 rounded-[8px] p-2.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <Headphones className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-ink">Interview Simulation</div>
                      <div className="text-[11px] text-ink-3 leading-snug">
                        Realistic voice &amp; video mock interviews with 0–100 scorecards
                      </div>
                    </div>
                  </Link>

                  <Link
                    href="/cv-foundry"
                    onClick={() => setFeaturesOpen(false)}
                    className="flex items-start gap-3 rounded-[8px] p-2.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-ink">CV Foundry</div>
                      <div className="text-[11px] text-ink-3 leading-snug">
                        ATS resume tailoring, keyword fit score &amp; clean PDF export
                      </div>
                    </div>
                  </Link>

                  <div className="my-1 border-t border-line" />

                  <Link
                    href="/#features"
                    onClick={() => setFeaturesOpen(false)}
                    className="flex items-center gap-2 rounded-[8px] px-2.5 py-2 text-xs font-medium text-ink-2 hover:bg-surface-2 hover:text-ink transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-brand" />
                    <span>All Platform Capabilities</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Link href="/#pricing" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
            Pricing
          </Link>
          <Link href="/#faq" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
            FAQ
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              <KeyRound className="h-3.5 w-3.5 text-brand" />
              Try for Free
            </Button>
          </Link>
          <Link href="/download">
            <Button size="sm">
              <Download className="h-3.5 w-3.5" />
              Download
            </Button>
          </Link>
        </div>

        {/* Mobile Actions: Try for Free + Stylish Animated Toggle Bar */}
        <div className="flex md:hidden items-center gap-2">
          <Link href="/dashboard">
            <Button variant="secondary" size="sm" className="h-9 px-3 text-xs font-semibold">
              Try for Free
            </Button>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            className={`relative flex h-9 w-10 flex-col items-center justify-center gap-1.5 rounded-[8px] border transition-all duration-200 cursor-pointer ${
              menuOpen
                ? "border-brand bg-brand-strong text-white shadow-1"
                : "border-line bg-surface-2 text-ink hover:border-brand/40"
            }`}
          >
            <span
              className={`block h-[2px] w-4 rounded-full transition-all duration-200 ${
                menuOpen ? "translate-y-[4px] rotate-45 bg-hl" : "bg-ink"
              }`}
            />
            <span
              className={`block h-[2px] rounded-full transition-all duration-200 ${
                menuOpen ? "-translate-y-[4px] -rotate-45 w-4 bg-hl" : "w-3 self-end mr-[11px] bg-brand"
              }`}
            />
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-surface px-5 py-5 space-y-5 shadow-2 max-h-[calc(100vh-64px)] overflow-y-auto">
          {/* Group 1: Apps */}
          <div className="space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Apps</div>
            <div className="space-y-1">
              <Link
                href="/apps/desktop"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-[8px] border border-transparent bg-surface-2/65 px-3 py-2.5 hover:border-brand/25 transition-colors"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                  <Monitor className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">Desktop Assistant</div>
                  <div className="text-[11px] text-ink-3">Windows now · macOS coming soon</div>
                </div>
              </Link>
              <Link
                href="/apps/chrome-extension"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-[8px] border border-transparent bg-surface-2/65 px-3 py-2.5 hover:border-brand/25 transition-colors"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                  <Chrome className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">Chrome Side Panel</div>
                  <div className="text-[11px] text-ink-3">Browser-native copilot for calls &amp; tabs</div>
                </div>
              </Link>
              <Link
                href="/apps/phone-remote"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-[8px] border border-transparent bg-surface-2/65 px-3 py-2.5 hover:border-brand/25 transition-colors"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">Phone Web Remote</div>
                  <div className="text-[11px] text-ink-3">Silent QR-paired mobile controller</div>
                </div>
              </Link>
            </div>
          </div>

          {/* Group 2: Features */}
          <div className="space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Features</div>
            <div className="space-y-1">
              <Link
                href="/simulation"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-[8px] border border-transparent bg-surface-2/65 px-3 py-2.5 hover:border-brand/25 transition-colors"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                  <Headphones className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">Interview Simulation</div>
                  <div className="text-[11px] text-ink-3">Voice mock interviews &amp; 0–100 scorecards</div>
                </div>
              </Link>
              <Link
                href="/cv-foundry"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-[8px] border border-transparent bg-surface-2/65 px-3 py-2.5 hover:border-brand/25 transition-colors"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-brand-tint text-brand-ink">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink">CV Foundry</div>
                  <div className="text-[11px] text-ink-3">ATS resume tailoring &amp; PDF export</div>
                </div>
              </Link>
            </div>
          </div>

          {/* Group 3: Quick Links Grid */}
          <div className="space-y-2 border-t border-line pt-4">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Explore</div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/#how-it-works"
                onClick={() => setMenuOpen(false)}
                className="rounded-[8px] border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink hover:bg-surface-2"
              >
                How it works
              </Link>
              <Link
                href="/#modes"
                onClick={() => setMenuOpen(false)}
                className="rounded-[8px] border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink hover:bg-surface-2"
              >
                Use Cases
              </Link>
              <Link
                href="/#pricing"
                onClick={() => setMenuOpen(false)}
                className="rounded-[8px] border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink hover:bg-surface-2"
              >
                Pricing
              </Link>
              <Link
                href="/#faq"
                onClick={() => setMenuOpen(false)}
                className="rounded-[8px] border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink hover:bg-surface-2"
              >
                FAQ
              </Link>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-line pt-4">
            <Link href="/dashboard" onClick={() => setMenuOpen(false)}>
              <Button variant="secondary" className="w-full" size="sm">
                <KeyRound className="h-3.5 w-3.5 text-brand" />
                Try for Free
              </Button>
            </Link>
            <Link href="/download" onClick={() => setMenuOpen(false)}>
              <Button className="w-full" size="sm">
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
