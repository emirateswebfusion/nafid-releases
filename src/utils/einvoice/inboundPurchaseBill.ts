import type { EinvoiceInboundItem } from '../../data/cloud/einvoiceCloud';
import type { Party } from '../../data/parties';
import { isAllowedInPurchase } from '../../data/partyRoles';
import type { PurchaseSearchProduct } from '../../data/purchases';

export type InboundPaymentType = 'CASH' | 'CREDIT' | 'BANK_TRANSFER';

/** Matches an existing supplier party by TRN first, then by normalized name. */
export function matchSupplierParty(
  parties: readonly Party[],
  supplierName: string | null | undefined,
  supplierTrn: string | null | undefined,
): Party | null {
  const suppliers = parties.filter(p => !p.is_deleted && isAllowedInPurchase(p.party_type));
  const trn = (supplierTrn ?? '').trim();
  if (trn) {
    const byTrn = suppliers.find(p => (p.gstin ?? '').trim() === trn);
    if (byTrn) return byTrn;
  }
  const name = (supplierName ?? '').trim().toLowerCase();
  if (name) {
    const byName = suppliers.find(p => p.name.trim().toLowerCase() === name);
    if (byName) return byName;
  }
  return null;
}

/** Matches an existing product by normalized name (case-insensitive). */
export function matchProductForInboundLine(
  products: readonly PurchaseSearchProduct[],
  lineName: string,
): PurchaseSearchProduct | null {
  const clean = lineName.trim().toLowerCase();
  if (!clean) return null;
  return products.find(p => p.name.trim().toLowerCase() === clean) ?? null;
}

/** Maps a PINT AE UN/ECE unit code to a POS UOM label. */
export function mapUnitCodeToUom(unitCode: string): string {
  const code = unitCode.trim().toUpperCase();
  if (code === 'KGM') return 'Kgs';
  if (code === 'GRM') return 'Grams';
  if (code === 'LTR') return 'Ltrs';
  if (code === 'MTR') return 'Mtrs';
  if (code === 'FTK') return 'Sq Ft';
  return 'Pcs';
}

export interface InboundBillLineInput {
  item_id: string;
  product_id: string;
  name: string;
  quantity: number;
  purchase_price: number;
  total_amount: number;
  is_gst_applicable: number;
  tax_rate_percent: number;
  skip_stock_update: number;
}

export interface InboundPurchaseBillPayload {
  purchase_bill_id: string;
  tenant_id: string;
  bill_number: string;
  supplier_id: string;
  supplier_name: string;
  bill_date: string;
  invoice_number: string | null;
  notes: string;
  total_amount: number;
  bill_type: 'GST';
  payment_type: InboundPaymentType;
  is_interstate: boolean;
  items: InboundBillLineInput[];
}

export function buildPurchaseBillFromInbound(params: {
  item: EinvoiceInboundItem;
  purchaseBillId: string;
  tenantId: string;
  billNumber: string;
  billDate: string;
  supplierId: string;
  supplierName: string;
  paymentType: InboundPaymentType;
  updateStock: boolean;
  resolvedProductIds: readonly string[];
  makeId: () => string;
}): InboundPurchaseBillPayload {
  const { item, purchaseBillId, tenantId, billNumber, billDate, supplierId, supplierName, paymentType, updateStock, resolvedProductIds, makeId } = params;
  if (item.document_kind === 'CREDIT_NOTE') {
    throw new Error('Inbound credit notes cannot be converted to a purchase bill');
  }
  const items: InboundBillLineInput[] = item.lines.map((line, index) => {
    const qty = Number(line.quantity) || 1;
    const net = Number(line.netAmount) || 0;
    const unitPrice = qty > 0 ? net / qty : net;
    const vatRate = Number(line.vatRate) || 0;
    return {
      item_id: makeId(),
      product_id: resolvedProductIds[index] ?? makeId(),
      name: line.name.trim() || `Item ${index + 1}`,
      quantity: qty,
      purchase_price: unitPrice,
      total_amount: net,
      is_gst_applicable: vatRate > 0 ? 1 : 0,
      tax_rate_percent: vatRate,
      skip_stock_update: updateStock ? 0 : 1,
    };
  });

  const payable = Number(item.payable_amount) || items.reduce((sum, l) => sum + l.total_amount * (1 + l.tax_rate_percent / 100), 0);

  return {
    purchase_bill_id: purchaseBillId,
    tenant_id: tenantId,
    bill_number: billNumber,
    supplier_id: supplierId,
    supplier_name: supplierName.trim() || 'Supplier',
    bill_date: item.issue_date || billDate,
    invoice_number: item.document_number || null,
    notes: `Imported from UAE Peppol e-invoice (${item.asp_reference})`,
    total_amount: Math.round(payable * 100) / 100,
    bill_type: 'GST',
    payment_type: paymentType,
    is_interstate: false,
    items,
  };
}
