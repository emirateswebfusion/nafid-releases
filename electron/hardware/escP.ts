/**
 * ESC/P (Epson Standard Code for Printers) command builder and text sanitizer
 * for 9-pin / 24-pin dot matrix printers (Epson LX/LQ, TVS MSP, Wipro, Star, etc.).
 */

export const ESCP_INIT = Buffer.from([0x1B, 0x40]); // ESC @ — Initialize printer
export const ESCP_DRAFT = Buffer.from([0x1B, 0x78, 0x00]); // ESC x 0 — High-speed Draft mode
export const ESCP_NLQ = Buffer.from([0x1B, 0x78, 0x01]); // ESC x 1 — Near Letter Quality
export const ESCP_10CPI = Buffer.from([0x1B, 0x50]); // ESC P — 10 CPI (80 cols on 8")
export const ESCP_12CPI = Buffer.from([0x1B, 0x4D]); // ESC M — 12 CPI (96 cols on 8")
export const ESCP_CONDENSED_ON = Buffer.from([0x0F]); // SI — 17.1 CPI (~136 cols on 8")
export const ESCP_CONDENSED_OFF = Buffer.from([0x12]); // DC2 — Cancel condensed mode
export const ESCP_BOLD_ON = Buffer.from([0x1B, 0x45]); // ESC E — Emphasized (bold) ON
export const ESCP_BOLD_OFF = Buffer.from([0x1B, 0x46]); // ESC F — Emphasized (bold) OFF
export const ESCP_LINE_SPACING_1_6 = Buffer.from([0x1B, 0x32]); // ESC 2 — 1/6" line spacing (default 6 LPI)
export const ESCP_LINE_SPACING_1_8 = Buffer.from([0x1B, 0x30]); // ESC 0 — 1/8" line spacing (8 LPI)
export const ESCP_FORM_FEED = Buffer.from([0x0C]); // FF — Advance to top of next form

export interface EscPOptions {
  /** Use high-speed Draft mode (default true). Set false for NLQ. */
  draftMode?: boolean;
  /** Characters per inch / condensed mode: '10cpi' (80 col), '12cpi' (96 col), or 'condensed' (132-136 col). */
  pitch?: '10cpi' | '12cpi' | 'condensed';
  /** Line spacing: '6lpi' (1/6") or '8lpi' (1/8"). */
  lineSpacing?: '6lpi' | '8lpi';
  /** Physical form length in lines (1..127). Sends ESC C n when provided (e.g., 36 for 6" half-page at 6 LPI). */
  linesPerPage?: number;
  /** Emit Form Feed (0x0C) after each page (true for continuous/cut-sheet, false for 76mm roll tear-off). */
  formFeed?: boolean;
  /** Extra blank CR+LF lines to feed after the last page when formFeed is false. */
  feedLinesAfter?: number;
}

const UNICODE_ASCII_MAP: Record<string, string> = {
  '₹': 'Rs.',
  '€': 'EUR ',
  '£': 'GBP ',
  '¥': 'JPY ',
  '–': '-',
  '—': '-',
  '−': '-',
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '×': 'x',
  '÷': '/',
  '•': '*',
  '·': '.',
  '…': '...',
  '┌': '+',
  '┐': '+',
  '└': '+',
  '┘': '+',
  '├': '+',
  '┤': '+',
  '┬': '+',
  '┴': '+',
  '┼': '+',
  '─': '-',
  '━': '=',
  '│': '|',
  '┃': '|',
  '═': '=',
  '║': '|',
  '█': '#',
  '▀': '^',
  '▄': ',',
  '\u00A0': ' ',
};

const ARABIC_CHAR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_ALL = new RegExp(ARABIC_CHAR.source, 'g');
const isArabicLabelLine = (line: string) =>
  line.startsWith(' ') && ARABIC_CHAR.test(line) && !/[A-Za-z]/.test(line.replace(ARABIC_ALL, ''));

