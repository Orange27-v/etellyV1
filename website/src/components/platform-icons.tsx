"use client";

export function ZoomIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#2D8CFF" />
      <rect x="4.5" y="8" width="10.5" height="8" rx="2" fill="#FFFFFF" />
      <path d="M16 10.5L19.5 8.5v7L16 13.5v-3Z" fill="#FFFFFF" />
    </svg>
  );
}

export function GoogleMeetIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H14v6H4V8.5Z" fill="#00832D" />
      <path d="M4 12h10v6H6.5A2.5 2.5 0 0 1 4 15.5V12Z" fill="#0066DA" />
      <path d="M14 6h1.5A2.5 2.5 0 0 1 18 8.5V12h-4V6Z" fill="#FFBA00" />
      <path d="M14 12h4v3.5a2.5 2.5 0 0 1-2.5 2.5H14v-6Z" fill="#00AC47" />
      <path d="M18 10l3.5-2.8c.3-.24.5-.12.5.25v9.1c0 .37-.2.49-.5.25L18 14v-4Z" fill="#EA4335" />
    </svg>
  );
}

export function TeamsIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="5" width="14" height="14" rx="3" fill="#5059C9" />
      <path d="M6.5 9.2h5v1.4H9.8v4.8H8.2v-4.8H6.5V9.2Z" fill="#FFFFFF" />
      <circle cx="18.5" cy="8.5" r="2.5" fill="#7B83EB" />
      <path d="M16 12h4.2a1.8 1.8 0 0 1 1.8 1.8V16a3 3 0 0 1-3 3h-3v-7Z" fill="#7B83EB" />
    </svg>
  );
}

export function WebexIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#00BCEB" fillOpacity="0.16" />
      <path d="M5.5 13.5c1.2-3.8 3.2-5 4.8-1.5 1.1 2.4 2.3 2.4 3.4 0 1.6-3.5 3.6-2.3 4.8 1.5" stroke="#005073" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function SlackIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="5" height="2.4" rx="1.2" fill="#36C5F0" />
      <rect x="10" y="5" width="2.4" height="5" rx="1.2" fill="#2EB67D" />
      <rect x="14" y="11.6" width="5" height="2.4" rx="1.2" fill="#ECB22E" />
      <rect x="11.6" y="14" width="2.4" height="5" rx="1.2" fill="#E01E5A" />
    </svg>
  );
}

export function HackerRankIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#00EA64" />
      <path d="M9 8v8M15 8v8M9 12h6" stroke="#0A0F14" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function LeetCodeIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#FFA116" fillOpacity="0.18" />
      <path d="M13.5 6.5 8 12l5.5 5.5" stroke="#FFA116" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 12h5" stroke="#2A1650" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function MercorIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#2A1650" />
      <path d="M6.5 16.5V7.5l5.5 5 5.5-5v9" stroke="#C9B5FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PLATFORMS = [
  { name: "Zoom", Icon: ZoomIcon },
  { name: "Google Meet", Icon: GoogleMeetIcon },
  { name: "Microsoft Teams", Icon: TeamsIcon },
  { name: "Webex", Icon: WebexIcon },
  { name: "Slack Huddles", Icon: SlackIcon },
  { name: "HackerRank", Icon: HackerRankIcon },
  { name: "LeetCode", Icon: LeetCodeIcon },
  { name: "Mercor", Icon: MercorIcon }
];

