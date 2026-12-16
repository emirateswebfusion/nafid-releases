import { DEFAULT_BILL_SETTINGS } from '../../utils/print/receiptGenerator';
import { DEFAULT_DOT_MATRIX_CONFIG, resolveDotMatrixConfig } from '../../utils/print/dotMatrix/dotMatrixConfig';
import type { PrintFormatConfig } from '../../utils/print/printFormatHelper';
import type { SettingsFormState } from './hooks/useSettingsFormState';

export function parseLoadedPrintFormat(
  rawPrintFmt: unknown,
  quotationGstEnabled: unknown,
  receiptWidthCm: number | string | null | undefined
) {
  let finalPrintFmt: 'thermal' | 'a4' | 'half-a4' | 'dot-matrix' = 'thermal';
  let finalDotMatrix = { ...DEFAULT_DOT_MATRIX_CONFIG };
  let finalPrintWidth = 80;
  let finalThermalStyle: SettingsFormState['thermalStyle'] = 'boxed';
  let finalA4Style: SettingsFormState['a4Style'] = 'standard';
  let finalA5Orientation: 'horizontal' | 'vertical' = 'horizontal';
  let finalShowOffers = true;
  let finalShowPriceOverrideMrp = true;
  let finalOpenCashDrawer = false;
  let finalReceiptFont = 'courier';
  let finalBillSettings = { ...DEFAULT_BILL_SETTINGS };
  let finalScrapBillSettings = { ...DEFAULT_BILL_SETTINGS };
  let resolvedReceiptWidthCm = receiptWidthCm ?? undefined;

  if (rawPrintFmt && typeof rawPrintFmt === 'object') {
    const printFmt = rawPrintFmt as Partial<PrintFormatConfig>;
    if (printFmt.format === 'a4' || printFmt.format === 'half-a4' || printFmt.format === 'thermal' || printFmt.format === 'dot-matrix') {
      finalPrintFmt = printFmt.format;
    }
    if (printFmt.dotMatrix) {
      finalDotMatrix = resolveDotMatrixConfig(printFmt.dotMatrix);
    }
    if (printFmt.a5Orientation === 'vertical' || printFmt.a5Orientation === 'horizontal') {
      finalA5Orientation = printFmt.a5Orientation;
    }
    finalPrintWidth = Number(printFmt.width) || Math.round((Number(receiptWidthCm) || 8.0) * 10);
    if (printFmt.thermalStyle) {
      finalThermalStyle = printFmt.thermalStyle as SettingsFormState['thermalStyle'];
    } else if (printFmt.format === 'thermal' && printFmt.style) {
      finalThermalStyle = printFmt.style as SettingsFormState['thermalStyle'];
    }
    if (printFmt.a4Style) {
      finalA4Style = printFmt.a4Style as SettingsFormState['a4Style'];
    } else if (printFmt.format === 'a4' && printFmt.style) {
      finalA4Style = printFmt.style as SettingsFormState['a4Style'];
    }
    resolvedReceiptWidthCm = finalPrintWidth / 10;
    if (printFmt.showProductOffers !== undefined) finalShowOffers = Boolean(printFmt.showProductOffers);
    if (printFmt.showPriceOverrideMrp !== undefined) finalShowPriceOverrideMrp = Boolean(printFmt.showPriceOverrideMrp);
    if (printFmt.openCashDrawerOnPending !== undefined) finalOpenCashDrawer = Boolean(printFmt.openCashDrawerOnPending);
    if (printFmt.receiptFont) finalReceiptFont = printFmt.receiptFont;
    if (printFmt.billSettings) finalBillSettings = { ...DEFAULT_BILL_SETTINGS, ...printFmt.billSettings };
    if (quotationGstEnabled !== undefined) {
      finalBillSettings.quotationGstEnabled = quotationGstEnabled !== 'false' && quotationGstEnabled !== false;
    }
    if (printFmt.scrapBillSettings) finalScrapBillSettings = { ...DEFAULT_BILL_SETTINGS, ...printFmt.scrapBillSettings };
  }

  return {
    finalPrintFmt,
    finalDotMatrix,
    finalPrintWidth,
    finalThermalStyle,
    finalA4Style,
    finalA5Orientation,
    finalShowOffers,
    finalShowPriceOverrideMrp,
    finalOpenCashDrawer,
    finalReceiptFont,
    finalBillSettings,
    finalScrapBillSettings,
    resolvedReceiptWidthCm,
  };
}
