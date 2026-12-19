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
  const maxLeft = Math.max(1, width - right.length - 1);
  const l = left.length > maxLeft ? left.slice(0, maxLeft) : left;
  const gap = Math.max(1, width - l.length - right.length);
  return `${l}${' '.repeat(gap)}${right}`;
}

interface ColumnDef {
  sl: number;
  name: number;
  hsn: number;
  qty: number;
  rate: number;
  disc: number;
  taxPct: number;
  taxAmt: number;
  total: number;
}

function getColumnLayout(cols: number, isGst: boolean): ColumnDef {
  if (cols >= 120) {
    // Wide / Condensed layout (120 or 136 chars)
    // 9 columns separated by single spaces (8 spaces)
    const fixed = 4 + 8 + 9 + 10 + 9 + 7 + 11 + 13 + 8; // = 79
    const name = Math.max(24, cols - fixed);
    return { sl: 4, name, hsn: 8, qty: 9, rate: 10, disc: 9, taxPct: 7, taxAmt: 11, total: 13 };
  }
  if (isGst) {
    // 7 columns separated by 6 spaces: 3 + 8 + 10 + 6 + 8 + 12 + 6 = 53; at 88 cols -> name = 35
    const name = Math.max(24, cols - 53);
    return { sl: 3, name, hsn: 0, qty: 8, rate: 10, disc: 8, taxPct: 6, taxAmt: 0, total: 12 };
  }
  // Non-GST / BOS: 6 columns separated by 5 spaces: 3 + 8 + 10 + 8 + 12 + 5 = 46; at 88 cols -> name = 42
  const name = Math.max(28, cols - 46);
  return { sl: 3, name, hsn: 0, qty: 8, rate: 10, disc: 8, taxPct: 0, taxAmt: 0, total: 12 };
}

