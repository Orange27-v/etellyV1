"use client";

const MODEL_GROUPS = [
  {
    group: "OpenAI",
    logoSrc: "/images/logos/openai.png",
    models: [
      "GPT-4o mini",
      "GPT-4o",
      "GPT-6 Luna",
      "GPT-6.1 Terra",
      "GPT-6.2 Sol",
      "GPT-6.3 Astra (Standard)",
      "GPT-6.3 Astra (Fast)"
    ]
  },
  {
    group: "Claude",
    logoSrc: "/images/logos/claude.png",
    models: [
      "Claude Haiku 5.5",
      "Claude Sonnet 5.5",
      "Claude Opus 5.5",
      "Claude Fable 5.2"
    ]
  },
  {
    group: "Gemini",
    logoSrc: "/images/logos/gemini.png",
    models: [
      "Gemini 3.8 Flash",
      "Gemini 4 Hydrogen",
      "Gemini 4 Neon",
      "Gemini 4 Carbon"
    ]
  },
  {
    group: "DeepSeek",
    logoSrc: "/images/logos/deepseek.png",
    models: ["DeepSeek V4.1 Flash"]
  }
];

/**
 * Clean card-free horizontal rows grouped by provider —
 * displays ONLY real official brand logo image and model name.
 */
export function SupportedModelsGrid() {
  return (
    <div className="divide-y divide-line border-y border-line">
      {MODEL_GROUPS.map(({ group, logoSrc, models }) => (
        <div
          key={group}
          className="grid gap-4 py-5 sm:grid-cols-12 sm:items-center"
        >
          <div className="sm:col-span-3 flex items-center gap-2.5">
            <img
              src={logoSrc}
              alt={`${group} logo`}
              className="h-6 w-6 shrink-0 object-contain"
            />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-2">
              {group}
            </h3>
          </div>

          <div className="sm:col-span-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            {models.map((name) => (
              <div
                key={name}
                className="inline-flex items-center gap-2.5 py-1 text-sm font-semibold tracking-tight text-ink"
              >
                <img
                  src={logoSrc}
                  alt={name}
                  className="h-5 w-5 shrink-0 object-contain"
                />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
