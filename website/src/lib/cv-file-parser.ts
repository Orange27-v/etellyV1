/**
 * Client-side multi-format CV text extractor.
 * Supports: .pdf, .docx, .odt, .rtf, .txt, .md, .csv, .html, .htm, .json, .doc
 * Uses native browser DecompressionStream (zero external dependencies).
 */

export const SUPPORTED_CV_ACCEPT =
  ".pdf,.docx,.doc,.odt,.rtf,.txt,.md,.html,.htm,.csv,.json";

export interface ParsedCvFile {
  fileName: string;
  suggestedTitle: string;
  text: string;
  format: string;
}

async function inflateBytes(
  data: Uint8Array,
  format: "deflate" | "deflate-raw"
): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser decompression is unavailable.");
  }
  const stream = new DecompressionStream(format);
  const writer = stream.writable.getWriter();
  writer.write(data as unknown as BufferSource);
  writer.close();
  const ab = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Minimal ZIP entry reader for .docx (word/document.xml) and .odt (content.xml).
 */
async function readZipEntryText(
  buffer: ArrayBuffer,
  targetPath: string
): Promise<string | null> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8", { fatal: false });

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return null;

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  for (let entry = 0; entry < cdEntries; entry++) {
    if (cdOffset + 46 > bytes.length) break;
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;

    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (name !== targetPath) continue;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      return decoder.decode(rawSlice);
    }
    if (method === 8) {
      const inflated = await inflateBytes(rawSlice, "deflate-raw");
      return decoder.decode(inflated);
    }
    return null;
  }

  return null;
}

function xmlToPlainText(xml: string, paragraphTag: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  const paragraphs = Array.from(doc.getElementsByTagName(paragraphTag));
  if (paragraphs.length > 0) {
    return paragraphs
      .map((p) => (p.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  }
  return (doc.documentElement?.textContent || "")
    .replace(/\s+/g, " ")
    .trim();
}

function decodePdfLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[++i];
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "(" || next === ")" || next === "\\") out += next;
      else if (/[0-7]/.test(next)) {
        let oct = next;
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  // UTF-16BE BOM (FEFF)
  if (clean.toUpperCase().startsWith("FEFF")) {
    let out = "";
    for (let i = 4; i + 3 < clean.length; i += 4) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    return out;
  }
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out;
}

function extractTextFromPdfContent(content: string): string[] {
  const lines: string[] = [];
  const btRegex = /BT[\s\S]*?ET/g;
  const blocks = content.match(btRegex) || [content];

  for (const block of blocks) {
    const tokens: string[] = [];
    // Match (...) Tj or [(...) -120 (...)] TJ or <HEX> Tj
    const tjRegex = /\(((?:\\.|[^\\()])*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ|<([0-9A-Fa-f\s]+)>\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tjRegex.exec(block)) !== null) {
      if (m[1] !== undefined) {
        tokens.push(decodePdfLiteral(m[1]));
      } else if (m[2] !== undefined) {
        const inner = m[2];
        const partRegex = /\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>/g;
        let pm: RegExpExecArray | null;
        let joined = "";
        while ((pm = partRegex.exec(inner)) !== null) {
          if (pm[1] !== undefined) joined += decodePdfLiteral(pm[1]);
          else if (pm[2] !== undefined) joined += decodePdfHex(pm[2]);
        }
        if (joined) tokens.push(joined);
      } else if (m[3] !== undefined) {
        tokens.push(decodePdfHex(m[3]));
      }
    }
    const line = tokens.join(" ").replace(/\s+/g, " ").trim();
    if (line.length > 1) lines.push(line);
  }
  return lines;
}

async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const collected: string[] = [];

  // 1. Decompress FlateDecode streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const startIdx = match.index + match[0].indexOf("\n") + 1;
    const rawStr = match[1];
    const slice = bytes.subarray(startIdx, startIdx + rawStr.length);
    let textStream = "";
    try {
      const inflated = await inflateBytes(slice, "deflate");
      textStream = new TextDecoder("latin1").decode(inflated);
    } catch {
      textStream = rawStr;
    }
    collected.push(...extractTextFromPdfContent(textStream));
  }

  // 2. Fallback: uncompressed text objects outside streams
  if (collected.length === 0) {
    collected.push(...extractTextFromPdfContent(latin1));
  }

  return collected.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\tab/g, " ")
    .replace(/\\'[0-9a-fA-F]{2}/g, (m) =>
      String.fromCharCode(parseInt(m.slice(2), 16))
    )
    .replace(/\{\\\*[\s\S]*?\}/g, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractLegacyDocText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = "";
  let run = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      run += String.fromCharCode(b);
    } else {
      if (run.trim().length >= 4) out += run + "\n";
      run = "";
    }
  }
  if (run.trim().length >= 4) out += run;
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export async function parseCvFile(file: File): Promise<ParsedCvFile> {
  const ext = (file.name.split(".").pop() || "txt").toLowerCase();
  const suggestedTitle =
    file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "My CV";

  let text = "";

  if (ext === "docx") {
    const ab = await file.arrayBuffer();
    const xml = await readZipEntryText(ab, "word/document.xml");
    if (!xml) {
      throw new Error("Could not read DOCX document content.");
    }
    text = xmlToPlainText(xml, "w:p");
  } else if (ext === "odt") {
    const ab = await file.arrayBuffer();
    const xml = await readZipEntryText(ab, "content.xml");
    if (!xml) {
      throw new Error("Could not read ODT document content.");
    }
    text = xmlToPlainText(xml, "text:p");
  } else if (ext === "pdf") {
    const ab = await file.arrayBuffer();
    text = await extractPdfText(ab);
  } else if (ext === "rtf") {
    text = stripRtf(await file.text());
  } else if (ext === "html" || ext === "htm") {
    const html = await file.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    text = (doc.body?.textContent || "").replace(/\s+\n/g, "\n").trim();
  } else if (ext === "doc") {
    const ab = await file.arrayBuffer();
    text = extractLegacyDocText(ab);
  } else {
    text = (await file.text()).trim();
  }

  if (!text || text.length < 15) {
    throw new Error(
      `Could not extract readable text from "${file.name}". If this is a scanned image PDF, please upload a text-based PDF/DOCX or paste your CV text.`
    );
  }

  return {
    fileName: file.name,
    suggestedTitle,
    text,
    format: ext.toUpperCase(),
  };
}
