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
  "#2A1650",
  "#7B57E0",
  "#C9B5FF",
  "#38BDF8",
  "#34D399",
  "#FBBF24",
];

export function formatFeatureLabel(feature: string): string {
  const map: Record<string, string> = {
    live_assistant: "Desktop Assistant",
    extension_assistant: "Chrome Extension",
    cv_foundry: "CV Builder",
    simulation: "Mock Interviews",
    live_stt: "Live Audio STT",
    paystack_topup: "Paystack Top-Up",
    trial_bonus: "Welcome Bonus",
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
  theme = "dark",
}: {
  data: PieDatum[];
  emptyLabel?: string;
  theme?: "dark" | "light";
}) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const isLight = theme === "light";

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div
          className={`h-24 w-24 rounded-full border-4 border-dashed flex items-center justify-center text-xs ${
            isLight ? "border-[#2A1650]/15 text-[#7B718F]" : "border-white/15 text-white/45"
          }`}
        >
          0 cr
        </div>
        <p className={`mt-3 text-xs ${isLight ? "text-[#7B718F]" : "text-white/55"}`}>{emptyLabel}</p>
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
            stroke={isLight ? "#F1ECFA" : "rgba(255,255,255,0.08)"}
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
          <span className={`text-base font-extrabold ${isLight ? "text-[#2A1650]" : "text-white"}`}>
            {Math.round(total).toLocaleString()}
          </span>
          <span className={`text-[10px] uppercase tracking-wider ${isLight ? "text-[#7B718F]" : "text-white/55"}`}>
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
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                <span className={`truncate ${isLight ? "text-[#2A1650]" : "text-white/85"}`}>{slice.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`font-bold ${isLight ? "text-[#2A1650]" : "text-white"}`}>
                  {Math.round(slice.value).toLocaleString()}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    isLight ? "bg-[#F1ECFA] text-[#2A1650]" : "text-white/50"
                  }`}
                >
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Eduva-style Semi-Circle Arc Gauge with exact 100%-sum percentage pills and crisp visibility.
 */
export function SemiCircleGauge({
  data,
  centerLabel = "Credits Used",
  emptyLabel = "Run any tool to see your breakdown here",
}: {
  data: PieDatum[];
  centerLabel?: string;
  emptyLabel?: string;
}) {
  const cleaned = data
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  // Group 5th+ tools into "Others" so percentages always account for 100% of spend
  const displaySlices: PieDatum[] =
    cleaned.length > 4
      ? [
          ...cleaned.slice(0, 3),
          {
            label: "Others",
            value: cleaned.slice(3).reduce((s, d) => s + d.value, 0),
            color: "#D8CEEE",
          },
        ]
      : cleaned;

  const total = displaySlices.reduce((sum, d) => sum + d.value, 0);

  // Largest-remainder rounding so displayed percentages always sum to exactly 100%
  const rawPcts = displaySlices.map((s) => (total > 0 ? (s.value / total) * 100 : 0));
  const floored = rawPcts.map((p) => Math.floor(p));
  let remainder = total > 0 ? 100 - floored.reduce((a, b) => a + b, 0) : 0;
  const order = rawPcts
    .map((p, idx) => ({ idx, frac: p - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < order.length && remainder > 0; i++, remainder--) {
    floored[order[i].idx] += 1;
  }

  const radius = 72;
  const halfCircumference = Math.PI * radius;
  const gap = displaySlices.length > 1 ? 3 : 0;
  let cumulative = 0;

  const defaultPreviewTools = [
    { label: "Desktop Assistant", color: "#2A1650" },
    { label: "Chrome Extension", color: "#7B57E0" },
    { label: "CV Builder", color: "#A78BFA" },
    { label: "Mock Interviews", color: "#C9B5FF" },
  ];

  return (
    <div className="space-y-4">
      <div className="relative mx-auto w-[220px] h-[122px] flex items-end justify-center">
        <svg viewBox="0 0 180 106" className="w-full h-full overflow-visible">
          <path
            d="M 18 92 A 72 72 0 0 1 162 92"
            fill="none"
            stroke="#EAE4F8"
            strokeWidth="20"
            strokeLinecap="round"
          />
          {total > 0 &&
            displaySlices.map((slice, idx) => {
              const frac = slice.value / total;
              const segLen = Math.max(3, frac * halfCircumference - gap);
              const offset = -(cumulative * halfCircumference);
              cumulative += frac;
              return (
                <path
                  key={`${slice.label}-${idx}`}
                  d="M 18 92 A 72 72 0 0 1 162 92"
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="20"
                  strokeDasharray={`${segLen} ${halfCircumference * 2}`}
                  strokeDashoffset={offset}
                >
                  <title>{`${slice.label}: ${Math.round(slice.value).toLocaleString()} cr (${floored[idx]}%)`}</title>
                </path>
              );
            })}
        </svg>
        <div className="absolute bottom-1 text-center">
          <div className="text-2xl font-extrabold text-[#2A1650] leading-none">
            {Math.round(total).toLocaleString()}
          </div>
          <div className="text-[11px] font-medium text-[#54486B] mt-1">{centerLabel}</div>
        </div>
      </div>

      {total <= 0 ? (
        <div className="space-y-2.5">
          {defaultPreviewTools.map((tool) => (
            <div key={tool.label} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: tool.color }} />
                <span className="truncate font-medium text-[#54486B]">{tool.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[#7B718F]">0 cr</span>
                <span className="rounded-full bg-[#F1ECFA] px-2 py-0.5 text-[10px] font-bold text-[#54486B] min-w-[38px] text-center">
                  0%
                </span>
              </div>
            </div>
          ))}
          <p className="text-center text-[11px] text-[#7B718F] pt-1">{emptyLabel}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {displaySlices.map((slice, idx) => (
            <div key={`${slice.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: slice.color }} />
                <span className="truncate font-semibold text-[#2A1650]">{slice.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-semibold text-[#54486B]">
                  {Math.round(slice.value).toLocaleString()} cr
                </span>
                <span className="rounded-full bg-[#2A1650] px-2 py-0.5 text-[10px] font-bold text-white min-w-[38px] text-center">
                  {floored[idx]}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Eduva-style Smooth Area Trend Chart for light cards.
 */
export function AreaTrendChart({
  data,
  emptyLabel = "No activity recorded in the last 7 days",
}: {
  data: { label: string; value: number }[];
  emptyLabel?: string;
}) {
  if (!data.length) {
    return <div className="py-14 text-center text-xs text-[#7B718F]">{emptyLabel}</div>;
  }

  const pts = data.slice(-7);
  const maxVal = Math.max(10, ...pts.map((p) => p.value));
  const w = 320;
  const h = 130;
  const padX = 16;
  const padY = 18;
  const coords = pts.map((p, i) => {
    const x = pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * (w - padX * 2);
    const y = h - padY - (p.value / maxVal) * (h - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h - padY} L ${coords[0].x} ${h - padY} Z`;
  const peak = coords.reduce((best, c) => (c.value >= best.value ? c : best), coords[0]);

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id="etellyAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7B57E0" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#7B57E0" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#etellyAreaFill)" />
        <path d={linePath} fill="none" stroke="#7B57E0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Peak marker */}
        <line x1={peak.x} y1={peak.y} x2={peak.x} y2={h - padY} stroke="#2A1650" strokeWidth="3" strokeDasharray="3 3" opacity="0.35" />
        <circle cx={peak.x} cy={peak.y} r="4.5" fill="#2A1650" stroke="#FFFFFF" strokeWidth="2" />
        <rect x={Math.min(w - 64, Math.max(4, peak.x - 26))} y={Math.max(2, peak.y - 24)} width="52" height="18" rx="6" fill="#2A1650" />
        <text
          x={Math.min(w - 38, Math.max(30, peak.x))}
          y={Math.max(14, peak.y - 12)}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9.5"
          fontWeight="700"
        >
          {Math.round(peak.value)}
        </text>
      </svg>
      <div className="flex items-center justify-between px-2 text-[10px] text-[#7B718F]">
        {pts.map((p, idx) => (
          <span key={idx}>{p.label.slice(5)}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Eduva-style Rolling 7-Day Session Activity Heatmap (7 days × 4 full 24h time blocks).
 */
export function ActivityHeatmap({
  txTimestamps,
}: {
  txTimestamps: string[];
}) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const slots = [
    { short: "Eve", range: "6 PM – 12 AM" },
    { short: "Aft", range: "12 PM – 6 PM" },
    { short: "Morn", range: "6 AM – 12 PM" },
    { short: "Night", range: "12 AM – 6 AM" },
  ];
  const grid: number[][] = Array.from({ length: 4 }, () => Array(7).fill(0));

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const todayIdx = (now.getDay() + 6) % 7; // Mon=0..Sun=6
  let weekTotal = 0;

  for (const ts of txTimestamps) {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) continue;
    if (d < sevenDaysAgo) continue;
    const dayIdx = (d.getDay() + 6) % 7;
    const hr = d.getHours();
    const slotIdx = hr >= 18 ? 0 : hr >= 12 ? 1 : hr >= 6 ? 2 : 3;
    grid[slotIdx][dayIdx] += 1;
    weekTotal += 1;
  }

  let peakCount = 0;
  let peakLabel = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      if (grid[r][c] > peakCount) {
        peakCount = grid[r][c];
        peakLabel = `${days[c]} · ${slots[r].short}`;
      }
    }
  }

  const maxCount = Math.max(1, peakCount);
  const cellStyle = (count: number) => {
    if (count <= 0) return { bg: "#F4F1FA", text: "transparent", border: "1px solid rgba(42,22,80,0.08)" };
    const ratio = count / maxCount;
    if (ratio < 0.34) return { bg: "#DDD2FE", text: "#2A1650", border: "1px solid rgba(42,22,80,0.12)" };
    if (ratio < 0.67) return { bg: "#A78BFA", text: "#FFFFFF", border: "1px solid transparent" };
    if (ratio < 0.9) return { bg: "#7B57E0", text: "#FFFFFF", border: "1px solid transparent" };
    return { bg: "#2A1650", text: "#FFFFFF", border: "1px solid transparent" };
  };

  return (
    <div className="space-y-3.5">
      {/* Live 7-Day Summary Strip */}
      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#F8F7FC] border border-[#2A1650]/8 px-3 py-2 text-[11px]">
        <span className="font-semibold text-[#2A1650]">
          {weekTotal} {weekTotal === 1 ? "session" : "sessions"} in the last 7 days
        </span>
        <span className="text-[#54486B]">
          {peakCount > 0 ? `Peak: ${peakLabel} (${peakCount})` : "Ready for your first run"}
        </span>
      </div>

      {/* 7 × 4 Grid */}
      <div className="space-y-1.5">
        {slots.map((slot, r) => (
          <div key={slot.short} className="flex items-center gap-2">
            <span
              className="w-10 text-[10px] font-medium text-[#54486B] text-right shrink-0"
              title={slot.range}
            >
              {slot.short}
            </span>
            <div className="grid grid-cols-7 gap-1.5 flex-1">
              {days.map((day, c) => {
                const count = grid[r][c];
                const st = cellStyle(count);
                return (
                  <div
                    key={`${slot.short}-${day}`}
                    className="h-7 rounded-[6px] flex items-center justify-center text-[10px] font-bold transition-all"
                    style={{
                      backgroundColor: st.bg,
                      color: st.text,
                      border: st.border,
                    }}
                    title={`${day} (${slot.range}): ${count} ${count === 1 ? "session" : "sessions"}`}
                  >
                    {count > 0 ? count : ""}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Weekday Labels (Today Highlighted) */}
      <div className="flex items-center gap-2">
        <span className="w-10 shrink-0" />
        <div className="grid grid-cols-7 gap-1.5 flex-1 text-center text-[10px]">
          {days.map((d, idx) => (
            <span
              key={d}
              className={
                idx === todayIdx
                  ? "font-bold text-[#2A1650] underline decoration-[#7B57E0] underline-offset-4"
                  : "font-medium text-[#7B718F]"
              }
            >
              {d}
            </span>
          ))}
        </div>
      </div>

      {/* Intensity Legend */}
      <div className="flex items-center justify-between pt-1 text-[10px] font-medium text-[#54486B]">
        <span>Less active</span>
        <div className="flex items-center gap-1">
          {["#F4F1FA", "#DDD2FE", "#A78BFA", "#7B57E0", "#2A1650"].map((c) => (
            <span
              key={c}
              className="h-2.5 w-6 rounded-full border border-[#2A1650]/10"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <span>More active</span>
      </div>
    </div>
  );
}

export function UsageBarGraph({
  data,
  primaryLabel = "Credits Spent",
  secondaryLabel = "Credits Added",
  emptyLabel = "No activity in the last 7 days",
  theme = "dark",
}: {
  data: BarDatum[];
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyLabel?: string;
  theme?: "dark" | "light";
}) {
  const isLight = theme === "light";
  if (!data.length) {
    return (
      <div className={`py-12 text-center text-xs ${isLight ? "text-[#7B718F]" : "text-white/50"}`}>
        {emptyLabel}
      </div>
    );
  }

  const maxVal = Math.max(10, ...data.map((d) => Math.max(d.primary, d.secondary ?? 0)));

  return (
    <div className="space-y-3">
      <div className={`flex items-center gap-4 text-[11px] ${isLight ? "text-[#54486B]" : "text-white/65"}`}>
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-sm ${isLight ? "bg-[#2A1650]" : "bg-[#C9B5FF]"}`} />
          {primaryLabel}
        </span>
        {data.some((d) => (d.secondary ?? 0) > 0) && (
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${isLight ? "bg-[#7B57E0]" : "bg-emerald-400/80"}`} />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div
        className={`grid grid-cols-7 gap-2 items-end h-40 pt-3 border-b ${
          isLight ? "border-[#2A1650]/10" : "border-white/10"
        }`}
      >
        {data.slice(-7).map((d, i) => {
          const pH = Math.max(6, Math.round((d.primary / maxVal) * 100));
          const sH = d.secondary ? Math.max(6, Math.round((d.secondary / maxVal) * 100)) : 0;
          return (
            <div key={`${d.label}-${i}`} className="flex flex-col items-center justify-end h-full gap-1.5">
              <div className="flex items-end justify-center gap-1 w-full h-28">
                <div
                  className={`w-3.5 rounded-t-[4px] transition-all ${isLight ? "bg-[#2A1650]" : "bg-[#C9B5FF]"}`}
                  style={{ height: `${pH}%` }}
                  title={`${primaryLabel}: ${d.primary}`}
                />
                {sH > 0 && (
                  <div
                    className={`w-3.5 rounded-t-[4px] transition-all ${isLight ? "bg-[#C9B5FF]" : "bg-emerald-400/80"}`}
                    style={{ height: `${sH}%` }}
                    title={`${secondaryLabel}: ${d.secondary}`}
                  />
                )}
              </div>
              <span className={`text-[10px] truncate max-w-full ${isLight ? "text-[#7B718F]" : "text-white/55"}`}>
                {d.label.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