/**
 * Formats an invoice / receipt into 1 or more plain-text pages sized for a dot matrix printer.
 * - `76mm-roll` delegates to `generateReceiptText` (42 cols, single continuous roll).
 * - `80col-half`, `80col-full`, and `136col-wide` produce structured tabular pages with
 *   automatic form pagination when `formFeed` is enabled and `linesPerPage > 0`.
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
  const layout = getColumnLayout(cols, isGst);
  const isWide = cols >= 120;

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
    if (isWide) {
      lines.push(
        [
          padR('Sl', layout.sl),
          padR('Item Description', layout.name),
          padR('HSN', layout.hsn),
          padL('Qty', layout.qty),
          padL('Rate', layout.rate),
          padL('Disc', layout.disc),
          padL('Tax%', layout.taxPct),
          padL('Tax Amt', layout.taxAmt),
          padL('Amount', layout.total),
        ].join(' ')
      );
    } else if (isGst) {
      lines.push(
        [
          padR('Sl', layout.sl),
          padR('Item Description', layout.name),
          padL('Qty', layout.qty),
          padL('Rate', layout.rate),
          padL('Tax%', layout.taxPct),
          padL('Disc', layout.disc),
          padL('Amount', layout.total),
        ].join(' ')
      );
    } else {
      lines.push(
        [
          padR('Sl', layout.sl),
          padR('Item Description', layout.name),
          padL('Qty', layout.qty),
          padL('Rate', layout.rate),
          padL('Disc', layout.disc),
          padL('Amount', layout.total),
        ].join(' ')
      );
    }
    lines.push(sep);
    return lines;
  };

  // Build item rows (each item is 1+ lines)
  const itemBlocks: string[][] = data.items.map((item, idx) => {
    const fmt = formatPrintItem(item, bs);
    const qtyNum = Number(item.quantity ?? item.qty ?? 1) || 0;
    const unitPrice = Number(item.unit_price ?? item.unitPrice ?? 0) || 0;
    const origRate = item.originalRate != null ? Number(item.originalRate) : unitPrice;
    const lineDisc = origRate > unitPrice ? (origRate - unitPrice) * qtyNum : 0;
    const discText = lineDisc > 0 ? lineDisc.toFixed(2) : '-';
    const taxRate = Number(item.tax_rate_percent ?? item.gst_percent ?? 0);
    const lineTotal = Number(item.total ?? item.totalPrice ?? 0) || 0;
    const taxAmt = (Number(item.cgst_amount || 0) + Number(item.sgst_amount || 0) + Number(item.igst_amount || 0))
      || (isGst && taxRate > 0 ? (lineTotal * taxRate) / (100 + taxRate) : 0);
    const hsn = (item.hsn || item.hsn_code || item.hsn_sac_code || '').toString().trim();

    const nameLines = printFullName
      ? wrapLines(item.name || '', layout.name)
      : [padR(item.name || '', layout.name)];

    const block: string[] = [];
    nameLines.forEach((nl, li) => {
      if (li === 0) {
        if (isWide) {
          block.push(
            [
              padR(String(idx + 1), layout.sl),
              padR(nl, layout.name),
              padR(hsn || '-', layout.hsn),
              padL(fmt.displayQty, layout.qty),
              padL(fmt.displayRate, layout.rate),
              padL(discText, layout.disc),
              padL(taxRate > 0 ? `${taxRate.toFixed(1)}%` : '-', layout.taxPct),
              padL(taxAmt > 0 ? taxAmt.toFixed(2) : '-', layout.taxAmt),
              padL(fmt.displayTotal, layout.total),
            ].join(' ')
          );
        } else if (isGst) {
          block.push(
            [
              padR(String(idx + 1), layout.sl),
              padR(nl, layout.name),
              padL(fmt.displayQty, layout.qty),
              padL(fmt.displayRate, layout.rate),
              padL(taxRate > 0 ? `${taxRate.toFixed(1)}%` : '-', layout.taxPct),
              padL(discText, layout.disc),
              padL(fmt.displayTotal, layout.total),
            ].join(' ')
          );
        } else {
          block.push(
            [
              padR(String(idx + 1), layout.sl),
              padR(nl, layout.name),
              padL(fmt.displayQty, layout.qty),
              padL(fmt.displayRate, layout.rate),
              padL(discText, layout.disc),
              padL(fmt.displayTotal, layout.total),
            ].join(' ')
          );
        }
      } else {
        block.push(`${' '.repeat(layout.sl + 1)}${nl}`);
      }
    });

    if (fmt.pcsInfo) {
      block.push(`${' '.repeat(layout.sl + 1)}Pcs: ${fmt.pcsInfo}`);
    }
    return block;
  });

  // Build totals & footer lines
  const footerLines: string[] = [sep];
  footerLines.push(twoCol(`Total Items: ${data.items.length}`, `Subtotal: ${curr} ${data.subtotal.toFixed(2)}`, cols));

  if (data.discount > 0) {
    const dLabel = data.discountType === 'PERCENTAGE' && data.discountValue
      ? `Discount (${data.discountValue}%):`
      : 'Discount:';
    footerLines.push(twoCol('', `${dLabel} -${curr} ${data.discount.toFixed(2)}`, cols));
  }
  if (data.pointsRedeemedDiscount && data.pointsRedeemedDiscount > 0) {
    footerLines.push(twoCol('', `Points Redeemed: -${curr} ${data.pointsRedeemedDiscount.toFixed(2)}`, cols));
  }
  if (isGst && (data.tax > 0 || (data.cgst || 0) > 0 || (data.sgst || 0) > 0 || (data.igst || 0) > 0)) {
    const taxParts: string[] = [];
    if ((data.cgst || 0) > 0) taxParts.push(`CGST: ${data.cgst!.toFixed(2)}`);
    if ((data.sgst || 0) > 0) taxParts.push(`SGST: ${data.sgst!.toFixed(2)}`);
    if ((data.igst || 0) > 0) taxParts.push(`IGST: ${data.igst!.toFixed(2)}`);
    if (taxParts.length === 0) taxParts.push(`Tax: ${data.tax.toFixed(2)}`);
    footerLines.push(twoCol(taxParts.join('  |  '), `Total Tax: ${curr} ${data.tax.toFixed(2)}`, cols));
  }

  const totalDeductions = (data.scrapDeduction || 0) + (data.returnDeduction || 0);
  const netPayable = Math.max(0, data.grandTotal - totalDeductions);
  const amountWords = numberToIndianWords(totalDeductions > 0 ? netPayable : data.grandTotal);

  footerLines.push(dSep);
  footerLines.push(`[[BOLD:${twoCol(amountWords, `GRAND TOTAL: ${curr} ${data.grandTotal.toFixed(2)}`, cols)}]]`);
  if (data.scrapDeduction && data.scrapDeduction > 0) {
    footerLines.push(twoCol('', `Scrap Deduction: -${curr} ${data.scrapDeduction.toFixed(2)}`, cols));
  }
  if (data.returnDeduction && data.returnDeduction > 0) {
    footerLines.push(twoCol('', `Return Credit: -${curr} ${data.returnDeduction.toFixed(2)}`, cols));
  }
  if (totalDeductions > 0) {
    footerLines.push(`[[BOLD:${twoCol('', `NET PAYABLE: ${curr} ${netPayable.toFixed(2)}`, cols)}]]`);
  }
  footerLines.push(dSep);

  // Payment & balance
  const payParts: string[] = [];
  if (data.paymentMethod) payParts.push(`Mode: ${data.paymentMethod}`);
  if (data.receivedAmount !== undefined) payParts.push(`Paid: ${curr} ${data.receivedAmount.toFixed(2)}`);
  if (data.balanceAmount !== undefined && data.balanceAmount > 0) payParts.push(`Balance: ${curr} ${data.balanceAmount.toFixed(2)}`);
  if (payParts.length > 0) footerLines.push(payParts.join('  |  '));

  if (bs.instructions) {
    for (const instrLine of bs.instructions.split('\n')) {
      if (instrLine.trim()) footerLines.push(instrLine.trim());
    }
  }
  if (bs.showAuthorisedSignatory !== false) {
    footerLines.push('');
    footerLines.push(twoCol('Customer Signature', bs.showForShopName && data.shopName ? `For ${data.shopName}` : 'Authorised Signatory', cols));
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
    const reserve = isLastItem ? 0 : 2; // reserve space for "Continued..." footer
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
