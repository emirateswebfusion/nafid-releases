import { bindBridge } from './client';

/** Current USB barcode-label batch returned by `hardware:getBulkPrintItems`. */
export interface BulkPrintItem {
  barcode: string;
  quantity: number;
  name?: string;
  price?: number;
  sp?: number;
  spType?: 'SP' | 'OFF';
}

export interface DotMatrixPrintOptions {
  draftMode?: boolean;
  pitch?: '10cpi' | '12cpi' | 'condensed';
  lineSpacing?: '6lpi' | '8lpi';
  linesPerPage?: number;
  formFeed?: boolean;
  feedLinesAfter?: number;
}

/** Receipt/A4/barcode/dot-matrix printing and the cash drawer kick. Channel catalog — the only way UI code reaches these IPC channels. */
export const printingApi = bindBridge({
  printReceipt: 'printReceipt',
  printDotMatrix: 'printDotMatrix',
  openCashDrawer: 'openCashDrawer',
  printBarcode: 'printBarcode',
  printBulkBarcodes: 'printBulkBarcodes',
  getBulkPrintItems: 'getBulkPrintItems',
  getReceiptText: 'getReceiptText',
  getA4Html: 'getA4Html',
  getPrinters: 'getPrinters',
  printReady: 'printReady',
  printA4Html: 'printA4Html',
  exportA4Pdf: 'exportA4Pdf',
});
