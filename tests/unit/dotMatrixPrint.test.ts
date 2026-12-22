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
  it('formats an 80-col (12 CPI) GST bill within 84 visible chars per line', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(2), {
      paperPreset: '80col-half',
      condensed: false,
      linesPerPage: 36,
      formFeed: true,
    });
    expect(pages.length).toBe(1);
    expect(pages[0]).toContain('NAFID SUPERMART');
    expect(pages[0]).toContain('POS1-1001');
    expect(pages[0]).toContain('Grand Total:');
    for (const line of pages[0].split('\n')) {
      const visible = line.replace(/\[\[BOLD:(.*?)\]\]/g, '$1');
      expect(visible.length).toBeLessThanOrEqual(84);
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
    const parsed = parsePrintFormat({ format: 'dot-matrix', dotMatrix: { paperPreset: '80col-full', condensed: true, modePosition: 'top' } });
    expect(parsed.format).toBe('dot-matrix');
    expect(parsed.dotMatrix?.paperPreset).toBe('80col-full');
    expect(parsed.dotMatrix?.condensed).toBe(true);
    expect(parsed.dotMatrix?.modePosition).toBe('top');
  });

  it('places Payment Mode: at top below heading while keeping Paid: at bottom when modePosition is top', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(1), {
      paperPreset: '80col-half',
      modePosition: 'top',
    });
    const text = pages[0];
    const modeMatches = text.match(/Payment Mode: CASH/g) || [];
    expect(modeMatches.length).toBe(1);
    const titleIdx = text.indexOf('TAX INVOICE');
    const modeIdx = text.indexOf('Payment Mode: CASH');
    const billNoIdx = text.indexOf('Bill No:');
    const grandTotalIdx = text.indexOf('Grand Total:');
    const paidIdx = text.indexOf('Paid: Rs.');
    expect(modeIdx).toBeGreaterThan(titleIdx);
    expect(modeIdx).toBeLessThan(billNoIdx);
    expect(paidIdx).toBeGreaterThan(grandTotalIdx);
  });

  it('places Payment Mode: and Paid: at bottom below Grand Total when modePosition is bottom', () => {
    const pages = generateDotMatrixPages(makeSampleReceipt(1), {
      paperPreset: '80col-half',
      modePosition: 'bottom',
    });
    const text = pages[0];
    const modeMatches = text.match(/Payment Mode: CASH/g) || [];
    expect(modeMatches.length).toBe(1);
    expect(text.indexOf('Payment Mode: CASH')).toBeGreaterThan(text.indexOf('Grand Total:'));
    expect(text).toContain('Payment Mode: CASH  |  Paid: Rs.');
  });

  it('prints columns in exact order with Total row sums and blank Rate/Unit/Disc%', () => {
    const data: ReceiptData = {
      ...makeSampleReceipt(0),
      invoiceType: 'BILL_OF_SUPPLY',
      items: [
        { name: 'Glass plain 12mm extra wide sheet', quantity: 12.5, unit_price: 120, originalRate: 150, total: 1500, unit: 'Sqft' },
        { name: 'Glass plain 18mm', quantity: 2, unit_price: 200, originalRate: 200, total: 400, unit: 'Pcs' },
      ],
      subtotal: 1900,
      discount: 0,
      tax: 0,
      grandTotal: 1900,
      oldBalance: 500,
      receivedAmount: 400,
      paymentMethod: 'PARTIAL',
      salesmanName: 'Kiran',
      salesmanPhone: '9876500000',
      billSettings: { ...DEFAULT_BILL_SETTINGS, estimateMode: true },
    };
    const pages = generateDotMatrixPages(data, { paperPreset: '80col-half', modePosition: 'top' });
    const lines = pages[0].split('\n').map((l) => l.replace(/\[\[BOLD:(.*?)\]\]/g, '$1'));
    const header = lines.find((l) => l.includes('Item Description') && l.includes('MRP'))!;
    expect(header).toBeDefined();
    expect(header.indexOf('Sl')).toBeLessThan(header.indexOf('Item Description'));
    expect(header.indexOf('Item Description')).toBeLessThan(header.indexOf('MRP'));
    expect(header.indexOf('MRP')).toBeLessThan(header.indexOf('Rate'));
    expect(header.indexOf('Rate')).toBeLessThan(header.indexOf('Qty'));
    expect(header.indexOf('Qty')).toBeLessThan(header.indexOf('Unit'));
    expect(header.indexOf('Unit')).toBeLessThan(header.indexOf('Disc %'));
    expect(header.indexOf('Disc %')).toBeLessThan(header.indexOf('Disc Amt'));
    expect(header.indexOf('Disc Amt')).toBeLessThan(header.indexOf('Total'));

    const totalRow = lines.find((l) => l.trimStart().startsWith('Total') && l.includes('2275.00'))!;
    expect(totalRow).toBeDefined();
    expect(totalRow).toContain('14.5'); // Qty sum: 12.5 + 2
    expect(totalRow).toContain('375.00'); // Disc Amt sum: (150-120)*12.5
    expect(totalRow).toContain('1900.00'); // Total sum

    expect(pages[0]).toContain('Previous Balance: Rs. 500.00');
    expect(pages[0]).toContain('Total Outstanding: Rs. 2000.00'); // 500 + 1900 - 400
    expect(pages[0]).toContain('Salesman: Kiran; 9876500000');
    expect(pages[0]).toContain('Staff: Admin');

    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(84);
    }
  });

  it('omits Salesman cleanly when none selected and handles legacy bills without balance/MRP', () => {
    const legacy = makeSampleReceipt(1);
    delete legacy.oldBalance;
    delete legacy.salesmanName;
    delete legacy.salesmanPhone;
    legacy.paymentMethod = 'PENDING';
    legacy.receivedAmount = 0;
    const pages = generateDotMatrixPages(legacy, { paperPreset: '80col-half' });
    expect(pages[0]).not.toContain('Salesman:');
    expect(pages[0]).toContain('Previous Balance: Rs. 0.00');
    expect(pages[0]).toContain('Total Outstanding: Rs. 200.00');
  });

  it('does not duplicate the unit inside the Qty column when showPcsUnit is enabled', () => {
    const data: ReceiptData = {
      ...makeSampleReceipt(0),
      invoiceType: 'BILL_OF_SUPPLY',
      items: [
        { name: 'Glass plain 12mm', quantity: 30, unit_price: 135, originalRate: 150, total: 4050, unit: 'Pcs' },
      ],
      subtotal: 4050,
      discount: 0,
      tax: 0,
      grandTotal: 4050,
      billSettings: { ...DEFAULT_BILL_SETTINGS, showPcsUnit: true, estimateMode: true },
    };
    const pages = generateDotMatrixPages(data, { paperPreset: '80col-half' });
    const itemLine = pages[0].split('\n').find((l) => l.includes('Glass plain 12mm'))!;
    expect(itemLine).toBeDefined();
    expect(itemLine).not.toMatch(/30\s*(PCS|Pcs)\s+(PCS|Pcs)/i);
    expect(itemLine).toMatch(/30\s+Pcs\s+/);
  });
});
