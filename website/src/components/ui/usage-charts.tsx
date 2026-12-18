"use client";

import React from "react";

export interface PieDatum {
  label: string;
  value: number;
  color: string;
}

export interface BarDatum {
  label: string;
  primary: number;
  secondary?: number;
}

const DEFAULT_COLORS = [
  "#C9B5FF",
  "#7C3AED",
  "#38BDF8",
  "#34D399",
  "#FBBF24",
  "#FB7185",
];

export function formatFeatureLabel(feature: string): string {
  const map: Record<string, string> = {
    live_assistant: "Windows Desktop Assistant",
    extension_assistant: "Chrome Extension",
    cv_foundry: "CV Foundry",
    simulation: "AI Simulation",
    live_stt: "Live Audio STT",
    paystack_topup: "Paystack Top-Up",
    trial_bonus: "Trial Bonus",
    license_credit: "License Credit",
    refund: "Auto Refund",
  };
  return map[feature] || feature.replace(/_/g, " ");
}

export function pickSliceColor(index: number): string {
  return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
}

export function UsagePieChart({
  data,
  emptyLabel = "No usage data yet",
}: {
  data: PieDatum[];
  emptyLabel?: string;
}) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="h-28 w-28 rounded-full border-4 border-dashed border-white/15 flex items-center justify-center text-xs text-white/45">
          0 cr
        </div>
        <p className="mt-3 text-xs text-white/55">{emptyLabel}</p>
      </div>
    );
  }

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="16"
          />
          {data.map((slice, idx) => {
            const pct = slice.value / total;
            const dash = pct * circumference;
            const offset = -(cumulative * circumference);
            cumulative += pct;
            return (
              <circle
                key={`${slice.label}-${idx}`}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-base font-extrabold text-white">
            {Math.round(total).toLocaleString()}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-white/55">
            credits
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {data.map((slice, idx) => {
          const pct = Math.round((slice.value / total) * 100);
          return (
            <div key={`${slice.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate text-white/85">{slice.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-white">{Math.round(slice.value).toLocaleString()}</span>
                <span className="text-[11px] text-white/50 w-9 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function UsageBarGraph({
  data,
  primaryLabel = "Credits Spent",
  secondaryLabel = "Credits Added",
  emptyLabel = "No activity in the last 7 days",
}: {
  data: BarDatum[];
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyLabel?: string;
}) {
  if (!data.length) {
    return (
      <div className="py-12 text-center text-xs text-white/50">
        {emptyLabel}
      </div>
    );
  }

  const maxVal = Math.max(
    10,
    ...data.map((d) => Math.max(d.primary, d.secondary ?? 0))
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-[11px] text-white/65">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#C9B5FF]" />
          {primaryLabel}
        </span>
        {data.some((d) => (d.secondary ?? 0) > 0) && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400/80" />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-40 pt-3 border-b border-white/10">
        {data.slice(-7).map((d, i) => {
          const pH = Math.max(4, Math.round((d.primary / maxVal) * 100));
          const sH = d.secondary ? Math.max(4, Math.round((d.secondary / maxVal) * 100)) : 0;
          return (
            <div key={`${d.label}-${i}`} className="flex flex-col items-center justify-end h-full gap-1.5">
              <div className="flex items-end justify-center gap-1 w-full h-28">
                <div
                  className="w-3.5 rounded-t bg-[#C9B5FF] transition-all"
                  style={{ height: `${pH}%` }}
                  title={`${primaryLabel}: ${d.primary}`}
                />
                {sH > 0 && (
                  <div
                    className="w-3.5 rounded-t bg-emerald-400/80 transition-all"
                    style={{ height: `${sH}%` }}
                    title={`${secondaryLabel}: ${d.secondary}`}
                  />
                )}
              </div>
              <span className="text-[10px] text-white/55 truncate max-w-full">
                {d.label.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
