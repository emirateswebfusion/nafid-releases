import { printingApi } from '../../../data/printing';
import type { PrintFormatConfig } from '../printFormatHelper';
import type { ReceiptData } from '../receipt/receiptCore';
import { resolveDotMatrixConfig, toEscPOptions } from './dotMatrixConfig';
import { generateDotMatrixPages } from './dotMatrixFormatter';

/**
 * Formats and dispatches a bill directly to the configured dot matrix printer
 * using raw ESC/P commands (bypassing Chromium HTML rasterization).
 */
export async function printDotMatrixBill(
  tenantId: string,
  receiptData: ReceiptData,
  printFmt: PrintFormatConfig
): Promise<{ success: boolean; error?: string; skipped?: boolean }> {
  const cfg = resolveDotMatrixConfig(printFmt.dotMatrix);
  const thermalStyle = printFmt.thermalStyle || 'boxed';
  const pages = generateDotMatrixPages(receiptData, cfg, thermalStyle);
  return printingApi.printDotMatrix(tenantId || 'global', pages, toEscPOptions(cfg));
}