/**
 * Normalizes bill text to pure printable ASCII with CRLF line endings for ESC/P printers.
 * Preserves `[[BOLD:...]]` markers so `encodeEscPTextWithBold` can emit ESC E / ESC F bytes.
 */
export function sanitizeForEscP(text: string): string {
  const withoutQr = text.replace(/\[\[QR:[^\]]+\]\]\s*/g, '');
  const withoutProminent = withoutQr.replace(/\[\[PROMINENT:([^\]]+)\]\]/g, '$1');
  const withoutArabic = withoutProminent
    .split(/\r?\n/)
    .filter((line) => !isArabicLabelLine(line))
    .join('\n');

  let out = '';
  for (const ch of withoutArabic) {
    if (ch === '\r') continue;
    if (ch === '\n') {
      out += '\r\n';
      continue;
    }
    if (ch === '\t') {
      out += '  ';
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7E) {
      out += ch;
    } else if (UNICODE_ASCII_MAP[ch] !== undefined) {
      out += UNICODE_ASCII_MAP[ch];
    } else {
      out += '?';
    }
  }
  return out;
}

/** Encodes sanitized text, turning `[[BOLD:...]]` spans into ESC E / ESC F sequences. */
function encodeEscPTextWithBold(sanitized: string): Buffer {
  const parts: Buffer[] = [];
  const regex = /\[\[BOLD:(.*?)\]\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sanitized)) !== null) {
    if (match.index > lastIndex) {
      parts.push(Buffer.from(sanitized.slice(lastIndex, match.index), 'ascii'));
    }
    parts.push(ESCP_BOLD_ON, Buffer.from(match[1], 'ascii'), ESCP_BOLD_OFF);
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < sanitized.length) {
    parts.push(Buffer.from(sanitized.slice(lastIndex), 'ascii'));
  }

  return Buffer.concat(parts);
}

/** Builds a complete ESC/P binary buffer ready for a raw printer spooler or TCP/9100 socket. */
export function buildEscPDocument(pages: string[], options: EscPOptions = {}): Buffer {
  const {
    draftMode = true,
    pitch = '10cpi',
    lineSpacing = '6lpi',
    linesPerPage,
    formFeed = true,
    feedLinesAfter = 5,
  } = options;

  const header: Buffer[] = [
    ESCP_INIT,
    draftMode ? ESCP_DRAFT : ESCP_NLQ,
    lineSpacing === '8lpi' ? ESCP_LINE_SPACING_1_8 : ESCP_LINE_SPACING_1_6,
    ESCP_CONDENSED_OFF,
  ];

  if (pitch === '12cpi') {
    header.push(ESCP_12CPI);
  } else if (pitch === 'condensed') {
    header.push(ESCP_10CPI, ESCP_CONDENSED_ON);
  } else {
    header.push(ESCP_10CPI);
  }

  if (linesPerPage && Number.isFinite(linesPerPage) && linesPerPage >= 1) {
    const clamped = Math.max(1, Math.min(127, Math.round(linesPerPage)));
    header.push(Buffer.from([0x1B, 0x43, clamped]));
  }

  const body: Buffer[] = [];
  const validPages = pages.length > 0 ? pages : [''];

  validPages.forEach((page, idx) => {
    const sanitized = sanitizeForEscP(page);
    body.push(encodeEscPTextWithBold(sanitized));

    if (formFeed) {
      body.push(ESCP_FORM_FEED);
    } else if (idx < validPages.length - 1) {
      body.push(Buffer.from('\r\n\r\n', 'ascii'));
    }
  });

  if (!formFeed && feedLinesAfter > 0) {
    body.push(Buffer.from('\r\n'.repeat(Math.min(20, Math.max(1, feedLinesAfter))), 'ascii'));
  }

  // Reset condensed/bold state cleanly at job end
  const footer: Buffer[] = [ESCP_BOLD_OFF, ESCP_CONDENSED_OFF];

  return Buffer.concat([...header, ...body, ...footer]);
}
