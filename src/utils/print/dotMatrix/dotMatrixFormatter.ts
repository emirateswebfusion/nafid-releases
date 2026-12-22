import { getCurrencyPrefix } from '../../localization/storeProfile';
import {
  formatPrintItem,
  getDocumentTitle,
  getEffectiveBillSettings,
  numberToIndianWords,
  type ReceiptData,
} from '../receipt/receiptCore';
import { generateReceiptText } from '../receipt/receiptText';
import { getDotMatrixColumns, resolveDotMatrixConfig, type DotMatrixConfig } from './dotMatrixConfig';

function asciiCurrency(): string {
  const raw = getCurrencyPrefix();
  return raw === '₹' ? 'Rs.' : raw;
}

function padR(text: string, width: number): string {
  if (width <= 0) return '';
  return text.length >= width ? text.slice(0, width) : text + ' '.repeat(width - text.length);
}

function padL(text: string, width: number): string {
  if (width <= 0) return '';
  return text.length >= width ? text.slice(0, width) : ' '.repeat(width - text.length) + text;
}

function center(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text + ' '.repeat(width - text.length - left);
}

function wrapLines(text: string, width: number): string[] {
  if (!text) return [''];
  if (width <= 0 || text.length <= width) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const out: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current ? `${current} ${word}` : word).length <= width) {
      current = current ? `${current} ${word}` : word;
    } else {
      if (current) out.push(current);
      if (word.length > width) {
        let rest = word;
        while (rest.length > width) {
          out.push(rest.slice(0, width));
          rest = rest.slice(width);
        }
        current = rest;
      } else {
        current = word;
      }
    }
  }
  if (current) out.push(current);
  return out;
}

function twoCol(left: string, right: string, width: number): string {
  if (!left) return padL(right, width);
  if (!right) return padR(left, width);
  const maxLeft = Math.max(1, width - right.length - 1);
  const l = left.length > maxLeft ? left.slice(0, maxLeft) : left;
  const gap = Math.max(1, width - l.length - right.length);
  return `${l}${' '.repeat(gap)}${right}`;
}

function formatQtyTotal(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '');
}

function formatPaymentModeText(data: ReceiptData): string {
  return data.paymentMethod ? `Payment Mode: ${data.paymentMethod}` : '';
}

function formatPaidText(data: ReceiptData, curr: string): string {
  return data.receivedAmount !== undefined ? `Paid: ${curr} ${data.receivedAmount.toFixed(2)}` : '';
}

interface ColumnDef {
  sl: number;
  name: number;
  hsn: number;
  mrp: number;
  rate: number;
  qty: number;
  unit: number;
  discPct: number;
  discAmt: number;
  taxPct: number;
  taxAmt: number;
  total: number;
}

function getColumnLayout(cols: number, showWideGstCols: boolean): ColumnDef {
  if (showWideGstCols) {
    // 12 columns separated by 11 spaces: 3+8+8+8+6+4+6+8+6+9+11 = 77 + 11 = 88 -> at 120 cols, name = 32
    const fixed = 3 + 8 + 8 + 8 + 6 + 4 + 6 + 8 + 6 + 9 + 11 + 11;
    const name = Math.max(24, cols - fixed);
    return { sl: 3, name, hsn: 8, mrp: 8, rate: 8, qty: 6, unit: 4, discPct: 6, discAmt: 8, taxPct: 6, taxAmt: 9, total: 11 };
  }
  // Standard 9 columns in requested order:
  // Sl | Item Description | MRP | Rate | Qty | Unit | Disc % | Disc Amt | Total
  // Separated by 8 spaces: 3+8+8+6+4+6+8+11 = 54 + 8 = 62 -> at 88 cols, name = 26
  const fixed = 3 + 8 + 8 + 6 + 4 + 6 + 8 + 11 + 8;
  const name = Math.max(20, cols - fixed);
  return { sl: 3, name, hsn: 0, mrp: 8, rate: 8, qty: 6, unit: 4, discPct: 6, discAmt: 8, taxPct: 0, taxAmt: 0, total: 11 };
}

