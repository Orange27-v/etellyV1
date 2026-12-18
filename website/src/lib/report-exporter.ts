/**
 * Exports Mera's Interview Scorecard (scores, summary, questions, what the user said,
 * stronger answers / corrections, and full transcript) as PDF, genuine DOCX, or TXT.
 * Zero external dependencies.
 */

export interface ExportableFeedback {
  question?: string;
  whatYouSaid?: string;
  strongerAnswer?: string;
}

export interface ExportableReport {
  title: string;
  purpose: "job" | "education";
  mode: string;
  difficulty: string;
  dateLabel: string;
  overallScore: number;
  communication: number;
  technicalDepth: number;
  confidence: number;
  summary: string;
  feedback: ExportableFeedback[];
  transcript: { role: "assistant" | "user"; content: string }[];
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "mera-interview-report"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 1. Download as clean plain-text (.txt)
 */
export function downloadReportTxt(report: ExportableReport) {
  const lines: string[] = [
    "ETELLYAI — MERA INTERVIEW SCORECARD",
    "==========================================",
    `Session:      ${report.title}`,
    `Type:         ${report.purpose === "education" ? "Education & Exam Prep" : "Job Interview"} (${report.mode} · ${report.difficulty})`,
    `Date:         ${report.dateLabel}`,
    "",
    "SCORES",
    "------------------------------------------",
    `Overall Score:    ${report.overallScore}/100`,
    `Communication:    ${report.communication}/100`,
    `Technical Depth:  ${report.technicalDepth}/100`,
    `Confidence:       ${report.confidence}/100`,
    "",
    "EXECUTIVE SUMMARY",
    "------------------------------------------",
    report.summary || "Session completed.",
    "",
  ];

  if (report.feedback.length > 0) {
    lines.push("QUESTIONS, YOUR ANSWERS & CORRECTIONS");
    lines.push("------------------------------------------");
    report.feedback.forEach((fb, idx) => {
      lines.push(`Q${idx + 1}: ${fb.question || "Interview Question"}`);
      if (fb.whatYouSaid) lines.push(`What you said:   ${fb.whatYouSaid}`);
      if (fb.strongerAnswer) lines.push(`Stronger answer: ${fb.strongerAnswer}`);
      lines.push("");
    });
  }

  if (report.transcript.length > 0) {
    lines.push("FULL CONVERSATION TRANSCRIPT");
    lines.push("------------------------------------------");
    report.transcript.forEach((t) => {
      lines.push(`${t.role === "assistant" ? "Mera" : "You"}: ${t.content}`);
    });
    lines.push("");
  }

  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `${safeSlug(report.title)}-scorecard.txt`);
}

/**
 * 2. Export as print-ready PDF
 */
