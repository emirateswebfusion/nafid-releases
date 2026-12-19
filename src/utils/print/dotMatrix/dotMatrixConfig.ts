import type { DotMatrixPrintOptions } from '../../../data/printing';

export type DotMatrixPaperPreset = '80col-half' | '80col-full' | '136col-wide' | '76mm-roll';

export interface DotMatrixConfig {
  paperPreset: DotMatrixPaperPreset;
  /** Condensed 17.1 CPI (~132 cols) on 80-col paper for full GST columns. */
  condensed: boolean;
  /** High-speed Draft mode (true) vs NLQ (false). */
  draftMode: boolean;
  /** Physical form length in lines (used for ESC C n & pagination). */
  linesPerPage: number;
  /** Emit Form Feed (0x0C) after each page (false for 76mm roll tear-off). */
  formFeed: boolean;
  /** Extra blank lines after roll print when formFeed is false. */
  feedLinesAfter: number;
  /** Placement of payment Mode line: 'top' (below document title) or 'bottom' (below Grand Total). */
  modePosition: 'top' | 'bottom';
}

export const DEFAULT_DOT_MATRIX_CONFIG: DotMatrixConfig = {
  paperPreset: '80col-half',
  condensed: false,
  draftMode: true,
  linesPerPage: 36,
  formFeed: true,
  feedLinesAfter: 5,
  modePosition: 'bottom',
};

export interface DotMatrixPresetMeta {
  id: DotMatrixPaperPreset;
  label: string;
  description: string;
  defaultLinesPerPage: number;
  defaultFormFeed: boolean;
  supportsCondensed: boolean;
}

export const DOT_MATRIX_PRESETS: DotMatrixPresetMeta[] = [
  {
    id: '80col-half',
    label: '80-Col Half Page (8" x 6")',
    description: 'Standard 6-inch continuous GST / BOS stationery',
    defaultLinesPerPage: 36,
    defaultFormFeed: true,
    supportsCondensed: true,
  },
  {
    id: '80col-full',
    label: '80-Col Full Page (8" x 11"/12")',
    description: 'Full-length continuous A4 / Letter stationery',
    defaultLinesPerPage: 66,
    defaultFormFeed: true,
    supportsCondensed: true,
  },
  {
    id: '136col-wide',
    label: '136-Col Wide Carriage (15" x 11")',
    description: 'Wide-carriage dot matrix at 10 CPI',
    defaultLinesPerPage: 66,
    defaultFormFeed: true,
    supportsCondensed: false,
  },
  {
    id: '76mm-roll',
    label: '76mm Impact Roll (3" Receipt)',
    description: 'Continuous 3-inch impact roll (e.g. Epson TM-U220)',
    defaultLinesPerPage: 0,
    defaultFormFeed: false,
    supportsCondensed: false,
  },
];

export function resolveDotMatrixConfig(raw?: Partial<DotMatrixConfig> | null): DotMatrixConfig {
  const presetId = (raw?.paperPreset && DOT_MATRIX_PRESETS.some((p) => p.id === raw.paperPreset))
    ? raw.paperPreset
    : DEFAULT_DOT_MATRIX_CONFIG.paperPreset;
  const meta = DOT_MATRIX_PRESETS.find((p) => p.id === presetId) ?? DOT_MATRIX_PRESETS[0];

  const condensed = meta.supportsCondensed ? Boolean(raw?.condensed) : false;
  const draftMode = raw?.draftMode !== undefined ? Boolean(raw.draftMode) : true;
  const formFeed = raw?.formFeed !== undefined ? Boolean(raw.formFeed) : meta.defaultFormFeed;
  const rawLines = Number(raw?.linesPerPage);
  const linesPerPage = Number.isFinite(rawLines) && rawLines > 0
    ? Math.max(12, Math.min(127, Math.round(rawLines)))
    : meta.defaultLinesPerPage;
  const rawFeedAfter = Number(raw?.feedLinesAfter);
  const feedLinesAfter = Number.isFinite(rawFeedAfter) && rawFeedAfter >= 0
    ? Math.min(20, Math.round(rawFeedAfter))
    : 5;
  const modePosition: 'top' | 'bottom' = raw?.modePosition === 'top' ? 'top' : 'bottom';

  return {
    paperPreset: presetId,
    condensed,
    draftMode,
    linesPerPage,
    formFeed,
    feedLinesAfter,
    modePosition,
  };
}

/** Returns the character column width for the given dot matrix configuration. */
export function getDotMatrixColumns(cfg: DotMatrixConfig): number {
  if (cfg.paperPreset === '76mm-roll') return 42;
  if (cfg.paperPreset === '136col-wide') return 136;
  // At 12 CPI, 88 chars = 7.33", utilizing the printable width inside tractor-feed margins.
  return cfg.condensed ? 120 : 88;
}

/** Maps frontend DotMatrixConfig into Electron ESC/P transport options. */
export function toEscPOptions(cfg: DotMatrixConfig): DotMatrixPrintOptions {
  const isRoll = cfg.paperPreset === '76mm-roll';
  const isWideCarriage = cfg.paperPreset === '136col-wide';
  const pitch: DotMatrixPrintOptions['pitch'] =
    !isRoll && !isWideCarriage && cfg.condensed
      ? 'condensed'
      : (!isRoll && !isWideCarriage ? '12cpi' : '10cpi');
  return {
    draftMode: cfg.draftMode,
    pitch,
    lineSpacing: '6lpi',
    linesPerPage: cfg.formFeed && cfg.linesPerPage > 0 ? cfg.linesPerPage : undefined,
    formFeed: cfg.formFeed,
    feedLinesAfter: cfg.feedLinesAfter,
  };
}