export function PlatformCompatibilityStrip() {
  return (
    <div className="mt-8 rounded-[8px] border border-line bg-surface-2/80 px-5 py-4">
      <p className="text-center text-eyebrow uppercase text-ink-3 mb-3.5">
        Works invisibly across all video conferencing &amp; coding platforms
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {PLATFORMS.map(({ name, Icon }) => (
          <div
            key={name}
            className="inline-flex items-center gap-2.5 rounded-[8px] border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-1"
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Floating tilted white app-icon squircles spread on both left & right sides of a section
 * with depth-of-field blur and soft shadows.
 */
export function FloatingSectionIcons({ variant = 0 }: { variant?: 0 | 1 | 2 | 3 }) {
  const leftSets = [
    [
      { id: "l1", pos: "left-4 top-12", rotate: "-rotate-12", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: ZoomIcon },
      { id: "l2", pos: "left-12 top-[44%]", rotate: "rotate-10", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: GoogleMeetIcon },
      { id: "l3", pos: "left-5 bottom-14", rotate: "-rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: SlackIcon }
    ],
    [
      { id: "l1", pos: "left-5 top-14", rotate: "rotate-12", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: HackerRankIcon },
      { id: "l2", pos: "left-12 top-[48%]", rotate: "-rotate-10", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: LeetCodeIcon },
      { id: "l3", pos: "left-4 bottom-12", rotate: "rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: MercorIcon }
    ],
    [
      { id: "l1", pos: "left-4 top-16", rotate: "-rotate-10", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: TeamsIcon },
      { id: "l2", pos: "left-14 top-[46%]", rotate: "rotate-12", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: WebexIcon },
      { id: "l3", pos: "left-5 bottom-16", rotate: "-rotate-12", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: ZoomIcon }
    ],
    [
      { id: "l1", pos: "left-5 top-12", rotate: "rotate-10", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: GoogleMeetIcon },
      { id: "l2", pos: "left-12 top-[46%]", rotate: "-rotate-12", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: SlackIcon },
      { id: "l3", pos: "left-4 bottom-14", rotate: "rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: HackerRankIcon }
    ]
  ];

  const rightSets = [
    [
      { id: "r1", pos: "right-4 top-14", rotate: "rotate-12", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: TeamsIcon },
      { id: "r2", pos: "right-12 top-[46%]", rotate: "-rotate-10", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: WebexIcon },
      { id: "r3", pos: "right-5 bottom-14", rotate: "rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: LeetCodeIcon }
    ],
    [
      { id: "r1", pos: "right-5 top-12", rotate: "-rotate-12", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: ZoomIcon },
      { id: "r2", pos: "right-12 top-[44%]", rotate: "rotate-10", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: GoogleMeetIcon },
      { id: "r3", pos: "right-4 bottom-14", rotate: "-rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: TeamsIcon }
    ],
    [
      { id: "r1", pos: "right-4 top-16", rotate: "rotate-10", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: SlackIcon },
      { id: "r2", pos: "right-14 top-[48%]", rotate: "-rotate-12", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: HackerRankIcon },
      { id: "r3", pos: "right-5 bottom-16", rotate: "rotate-12", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: MercorIcon }
    ],
    [
      { id: "r1", pos: "right-5 top-14", rotate: "-rotate-10", size: "h-16 w-16", blur: "", opacity: "opacity-95", Icon: WebexIcon },
      { id: "r2", pos: "right-12 top-[46%]", rotate: "rotate-12", size: "h-15 w-15", blur: "blur-[0.6px]", opacity: "opacity-85", Icon: LeetCodeIcon },
      { id: "r3", pos: "right-4 bottom-12", rotate: "-rotate-8", size: "h-14 w-14", blur: "blur-[1.1px]", opacity: "opacity-80", Icon: ZoomIcon }
    ]
  ];

  const tiles = [...leftSets[variant], ...rightSets[variant]];

  return (
    <div aria-hidden="true" className="pointer-events-none hidden xl:block absolute inset-0 z-0 overflow-hidden">
      {tiles.map(({ id, pos, rotate, size, blur, opacity, Icon }) => (
        <div
          key={id}
          className={`absolute ${pos} ${size} ${rotate} ${blur} ${opacity} flex items-center justify-center rounded-[18px] bg-white shadow-[0_14px_34px_rgba(42,22,80,0.16)] ring-1 ring-[#2A1650]/10`}
        >
          <Icon className="h-8 w-8 shrink-0" />
        </div>
      ))}
    </div>
  );
}