export function downloadReportPdf(report: ExportableReport) {
  const win = window.open("", "_blank");
  if (!win) return;

  const feedbackHtml = report.feedback.length
    ? report.feedback
        .map(
          (fb, idx) => `
          <div class="qa-card">
            <div class="q-title">Q${idx + 1}: ${escapeHtml(fb.question || "Interview Question")}</div>
            ${fb.whatYouSaid ? `<div class="said"><strong>What you said:</strong> ${escapeHtml(fb.whatYouSaid)}</div>` : ""}
            ${fb.strongerAnswer ? `<div class="better"><strong>Stronger answer / Correction:</strong> ${escapeHtml(fb.strongerAnswer)}</div>` : ""}
          </div>
        `
        )
        .join("")
    : `<p class="muted">No individual question feedback recorded.</p>`;

  const transcriptHtml = report.transcript.length
    ? report.transcript
        .map(
          (t) => `
          <div class="turn">
            <span class="speaker">${t.role === "assistant" ? "Mera" : "You"}:</span>
            <span>${escapeHtml(t.content)}</span>
          </div>
        `
        )
        .join("")
    : "";

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(report.title)} — Mera Scorecard</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 780px; margin: 32px auto; padding: 0 20px; color: #2A1650; line-height: 1.55; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2A1650; padding-bottom: 14px; margin-bottom: 20px; }
    .eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #7B57E0; font-weight: 700; }
    h1 { font-size: 22px; margin: 4px 0 2px; }
    .meta { font-size: 12px; color: #54486B; }
    .overall { text-align: right; }
    .overall-num { font-size: 32px; font-weight: 800; line-height: 1; }
    .scores { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0; }
    .score-box { background: #F6F3FC; border: 1px solid #E2D9F7; border-radius: 8px; padding: 12px; }
    .score-label { font-size: 11px; color: #54486B; font-weight: 600; }
    .score-val { font-size: 18px; font-weight: 800; margin-top: 2px; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #7B57E0; margin: 22px 0 10px; border-bottom: 1px solid #E8E2F4; padding-bottom: 4px; }
    .summary { background: #FAF8FE; border: 1px solid #E8E2F4; border-radius: 8px; padding: 14px; font-size: 13px; color: #3D2E5C; }
    .qa-card { border: 1px solid #E5DFF2; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; page-break-inside: avoid; }
    .q-title { font-weight: 700; font-size: 13px; margin-bottom: 6px; }
    .said { font-size: 12.5px; color: #54486B; margin-bottom: 6px; }
    .better { font-size: 12.5px; color: #065F46; background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 6px; padding: 8px 10px; }
    .turn { font-size: 12px; margin-bottom: 6px; color: #3D2E5C; }
    .speaker { font-weight: 700; color: #2A1650; }
    .muted { font-size: 12px; color: #7B718F; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="eyebrow">EtellyAI · Mera Interview Scorecard</div>
      <h1>${escapeHtml(report.title)}</h1>
      <div class="meta">${escapeHtml(report.purpose === "education" ? "Education & Exam Prep" : "Job Interview")} · ${escapeHtml(report.mode)} · ${escapeHtml(report.difficulty)} · ${escapeHtml(report.dateLabel)}</div>
    </div>
    <div class="overall">
      <div class="overall-num">${report.overallScore}<span style="font-size:14px;color:#7B718F">/100</span></div>
      <div class="eyebrow">Overall Score</div>
    </div>
  </div>

  <div class="scores">
    <div class="score-box"><div class="score-label">Communication</div><div class="score-val">${report.communication}/100</div></div>
    <div class="score-box"><div class="score-label">Technical Depth</div><div class="score-val">${report.technicalDepth}/100</div></div>
    <div class="score-box"><div class="score-label">Confidence</div><div class="score-val">${report.confidence}/100</div></div>
  </div>

  <h2>Executive Summary</h2>
  <div class="summary">${escapeHtml(report.summary)}</div>

  <h2>Questions, What You Said &amp; Corrections</h2>
  ${feedbackHtml}

  ${transcriptHtml ? `<h2>Full Conversation Transcript</h2>${transcriptHtml}` : ""}
</body>
</html>`);
  win.document.close();
  setTimeout(() => win.print(), 180);
}

// --- Minimal valid ZIP (store method) builder for genuine .docx files ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipStore(files: { path: string; content: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.path);
    const dataBytes = enc.encode(f.content);
    const crc = crc32(dataBytes);

    const lh = new Uint8Array(30 + nameBytes.length);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true);
    lhv.setUint16(4, 20, true);
    lhv.setUint16(6, 0, true);
    lhv.setUint16(8, 0, true); // store (uncompressed)
    lhv.setUint16(10, 0, true);
    lhv.setUint16(12, 0, true);
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, dataBytes.length, true);
    lhv.setUint32(22, dataBytes.length, true);
    lhv.setUint16(26, nameBytes.length, true);
    lhv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    const ch = new Uint8Array(46 + nameBytes.length);
    const chv = new DataView(ch.buffer);
    chv.setUint32(0, 0x02014b50, true);
    chv.setUint16(4, 20, true);
    chv.setUint16(6, 20, true);
    chv.setUint16(8, 0, true);
    chv.setUint16(10, 0, true);
    chv.setUint16(12, 0, true);
    chv.setUint16(14, 0, true);
    chv.setUint32(16, crc, true);
    chv.setUint32(20, dataBytes.length, true);
    chv.setUint32(24, dataBytes.length, true);
    chv.setUint16(28, nameBytes.length, true);
    chv.setUint16(30, 0, true);
    chv.setUint16(32, 0, true);
    chv.setUint16(34, 0, true);
    chv.setUint16(36, 0, true);
    chv.setUint32(38, 0, true);
    chv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + dataBytes.length;
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    out.set(p, pos);
    pos += p.length;
  }
  out.set(eocd, pos);
  return out;
}

function docParagraph(text: string, opts?: { bold?: boolean; sizeHalfPt?: number; colorHex?: string }): string {
  const rPrParts: string[] = [];
  if (opts?.bold) rPrParts.push("<w:b/>");
  if (opts?.sizeHalfPt) rPrParts.push(`<w:sz w:val="${opts.sizeHalfPt}"/>`);
  if (opts?.colorHex) rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
  const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join("")}</w:rPr>` : "";
  return `<w:p><w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

/**
 * 3. Download as genuine Microsoft Word (.docx)
 */
export function downloadReportDocx(report: ExportableReport) {
  const bodyParas: string[] = [
    docParagraph("ETELLYAI — MERA INTERVIEW SCORECARD", { bold: true, sizeHalfPt: 20, colorHex: "7B57E0" }),
    docParagraph(report.title, { bold: true, sizeHalfPt: 32, colorHex: "2A1650" }),
    docParagraph(
      `${report.purpose === "education" ? "Education & Exam Prep" : "Job Interview"} · ${report.mode} · ${report.difficulty} · ${report.dateLabel}`,
      { sizeHalfPt: 20, colorHex: "54486B" }
    ),
    docParagraph(""),
    docParagraph("SCORES", { bold: true, sizeHalfPt: 24, colorHex: "2A1650" }),
    docParagraph(
      `Overall Score: ${report.overallScore}/100   |   Communication: ${report.communication}/100   |   Technical Depth: ${report.technicalDepth}/100   |   Confidence: ${report.confidence}/100`,
      { bold: true, sizeHalfPt: 22 }
    ),
    docParagraph(""),
    docParagraph("EXECUTIVE SUMMARY", { bold: true, sizeHalfPt: 24, colorHex: "2A1650" }),
    docParagraph(report.summary || "Session completed.", { sizeHalfPt: 22 }),
    docParagraph(""),
  ];

  if (report.feedback.length > 0) {
    bodyParas.push(docParagraph("QUESTIONS, WHAT YOU SAID & CORRECTIONS", { bold: true, sizeHalfPt: 24, colorHex: "2A1650" }));
    report.feedback.forEach((fb, idx) => {
      bodyParas.push(docParagraph(`Q${idx + 1}: ${fb.question || "Interview Question"}`, { bold: true, sizeHalfPt: 22, colorHex: "2A1650" }));
      if (fb.whatYouSaid) {
        bodyParas.push(docParagraph(`What you said: ${fb.whatYouSaid}`, { sizeHalfPt: 21, colorHex: "54486B" }));
      }
      if (fb.strongerAnswer) {
        bodyParas.push(docParagraph(`Stronger answer / Correction: ${fb.strongerAnswer}`, { sizeHalfPt: 21, colorHex: "065F46" }));
      }
      bodyParas.push(docParagraph(""));
    });
  }

  if (report.transcript.length > 0) {
    bodyParas.push(docParagraph("FULL CONVERSATION TRANSCRIPT", { bold: true, sizeHalfPt: 24, colorHex: "2A1650" }));
    report.transcript.forEach((t) => {
      bodyParas.push(
        docParagraph(`${t.role === "assistant" ? "Mera" : "You"}: ${t.content}`, {
          sizeHalfPt: 20,
          colorHex: t.role === "assistant" ? "2A1650" : "54486B",
        })
      );
    });
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParas.join("\n    ")}
    <w:sectPr/>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zipBytes = buildZipStore([
    { path: "[Content_Types].xml", content: contentTypesXml },
    { path: "_rels/.rels", content: relsXml },
    { path: "word/document.xml", content: documentXml },
  ]);

  const blob = new Blob([zipBytes as unknown as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  triggerDownload(blob, `${safeSlug(report.title)}-scorecard.docx`);
}
