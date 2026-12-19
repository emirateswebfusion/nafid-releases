import { describe, it, expect } from 'vitest';
import { buildEscPDocument, sanitizeForEscP, ESCP_INIT, ESCP_FORM_FEED, ESCP_CONDENSED_ON } from '../../electron/hardware/escP';
import { generateDotMatrixPages } from '../../src/utils/print/dotMatrix/dotMatrixFormatter';
import { resolveDotMatrixConfig, toEscPOptions } from '../../src/utils/print/dotMatrix/dotMatrixConfig';
import { parsePrintFormat } from '../../src/utils/print/printFormatHelper';
import { DEFAULT_BILL_SETTINGS, type ReceiptData } from '../../src/utils/print/receiptGenerator';

function makeSampleReceipt(itemCount = 2): ReceiptData {
  const items = Array.from({ length: itemCount }, (_, i) => ({
    name: `Sample Product ${i + 1}`,
    quantity: 2,
    unit_price: 100,
    total: 200,
    hsn: '100630',
    tax_rate_percent: 5,
    cgst_amount: 4.76,
    sgst_amount: 4.76,
  }));
  const subtotal = itemCount * 200;
  return {
    shopName: 'Nafid Supermart',
    shopAddress: '123 MG Road, Kochi',
    shopPhone: '9876543210',
    shopGstin: '32AAAAA1111A1Z1',
    shopState: 'KL',
    invoiceNumber: 'POS1-1001',
    date: '16/12/2026 10:30 AM',
    billerName: 'Admin',
    items,
    subtotal,
    tax: itemCount * 9.52,
    cgst: itemCount * 4.76,
    sgst: itemCount * 4.76,
    discount: 0,
    grandTotal: subtotal,
    paymentMethod: 'CASH',
    receivedAmount: subtotal,
    balanceAmount: 0,
    invoiceType: 'GST',
    customerName: 'Rahul',
    customerPhone: '9999988888',
    billSettings: { ...DEFAULT_BILL_SETTINGS },
  };
}

describe('ESC/P driver & sanitizer', () => {
  it('sanitizes currency, unicode boxes, QR markers, and normalizes CRLF', () => {
    const raw = '┌──┐\nTotal: ₹250.00\n[[QR:upi://pay]]\n[[BOLD:GRAND TOTAL]]';
    const clean = sanitizeForEscP(raw);
    expect(clean).toContain('+--+\r\n');
    expect(clean).toContain('Total: Rs.250.00\r\n');
    expect(clean).not.toContain('[[QR:');
    expect(clean).toContain('[[BOLD:GRAND TOTAL]]');
  });

  it('builds ESC/P buffer with init, condensed, page length, bold, and form feed', () => {
    const buf = buildEscPDocument(['Page 1 [[BOLD:TEST]]'], {
      draftMode: true,
      pitch: 'condensed',
      linesPerPage: 36,
      formFeed: true,
    });
    expect(buf.subarray(0, 2)).toEqual(ESCP_INIT);
    expect(buf.includes(ESCP_CONDENSED_ON)).toBe(true);
    expect(buf.includes(Buffer.from([0x1B, 0x43, 36]))).toBe(true);
    expect(buf.includes(Buffer.from([0x1B, 0x45]))).toBe(true);
    expect(buf.includes(Buffer.from([0x1B, 0x46]))).toBe(true);
    expect(buf.includes(ESCP_FORM_FEED)).toBe(true);
  });

  it('omits form feed and appends tear-off lines when formFeed is false', () => {
    const buf = buildEscPDocument(['Roll line'], { formFeed: false, feedLinesAfter: 3 });
    expect(buf.includes(ESCP_FORM_FEED)).toBe(false);
    expect(buf.toString('ascii')).toContain('Roll line\r\n\r\n\r\n');
  });
});

describe('Dot matrix bill formatter', () => {
  it('formats an 80-col (12 CPI) GST bill within 88 visible chars per line', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(2), {
      paperPreset: '80col-half',
      condensed: false,
      linesPerPage: 36,
      formFeed: true,
    });
    expect(pages.length).toBe(1);
    expect(pages[0]).toContain('NAFID SUPERMART');
    expect(pages[0]).toContain('POS1-1001');
    expect(pages[0]).toContain('GRAND TOTAL');
    for (const line of pages[0].split('\n')) {
      const visible = line.replace(/\[\[BOLD:(.*?)\]\]/g, '$1');
      expect(visible.length).toBeLessThanOrEqual(88);
    }
  });

  it('includes HSN and Tax Amt columns in 120-col condensed mode', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(1), {
      paperPreset: '80col-half',
      condensed: true,
      linesPerPage: 36,
      formFeed: true,
    });
    expect(pages[0]).toContain('HSN');
    expect(pages[0]).toContain('Tax Amt');
    expect(pages[0]).toContain('100630');
    for (const line of pages[0].split('\n')) {
      const visible = line.replace(/\[\[BOLD:(.*?)\]\]/g, '$1');
      expect(visible.length).toBeLessThanOrEqual(120);
    }
  });

  it('uses 12 CPI for 80-col presets so 80 chars fit inside tractor-feed margins', () => {
    const half = toEscPOptions(resolveDotMatrixConfig({ paperPreset: '80col-half', condensed: false }));
    const wide = toEscPOptions(resolveDotMatrixConfig({ paperPreset: '136col-wide', condensed: false }));
    const cond = toEscPOptions(resolveDotMatrixConfig({ paperPreset: '80col-half', condensed: true }));
    expect(half.pitch).toBe('12cpi');
    expect(wide.pitch).toBe('10cpi');
    expect(cond.pitch).toBe('condensed');
  });

  it('paginates long bills across multiple continuous forms', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(25), {
      paperPreset: '80col-half',
      condensed: false,
      linesPerPage: 24,
      formFeed: true,
    });
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]).toContain('Continued on Page 2');
    expect(pages[1]).toContain('Cont. Page 2');
  });

  it('delegates 76mm-roll preset to 42-col thermal receipt text', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(1), {
      paperPreset: '76mm-roll',
      formFeed: false,
    });
    expect(pages.length).toBe(1);
    expect(pages[0]).toContain('POS1-1001');
  });

  it('parses dot-matrix format in parsePrintFormat', () => {
    const parsed = parsePrintFormat({ format: 'dot-matrix', dotMatrix: { paperPreset: '80col-full', condensed: true } });
    expect(parsed.format).toBe('dot-matrix');
    expect(parsed.dotMatrix?.paperPreset).toBe('80col-full');
    expect(parsed.dotMatrix?.condensed).toBe(true);
  });
});
