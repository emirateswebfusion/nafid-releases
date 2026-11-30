import { moneyScale } from './moneyRounding';
import { resolveLinePrice } from './linePricing';

/** Invoice line rates already include catalog and cashier adjustments. Apply only the invoice discount. */
export function priceReturnSource(unitPrice: number, taxAmount: number, subtotal: number, discount: number) {
  const ratio = subtotal > 0 ? Math.min(1, Math.max(0, discount / subtotal)) : 0;
  return { unit_price: resolveLinePrice({ discount_percent: ratio * 100 }, unitPrice).unitRate,
    rawUnitPrice: unitPrice, tax_amount: taxAmount * (1 - ratio) };
}

/**
 * Resolve return source pricing for an invoice line.
 * Bill of Supply / Estimate bills never expose separate GST/tax in return summaries:
 * - If `unit_price` already includes BOS tax (inclusive BOS breakup, where raw items total > stored net subtotal),
 *   drop `tax_amount` so it is not double-counted on top of `unit_price`.
 * - If BOS tax was exclusive, fold it into `unit_price` so the exact paid amount is refunded without a tax line.
 */
export function priceReturnSourceForInvoice(
  item: { unit_price?: number | string | null; quantity?: number | string | null; tax_amount?: number | string | null },
  invoice: { invoice_type?: string | null; subtotal?: number | string | null; tax_total?: number | string | null; discount_total?: number | string | null; points_redeemed_discount?: number | string | null },
  rawItemsTotal: number,
) {
  const invSubtotal = Number(invoice.subtotal) || rawItemsTotal;
  const invDiscount = (Number(invoice.discount_total) || 0) + (Number(invoice.points_redeemed_discount) || 0);
  const unitPrice = Number(item.unit_price) || 0;
  const taxAmount = Number(item.tax_amount) || 0;
  const qty = Number(item.quantity) || 0;

  const invType = (invoice.invoice_type || '').toUpperCase();
  if (invType === 'BILL_OF_SUPPLY' || invType === 'ESTIMATE') {
    const isInclusiveBosTax = (Number(invoice.tax_total) || 0) > 0 && rawItemsTotal > invSubtotal + 0.01;
    const effectiveUnitPrice = !isInclusiveBosTax && taxAmount > 0 && qty > 0 ? unitPrice + taxAmount / qty : unitPrice;
    return priceReturnSource(effectiveUnitPrice, 0, invSubtotal, invDiscount);
  }

  return priceReturnSource(unitPrice, taxAmount, invSubtotal, invDiscount);
}

interface ReturnLine {
  isReturnItem?: boolean;
  quantity: number | string;
  originalUnitPrice?: number;
  originalQuantity?: number;
  originalTaxAmount?: number;
  rawUnitPrice?: number;
}
const round2 = (value: number) => Math.round((value + Number.EPSILON) * moneyScale()) / moneyScale();

/** Prorate the stored invoice tax, including zero-tax and BOS lines, instead of today's catalog tax rate. */
export function priceReturnLine(item: ReturnLine) {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const originalQuantity = Number(item.originalQuantity) || 0;
  const unit_price = Number(item.originalUnitPrice) || 0;
  const total = round2(unit_price * quantity);
  const tax_amount = round2(originalQuantity > 0 ? (Number(item.originalTaxAmount) || 0) * quantity / originalQuantity : 0);
  return { unit_price, total, tax_amount };
}

export function totalReturnLines(items: ReturnLine[]) {
  const lines = items.filter(i => i.isReturnItem);
  const subtotal = round2(lines.reduce((sum, item) => sum + priceReturnLine(item).total, 0));
  const tax = round2(lines.reduce((sum, item) => sum + priceReturnLine(item).tax_amount, 0));
  const original = round2(lines.reduce((sum, item) => sum + (item.rawUnitPrice ?? item.originalUnitPrice ?? 0) * Math.max(0, Number(item.quantity) || 0), 0));
  return { subtotal, tax, total: round2(subtotal + tax), original, discount: round2(Math.max(0, original - subtotal)) };
}