/**
 * Formats an invoice / receipt into 1 or more plain-text pages sized for a dot matrix printer.
 * - `76mm-roll` delegates to `generateReceiptText` (42 cols, single continuous roll).
 * - `80col-half` (88 cols @ 12 CPI), `80col-full` (88 cols @ 12 CPI), and `136col-wide` (136 cols @ 10 CPI)
 *   produce structured tabular pages with column totals, balance summary, configurable `Mode:` placement,
 *   optional Salesman info, and automatic form pagination when `formFeed` is enabled.
 */
export function generateDotMatrixPages(
  data: ReceiptData,
  rawConfig?: Partial<DotMatrixConfig> | null,
  thermalStyle = 'boxed'
): string[] {
  const cfg = resolveDotMatrixConfig(rawConfig);
  if (cfg.paperPreset === '76mm-roll') {
    const rollText = generateReceiptText(data, 7.6, 42, thermalStyle);
    return [rollText];
  }

  const cols = getDotMatrixColumns(cfg);
  const isGst = data.invoiceType === 'GST' || Boolean(data.isB2B);
  const bs = getEffectiveBillSettings(data.billSettings, isGst);
  const printFullName = bs.printFullName !== false;
  const curr = asciiCurrency();
  const sep = '-'.repeat(cols);
  const dSep = '='.repeat(cols);
  const showWideGstCols = cols >= 120 && isGst;
  const layout = getColumnLayout(cols, showWideGstCols);
  const paymentModeText = formatPaymentModeText(data);
  const paidText = formatPaidText(data, curr);
  const modeAtTop = cfg.modePosition === 'top';

  const formatRow = (values: {
    sl: string;
    name: string;
    hsn?: string;
    mrp: string;
    rate: string;
    qty: string;
    unit: string;
    discPct: string;
    discAmt: string;
    taxPct?: string;
    taxAmt?: string;
    total: string;
  }): string => {
    const parts = [
      padR(values.sl, layout.sl),
      padR(values.name, layout.name),
    ];
    if (showWideGstCols) parts.push(padR(values.hsn ?? '', layout.hsn));
    parts.push(
      padL(values.mrp, layout.mrp),
      padL(values.rate, layout.rate),
      padL(values.qty, layout.qty),
      padR(values.unit, layout.unit),
      padL(values.discPct, layout.discPct),
      padL(values.discAmt, layout.discAmt),
    );
    if (showWideGstCols) {
      parts.push(
        padL(values.taxPct ?? '', layout.taxPct),
        padL(values.taxAmt ?? '', layout.taxAmt),
      );
    }
    parts.push(padL(values.total, layout.total));
    return parts.join(' ');
  };

  const buildHeaderLines = (continuationPage?: number): string[] => {
    const lines: string[] = [];
    const docTitle = getDocumentTitle(data.invoiceType, false, bs.estimateMode, data.isB2B, bs.nonGstBillTitle);
    if (bs.showShopName !== false && data.shopName) {
      lines.push(`[[BOLD:${center(data.shopName.toUpperCase(), cols)}]]`);
    }
    if (!continuationPage) {
      if (bs.showShopAddress !== false && data.shopAddress) {
        for (const l of wrapLines(data.shopAddress, cols)) lines.push(center(l, cols));
      }
      const contactParts: string[] = [];
      if (bs.showPhone !== false && data.shopPhone) contactParts.push(`Ph: ${data.shopPhone}`);
      if (bs.showShopGstin !== false && data.shopGstin) contactParts.push(`GSTIN: ${data.shopGstin}`);
      if (bs.showShopState !== false && data.shopState) contactParts.push(`State: ${data.shopState}`);
      if (contactParts.length > 0) lines.push(center(contactParts.join('  |  '), cols));
    }
    lines.push(dSep);
    const titleText = continuationPage ? `${docTitle} (Cont. Page ${continuationPage})` : docTitle;
    lines.push(`[[BOLD:${center(titleText, cols)}]]`);
    if (modeAtTop && paymentModeText && !continuationPage) {
      lines.push(center(paymentModeText, cols));
    }
    lines.push(sep);

    const invLeft = `Bill No: ${data.invoiceNumber}${data.isReprint ? ' (REPRINT)' : ''}`;
    const invRight = `Date: ${data.date}`;
    lines.push(twoCol(invLeft, invRight, cols));

    if (!continuationPage) {
      const custParts: string[] = [];
      if (bs.showCustomerName !== false && data.customerName) custParts.push(`Customer: ${data.customerName}`);
      if (bs.showCustomerPhone !== false && data.customerPhone) custParts.push(`Ph: ${data.customerPhone}`);
      const staffRight = bs.showBillerName !== false && data.billerName ? `Staff: ${data.billerName}` : '';
      if (custParts.length > 0 || staffRight) {
        lines.push(twoCol(custParts.join('  '), staffRight, cols));
      }
      if (bs.showCustomerAddress !== false && data.customerAddress) {
        for (const l of wrapLines(`Address: ${data.customerAddress}`, cols)) lines.push(l);
      }
      const custTaxParts: string[] = [];
      if (bs.showCustomerGstin !== false && data.customerGstin) custTaxParts.push(`Cust GSTIN: ${data.customerGstin}`);
      if (bs.showCustomerState !== false && data.customerState) custTaxParts.push(`State: ${data.customerState}`);
      if (custTaxParts.length > 0) lines.push(custTaxParts.join('  |  '));
      if (bs.showDescription !== false && (data.description || data.notes)) {
        const note = (data.description || data.notes || '').trim();
        if (note) lines.push(`Note: ${note}`);
      }
    }

    lines.push(sep);
    lines.push(
      formatRow({
        sl: 'Sl',
        name: 'Item Description',
        hsn: 'HSN',
        mrp: 'MRP',
        rate: 'Rate',
        qty: 'Qty',
        unit: 'Unit',
        discPct: 'Disc %',
        discAmt: 'Disc Amt',
        taxPct: 'Tax%',
        taxAmt: 'Tax Amt',
        total: 'Total',
      })
    );
    lines.push(sep);
    return lines;
  };

  let sumMrp = 0;
  let sumQty = 0;
  let sumDiscAmt = 0;
  let sumTotal = 0;

  // Build item rows (each item is 1+ lines)
  const itemBlocks: string[][] = data.items.map((item, idx) => {
    const fmt = formatPrintItem(item, bs);
    const qtyNum = Number(item.quantity ?? item.qty ?? 1) || 0;
    const rateNum = Number(item.unit_price ?? item.unitPrice ?? 0) || 0;
    const mrpUnit = item.originalRate != null && Number(item.originalRate) > 0
      ? Number(item.originalRate)
      : rateNum;
    const lineTotal = Number(item.total ?? item.totalPrice ?? qtyNum * rateNum) || 0;
    const discAmt = mrpUnit > rateNum ? (mrpUnit - rateNum) * qtyNum : 0;
    const discPct = mrpUnit > rateNum && mrpUnit > 0 ? ((mrpUnit - rateNum) / mrpUnit) * 100 : 0;
    const unitLabel = (item.unit || (item.billing_type === 'WEIGHT' ? 'Kg' : 'Pcs')).toString().trim();
    // Strip any unit suffix added by formatPrintItem so it is not duplicated beside the Unit column.
    const qtyDisplay = fmt.displayQty.replace(/\s*[A-Za-z./]+$/, '').trim() || formatQtyTotal(qtyNum);
    const taxRate = Number(item.tax_rate_percent ?? item.gst_percent ?? 0);
    const taxAmt = (Number(item.cgst_amount || 0) + Number(item.sgst_amount || 0) + Number(item.igst_amount || 0))
      || (isGst && taxRate > 0 ? (lineTotal * taxRate) / (100 + taxRate) : 0);
    const hsn = (item.hsn || item.hsn_code || item.hsn_sac_code || '').toString().trim();

    sumMrp += mrpUnit * qtyNum;
    sumQty += qtyNum;
    sumDiscAmt += discAmt;
    sumTotal += lineTotal;

    const nameLines = printFullName
      ? wrapLines(item.name || '', layout.name)
      : [padR(item.name || '', layout.name)];

    const block: string[] = [];
    nameLines.forEach((nl, li) => {
      if (li === 0) {
        block.push(
          formatRow({
            sl: String(idx + 1),
            name: nl,
            hsn: hsn || '-',
            mrp: mrpUnit.toFixed(2),
            rate: fmt.displayRate,
            qty: qtyDisplay,
            unit: unitLabel,
            discPct: discPct > 0 ? `${discPct.toFixed(1)}%` : '-',
            discAmt: discAmt > 0 ? discAmt.toFixed(2) : '-',
            taxPct: taxRate > 0 ? `${taxRate.toFixed(1)}%` : '-',
            taxAmt: taxAmt > 0 ? taxAmt.toFixed(2) : '-',
            total: fmt.displayTotal,
          })
        );
      } else {
        block.push(`${' '.repeat(layout.sl + 1)}${nl}`);
      }
    });

    if (fmt.pcsInfo) {
      block.push(`${' '.repeat(layout.sl + 1)}Pcs: ${fmt.pcsInfo}`);
    }
    return block;
  });

  // Table column totals row (MRP, Qty, Disc Amt, Total; Rate, Unit, Disc % left blank)
  const totalsRowLine = formatRow({
    sl: '',
    name: 'Total',
    hsn: '',
    mrp: sumMrp.toFixed(2),
    rate: '',
    qty: formatQtyTotal(sumQty),
    unit: '',
    discPct: '',
    discAmt: sumDiscAmt > 0 ? sumDiscAmt.toFixed(2) : '0.00',
    taxPct: '',
    taxAmt: '',
    total: sumTotal.toFixed(2),
  });

  // Summary & Balance section
  const totalDeductions = (data.scrapDeduction || 0) + (data.returnDeduction || 0);
  const netPayable = Math.max(0, data.grandTotal - totalDeductions);
  const prevBalance = Number(data.oldBalance) || 0;
  const paidNow = data.receivedAmount !== undefined
    ? Number(data.receivedAmount)
    : (String(data.paymentMethod || '').toUpperCase() === 'PENDING' ? 0 : netPayable);
  const totalOutstanding = data.customerBalance !== undefined && data.customerBalance !== null
    ? Math.max(0, Number(data.customerBalance))
    : Math.max(0, prevBalance + netPayable - paidNow);

  const footerLines: string[] = [
    sep,
    `[[BOLD:${totalsRowLine}]]`,
    sep,
  ];

  // Right side: Subtotal, Discount, (Tax), Grand Total
  // Left side: Previous Balance, Total Outstanding
  const rightSummary: string[] = [`Subtotal: ${curr} ${data.subtotal.toFixed(2)}`];
  if (data.discount > 0) {
    const dLabel = data.discountType === 'PERCENTAGE' && data.discountValue
      ? `Discount (${data.discountValue}%):`
      : 'Discount:';
    rightSummary.push(`${dLabel} -${curr} ${data.discount.toFixed(2)}`);
  } else {
    rightSummary.push(`Discount: ${curr} 0.00`);
  }
  if (data.pointsRedeemedDiscount && data.pointsRedeemedDiscount > 0) {
    rightSummary.push(`Points Redeemed: -${curr} ${data.pointsRedeemedDiscount.toFixed(2)}`);
  }
  if (isGst && (data.tax > 0 || (data.cgst || 0) > 0 || (data.sgst || 0) > 0 || (data.igst || 0) > 0)) {
    rightSummary.push(`Total Tax: ${curr} ${data.tax.toFixed(2)}`);
  }

  const leftSummary: string[] = [
    `Previous Balance: ${curr} ${prevBalance.toFixed(2)}`,
    `Total Outstanding: ${curr} ${totalOutstanding.toFixed(2)}`,
  ];

  const summaryRows = Math.max(leftSummary.length, rightSummary.length);
  for (let i = 0; i < summaryRows; i++) {
    footerLines.push(twoCol(leftSummary[i] ?? '', rightSummary[i] ?? '', cols));
  }

  const amountWords = numberToIndianWords(totalDeductions > 0 ? netPayable : data.grandTotal);
  footerLines.push(dSep);
  footerLines.push(`[[BOLD:${twoCol(amountWords, `Grand Total: ${curr} ${data.grandTotal.toFixed(2)}`, cols)}]]`);
  if (data.scrapDeduction && data.scrapDeduction > 0) {
    footerLines.push(twoCol('', `Scrap Deduction: -${curr} ${data.scrapDeduction.toFixed(2)}`, cols));
  }
  if (data.returnDeduction && data.returnDeduction > 0) {
    footerLines.push(twoCol('', `Return Credit: -${curr} ${data.returnDeduction.toFixed(2)}`, cols));
  }
  if (totalDeductions > 0) {
    footerLines.push(`[[BOLD:${twoCol('', `Net Payable: ${curr} ${netPayable.toFixed(2)}`, cols)}]]`);
  }
  footerLines.push(dSep);

  // Keep Paid Amount at the bottom; include Payment Mode at bottom only when modePosition is 'bottom'.
  const bottomPayLine = modeAtTop
    ? paidText
    : [paymentModeText, paidText].filter(Boolean).join('  |  ');
  if (bottomPayLine) {
    footerLines.push(bottomPayLine);
  }

  if (bs.instructions) {
    for (const instrLine of bs.instructions.split('\n')) {
      if (instrLine.trim()) footerLines.push(instrLine.trim());
    }
  }

  const salesmanLabel = data.salesmanName
    ? `Salesman: ${data.salesmanName}${data.salesmanPhone ? `; ${data.salesmanPhone}` : ''}`
    : '';
  if (bs.showAuthorisedSignatory !== false) {
    footerLines.push('');
    footerLines.push(twoCol('Customer Signature', bs.showForShopName && data.shopName ? `For ${data.shopName}` : 'Authorised Signatory', cols));
  }
  if (salesmanLabel) {
    footerLines.push(twoCol('', salesmanLabel, cols));
  }
  footerLines.push(center('Thank you! Visit Again.', cols));

  // Single-page fast path if formFeed is off or linesPerPage <= 0
  if (!cfg.formFeed || cfg.linesPerPage <= 0) {
    return [[...buildHeaderLines(), ...itemBlocks.flat(), ...footerLines].join('\n')];
  }

  // Paginate across continuous forms of `cfg.linesPerPage` lines
  const maxLines = cfg.linesPerPage;
  const pages: string[] = [];
  let pageNum = 1;
  let currentLines = buildHeaderLines();

  for (let i = 0; i < itemBlocks.length; i++) {
    const block = itemBlocks[i];
    const isLastItem = i === itemBlocks.length - 1;
    const reserve = isLastItem ? 0 : 2;
    if (currentLines.length + block.length + reserve > maxLines && currentLines.length > 5) {
      currentLines.push(sep);
      currentLines.push(padL(`Continued on Page ${pageNum + 1}...`, cols));
      pages.push(currentLines.join('\n'));
      pageNum += 1;
      currentLines = buildHeaderLines(pageNum);
    }
    currentLines.push(...block);
  }

  if (currentLines.length + footerLines.length > maxLines && currentLines.length > 5) {
    currentLines.push(sep);
    currentLines.push(padL(`Totals on Page ${pageNum + 1}...`, cols));
    pages.push(currentLines.join('\n'));
    pageNum += 1;
    currentLines = buildHeaderLines(pageNum);
  }

  currentLines.push(...footerLines);
  pages.push(currentLines.join('\n'));

  return pages;
}
