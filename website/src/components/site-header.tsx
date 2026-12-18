"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Download,
  FileText,
  Headphones,
  KeyRound,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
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
            Modes
          </Link>
          <Link href="/#ecosystem" className="text-caption font-medium text-ink-2 hover:text-ink transition-colors">
            Apps
          </Link>

          {/* Features Dropdown with Interview Simulation & CV Foundry */}
          <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setFeaturesOpen(true)}
            onMouseLeave={() => setFeaturesOpen(false)}
          >
            <button
              type="button"
              onClick={() => setFeaturesOpen((o) => !o)}
              aria-expanded={featuresOpen}
              className="inline-flex items-center gap-1 text-caption font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer py-2"
            >
              <span>Features</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${featuresOpen ? "rotate-180" : ""}`}
              />
            </button>

            {featuresOpen && (
              <div className="absolute left-0 top-full pt-1 w-72 z-50">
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
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
            How it works
          </Link>
          <Link href="/#modes" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
            Modes
          </Link>
          <Link href="/#ecosystem" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
            Apps
          </Link>
          <div className="space-y-1.5 border-l-2 border-brand/30 pl-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">Features</div>
            <Link href="/simulation" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink">
              Interview Simulation
            </Link>
            <Link href="/cv-foundry" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink">
              CV Foundry
            </Link>
            <Link href="/#features" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
              All Capabilities
            </Link>
          </div>
          <Link href="/#pricing" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
            Pricing
          </Link>
          <Link href="/#faq" onClick={() => setMenuOpen(false)} className="block text-caption font-medium text-ink-2">
            FAQ
          </Link>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link href="/dashboard" onClick={() => setMenuOpen(false)}>
              <Button variant="secondary" className="w-full" size="sm">
                <KeyRound className="h-3.5 w-3.5 text-brand" />
                Try for Free
              </Button>
            </Link>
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
  );
}
