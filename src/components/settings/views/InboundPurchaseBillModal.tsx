import { useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { FilePlus2, Loader2 } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { einvoiceCloud, type EinvoiceInboundItem } from '../../../data/cloud/einvoiceCloud';
import { partiesApi, type Party } from '../../../data/parties';
import { productsApi } from '../../../data/products';
import { purchasesApi, type PurchaseSearchProduct } from '../../../data/purchases';
import { useAuthStore } from '../../../store/authStore';
import { formatCurrency } from '../../../utils/pricing/money';
import { getStoreBusinessDate } from '../../../utils/time/timezoneHelper';
import {
  buildPurchaseBillFromInbound,
  mapUnitCodeToUom,
  matchProductForInboundLine,
  matchSupplierParty,
  type InboundPaymentType,
} from '../../../utils/einvoice/inboundPurchaseBill';

interface Props {
  item: EinvoiceInboundItem | null;
  onClose: () => void;
  onConverted: (inboundId: string, purchaseBillId: string) => void;
}

/** Review dialog to convert a received Peppol supplier e-invoice into a POS Purchase Bill. */
export function InboundPurchaseBillModal({ item, onClose, onConverted }: Props) {
  const { tenantId, userId, userName } = useAuthStore();

  const [matchedSupplier, setMatchedSupplier] = useState<Party | null>(null);
  const [matchedProducts, setMatchedProducts] = useState<(PurchaseSearchProduct | null)[]>([]);
  const [paymentType, setPaymentType] = useState<InboundPaymentType>('CREDIT');
  const [updateStock, setUpdateStock] = useState(true);
  const [loadingLookup, setLoadingLookup] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBillId, setSavedBillId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const createdSupplierIdRef = useRef<string | null>(null);
  const createdProductIdsRef = useRef<Record<number, string>>({});

  useEffect(() => {
    if (!item || !tenantId) return;
    let active = true;

    void (async () => {
      try {
        const parties = await partiesApi.getParties(tenantId, false);
        const supplier = matchSupplierParty(parties, item.supplier_name, item.supplier_trn);
        const productMatches = await Promise.all(
          item.lines.map(async (line) => {
            const candidates = await purchasesApi.getPurchaseBillProducts({
              tenant_id: tenantId,
              search: line.name.trim(),
              limit: 10,
            });
            return matchProductForInboundLine(candidates, line.name);
          }),
        );
        if (active) {
          setMatchedSupplier(supplier);
          setMatchedProducts(productMatches);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to inspect local suppliers and products');
      } finally {
        if (active) setLoadingLookup(false);
      }
    })();

    return () => { active = false; };
  }, [item, tenantId]);

  if (!item) return null;

  const handleConfirm = async () => {
    if (!tenantId) {
      setError('Active shop tenant is required to create a purchase bill.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (savedBillId) {
        await einvoiceCloud.setInboundStatus(item.inbound_id, 'RECORDED', savedBillId);
        onConverted(item.inbound_id, savedBillId);
        onClose();
        return;
      }

      let supplierId = matchedSupplier?.party_id ?? createdSupplierIdRef.current ?? '';
      const supplierName = (matchedSupplier?.name || item.supplier_name || 'Supplier').trim();

      if (!supplierId) {
        supplierId = uuidv4();
        const partyRes = await partiesApi.addParty({
          party_id: supplierId,
          tenant_id: tenantId,
          name: supplierName,
          phone: null,
          address: null,
          gstin: item.supplier_trn || null,
          balance: 0,
          balance_type: 'PAYABLE',
          party_type: 'SUPPLIER',
          notes: 'Created from UAE Peppol e-invoice',
          created_by: userId,
          created_by_name: userName || undefined,
        });
        if (partyRes && !partyRes.success) {
          throw new Error(partyRes.error || 'Could not create supplier');
        }
        createdSupplierIdRef.current = supplierId;
      }

      const resolvedProductIds: string[] = [];
      for (let i = 0; i < item.lines.length; i++) {
        const existing = matchedProducts[i];
        if (existing) {
          resolvedProductIds.push(existing.product_id);
          continue;
        }
        if (createdProductIdsRef.current[i]) {
          resolvedProductIds.push(createdProductIdsRef.current[i]);
          continue;
        }
        const line = item.lines[i];
        const qty = Number(line.quantity) > 0 ? Number(line.quantity) : 1;
        const net = Number(line.netAmount) || 0;
        const unitPrice = qty > 0 ? net / qty : net;
        const vatRate = Number(line.vatRate) || 0;
        const newProductId = uuidv4();
        const prodRes = await productsApi.addProduct({
          product_id: newProductId,
          tenant_id: tenantId,
          name: line.name.trim() || `Inbound Item ${i + 1}`,
          base_price: Math.round(unitPrice * (1 + vatRate / 100) * 100) / 100,
          purchase_price: Math.round(unitPrice * 100) / 100,
          is_gst_applicable: vatRate > 0 ? 1 : 0,
          tax_rate_percent: vatRate,
          uom: mapUnitCodeToUom(line.unitCode),
          current_stock: 0,
        });
        if (!prodRes.success) {
          throw new Error(prodRes.error || `Could not create product "${line.name}"`);
        }
        const resolvedId = prodRes.product_id ?? newProductId;
        createdProductIdsRef.current[i] = resolvedId;
        resolvedProductIds.push(resolvedId);
      }

      let billNumber = `AUTO-${Date.now()}`;
      try {
        const numRes = await purchasesApi.getNextPurchaseBillNumber({ tenant_id: tenantId, bill_type: 'GST' });
        if (numRes?.success && numRes.billNumber) billNumber = numRes.billNumber;
      } catch {
        // Keep AUTO fallback
      }

      const purchaseBillId = uuidv4();
      const payload = buildPurchaseBillFromInbound({
        item,
        purchaseBillId,
        tenantId,
        billNumber,
        billDate: getStoreBusinessDate(),
        supplierId,
        supplierName,
        paymentType,
        updateStock,
        resolvedProductIds,
        makeId: uuidv4,
      });

      const billRes = await purchasesApi.addPurchaseBill(payload);
      if (!billRes.success) {
        throw new Error(billRes.error || 'Failed to save purchase bill');
      }
      setSavedBillId(purchaseBillId);

      await einvoiceCloud.setInboundStatus(item.inbound_id, 'RECORDED', purchaseBillId);
      onConverted(item.inbound_id, purchaseBillId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create purchase bill');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={!!item} onClose={onClose} title="Create Purchase Bill from E-Invoice" className="max-w-2xl">
      <div className="space-y-4 text-xs text-foreground">
        {error && <p className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 font-medium">{error}</p>}

        <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-muted/40 border border-border">
          <div>
            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Supplier</span>
            <span className="font-bold">{item.supplier_name || 'Supplier'}</span>
            {item.supplier_trn && <span className="block font-mono text-[11px] text-muted-foreground">TRN: {item.supplier_trn}</span>}
            <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
              {loadingLookup ? 'Checking…' : matchedSupplier ? `Matched: ${matchedSupplier.name}` : 'New supplier will be created'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Supplier Invoice</span>
            <span className="font-bold">{item.document_number}</span>
            <span className="block text-muted-foreground">{item.issue_date ?? getStoreBusinessDate()}</span>
            <span className="block font-mono font-bold text-sm mt-1">{formatCurrency(Number(item.payable_amount) || 0)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Payment Type</span>
            <Select
              value={paymentType}
              onChange={v => setPaymentType(v as InboundPaymentType)}
              options={[
                { value: 'CREDIT', label: 'Credit (Supplier Payable)' },
                { value: 'CASH', label: 'Cash' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
              ]}
            />
          </div>
          <label className="flex items-center gap-2 pt-4 cursor-pointer select-none">
            <input type="checkbox" checked={updateStock} onChange={e => setUpdateStock(e.target.checked)} className="rounded border-border accent-primary" />
            <span className="font-medium">Update product stock quantities</span>
          </label>
        </div>

        <div className="border border-border rounded-xl overflow-hidden">
          <table className="w-full text-[11px]">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="text-left p-2">Line Item</th>
                <th className="text-right p-2">Qty</th>
                <th className="text-right p-2">Net</th>
                <th className="text-right p-2">VAT %</th>
                <th className="text-right p-2">POS Match</th>
              </tr>
            </thead>
            <tbody>
              {item.lines.map((l, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="p-2 font-medium">{l.name}</td>
                  <td className="p-2 text-right">{l.quantity} {l.unitCode}</td>
                  <td className="p-2 text-right font-mono">{formatCurrency(l.netAmount)}</td>
                  <td className="p-2 text-right">{l.vatRate}%</td>
                  <td className="p-2 text-right">
                    {loadingLookup ? '…' : matchedProducts[i]
                      ? <span className="text-emerald-600 dark:text-emerald-400 font-bold">Matched</span>
                      : <span className="text-amber-600 dark:text-amber-400 font-bold">Create new</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-foreground text-xs font-bold cursor-pointer transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={saving || loadingLookup}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FilePlus2 className="w-3.5 h-3.5" />}
            {savedBillId ? 'Retry Mark Recorded' : 'Confirm & Create Bill'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
