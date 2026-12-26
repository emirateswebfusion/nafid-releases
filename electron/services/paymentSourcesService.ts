import type { PaymentSourceInput, PaymentTransactionInput } from './typesB.js';
import { paymentSourceOpening } from '../utils/paymentSourceInput.js';
import { getDb } from '../db/localDb.js';
import { deterministicUUID } from '../utils/ids.js';
import { getStoreCountrySetting, roundStoreMoney } from './storeCountryService.js';
import { recalcPartyBalances } from './partyLedgerService.js';
import * as partyLedgerSql from '../db/statements/partyLedger.js';
import crypto from 'node:crypto';
import * as paymentSourcesSql from '../db/statements/paymentSources.js';
import type { Db } from '../db/statements/types.js';
/** paymentSources use-cases for the main process (called by electron/ipc handlers). */

interface StoredTxRow {
  transaction_id: string;
  tenant_id: string;
  source_id: string;
  type: string;
  amount: number;
  category: string | null;
  reference_number: string | null;
  notes: string | null;
  transaction_date: string | null;
  running_balance: number;
  sync_to_ledger?: number | null;
  party_id?: string | null;
  party_name?: string | null;
  linked_ledger_id?: string | null;
}

/**
 * Recompute running_balance for every transaction of a payment account in chronological order
 * and update payment_sources.current_balance.
 */
export function recalcPaymentSourceBalances(db: Db, sourceId: string, tenantId: string): number {
  const source = paymentSourcesSql.findPaymentSourcesBySourceId(db).get(sourceId, tenantId) as PaymentSourceInput | undefined;
  const country = getStoreCountrySetting(db, tenantId);
  const round = (n: number) => roundStoreMoney(n, country);
  const rows = paymentSourcesSql.findPaymentSourceTransactionsChronological(db).all(sourceId, tenantId) as Array<{
    transaction_id: string;
    type: string;
    amount: number;
    category: string | null;
    running_balance: number;
  }>;
  const hasOpeningRow = rows.some(r => r.category === 'Opening Balance');
  let running = hasOpeningRow ? 0 : round(Number(source?.opening_balance || 0));
  for (const row of rows) {
    const amt = Number(row.amount) || 0;
    running = round(row.type === 'CASH_IN' ? running + amt : running - amt);
    if (round(Number(row.running_balance) || 0) !== running) {
      paymentSourcesSql.updatePaymentSourceTransactionRunningBalance(db).run(running, row.transaction_id, tenantId);
    }
  }
  paymentSourcesSql.updatePaymentSourceCurrentBalance(db).run(running, sourceId, tenantId);
  return running;
}

function buildLedgerDescription(sourceName: string, category?: string | null, notes?: string | null): string {
  const base = category?.trim() ? `${category.trim()} (${sourceName})` : `Payment via ${sourceName}`;
  return notes?.trim() ? `${base} — ${notes.trim()}` : base;
}

function ledgerPaymentMethodForSource(sourceType: string): string {
  const upper = sourceType.toUpperCase();
  if (upper === 'BANK') return 'BANK_TRANSFER';
  return upper;
}

function syncLinkedPartyLedger(
  db: Db,
  params: {
    tenant_id: string;
    source: PaymentSourceInput;
    transaction_id: string;
    type: string;
    amount: number;
    category?: string | null;
    notes?: string | null;
    reference_number?: string | null;
    transaction_date?: string | null;
    entered_by?: string | null;
    entered_by_name?: string | null;
    syncToLedger: boolean;
    partyId: string | null;
    balanceType?: 'GST' | 'ESTIMATE';
    existingLinkedLedgerId?: string | null;
    existingPartyId?: string | null;
  }
): { party_id: string | null; party_name: string | null; linked_ledger_id: string | null } {
  const oldLedgerId = params.existingLinkedLedgerId || null;
  const oldPartyId = params.existingPartyId || null;

  if (!params.syncToLedger || !params.partyId) {
    if (oldLedgerId) {
      partyLedgerSql.updatePartyLedgerIsDeleted(db).run(oldLedgerId);
      if (oldPartyId) recalcPartyBalances(db, oldPartyId);
    }
    return { party_id: null, party_name: null, linked_ledger_id: null };
  }

  const party = paymentSourcesSql.findPartyForPaymentLink(db).get(params.partyId, params.tenant_id) as { party_id: string; name: string } | undefined;
  if (!party) throw new Error('Selected party not found');

  // If the party changed, retire the previous linked entry and recalculate the old party.
  if (oldLedgerId && oldPartyId && oldPartyId !== party.party_id) {
    partyLedgerSql.updatePartyLedgerIsDeleted(db).run(oldLedgerId);
    recalcPartyBalances(db, oldPartyId);
  }

  const linkedLedgerId = oldLedgerId && oldPartyId === party.party_id
    ? oldLedgerId
    : deterministicUUID(`payment_tx_ledger:${params.tenant_id}:${params.transaction_id}`);

  // Party ledger convention: balance = SUM(credit) - SUM(debit) (positive = party owes shop).
  // CASH_IN (party paid shop) => debit_amount = amount
  // CASH_OUT (shop paid party) => credit_amount = amount
  const isCashIn = params.type === 'CASH_IN';
  const txDate = params.transaction_date || new Date().toISOString();
  const description = buildLedgerDescription(params.source.name, params.category, params.notes);
  const paymentMethod = ledgerPaymentMethodForSource(params.source.type);

  partyLedgerSql.upsertPartyLedgerEntry(db).run({
    ledger_id: linkedLedgerId,
    party_id: party.party_id,
    tenant_id: params.tenant_id,
    transaction_date: txDate,
    description,
    credit_amount: isCashIn ? 0 : params.amount,
    debit_amount: isCashIn ? params.amount : 0,
    balance_type: params.balanceType === 'ESTIMATE' ? 'ESTIMATE' : 'GST',
    payment_method: paymentMethod,
    reference_number: params.reference_number?.trim() || null,
    created_by: params.entered_by || null,
    created_by_name: params.entered_by_name || null,
  });

  recalcPartyBalances(db, party.party_id);
  return { party_id: party.party_id, party_name: party.name, linked_ledger_id: linkedLedgerId };
}

/** IPC `db:payments:getSources` */
export function getSources(tenant_id: string) {
  try {
    const db = getDb();
    if (!tenant_id) return [];
    return paymentSourcesSql.findPaymentSourceTransactionsBySourceId(db).all(tenant_id);
  } catch (error) {
    console.error('[db:payments:getSources]', error);
    return { error: 'Operation failed' };
  }
}

/** IPC `db:payments:addSource` */
export function addSource(s: PaymentSourceInput) {
  try {
    const db = getDb();
    if (!s?.tenant_id || !s?.name || !s?.type) return { success: false, error: 'tenant_id, name and type are required' };
    if (!['BANK', 'CARD', 'UPI'].includes(s.type)) return { success: false, error: 'type must be BANK, CARD or UPI' };

    const tx = db.transaction(() => {
      const opening = paymentSourceOpening(s.opening_balance);
      const makeDefault = s.is_default === true || s.is_default === 1;
      const source_id = s.source_id || crypto.randomUUID();

      if (makeDefault) {
        paymentSourcesSql.updatePaymentSourceIsDefault(db)
          .run(s.tenant_id, s.type);
      }

      paymentSourcesSql.insertPaymentSource(db).run(
        source_id, s.tenant_id, s.name.trim(), s.type,
        s.bank_name?.trim() || null, s.account_number?.trim() || null,
        s.holder_name?.trim() || null, s.upi_id?.trim() || null,
        opening, opening, makeDefault ? 1 : 0, s.is_enabled === false || s.is_enabled === 0 ? 0 : 1,
        s.sort_order ?? 0
      );

      if (opening > 0) {
        paymentSourcesSql.insertPaymentSourceTransaction(db).run(
          crypto.randomUUID(), s.tenant_id, source_id, opening,
          `Opening balance for ${s.name.trim()}`, opening, s.created_by || null, s.created_by_name || null
        );
      }
      return source_id;
    });

    const source_id = tx();
    return { success: true, source_id };
  } catch (error) {
    console.error('[db:payments:addSource]', error);
    return { success: false, error: 'Operation failed' };
  }
}

/** IPC `db:payments:updateSource` */
export function updateSource(s: PaymentSourceInput) {
  try {
    const db = getDb();
    if (!s?.source_id || !s?.tenant_id) return { success: false, error: 'source_id and tenant_id are required' };

    const tx = db.transaction(() => {
      const existing = paymentSourcesSql.findPaymentSourcesBySourceId(db).get(s.source_id, s.tenant_id) as PaymentSourceInput;
      if (!existing) throw new Error('Payment source not found');

      if (s.is_default === true || s.is_default === 1) {
        paymentSourcesSql.updatePaymentSourceIsDefault(db)
          .run(s.tenant_id, existing.type);
      }

      let newOpening: number | null = null;
      if (s.opening_balance !== undefined) {
        const parsedOpening = paymentSourceOpening(s.opening_balance);
        if (parsedOpening !== Number(existing.opening_balance)) {
          const txCount = (paymentSourcesSql.countPaymentSourceTransactionsBySourceId(db).get(s.source_id) as { cnt: number }).cnt;
          if (txCount > 0) throw new Error('Opening balance can only be changed when there are no transactions on this source');
          newOpening = parsedOpening;
        }
      }

      paymentSourcesSql.updatePaymentSourceBySourceId(db).run(
        s.name?.trim() || null,
        s.bank_name !== undefined ? (s.bank_name?.trim() || null) : existing.bank_name,
        s.account_number !== undefined ? (s.account_number?.trim() || null) : existing.account_number,
        s.holder_name !== undefined ? (s.holder_name?.trim() || null) : existing.holder_name,
        s.upi_id !== undefined ? (s.upi_id?.trim() || null) : existing.upi_id,
        s.is_enabled !== undefined ? (s.is_enabled === true || s.is_enabled === 1 ? 1 : 0) : undefined,
        s.is_default !== undefined ? (s.is_default === true || s.is_default === 1 ? 1 : 0) : undefined,
        s.sort_order !== undefined ? s.sort_order : undefined,
        newOpening,
        newOpening !== null ? newOpening : undefined,
        s.source_id, s.tenant_id
      );

      if (newOpening !== null) {
        paymentSourcesSql.updatePaymentSourceTransactionAmountAndRunningBalance(db)
          .run(newOpening, newOpening, s.source_id, s.tenant_id);
      }
    });

    tx();
    return { success: true };
  } catch (error) {
    console.error('[db:payments:updateSource]', error);
    if ((error as Error).message?.includes('Opening balance')) return { success: false, error: (error as Error).message };
    return { success: false, error: 'Operation failed' };
  }
}

/** IPC `db:payments:deleteSource` */
export function deleteSource({ source_id, tenant_id }: { source_id: string; tenant_id: string }) {
  try {
    const db = getDb();
    const result = paymentSourcesSql.updatePaymentSourceIsDeleted(db)
      .run(source_id, tenant_id);
    if (result.changes === 0) return { success: false, error: 'Payment source not found' };
    return { success: true };
  } catch (error) {
    console.error('[db:payments:deleteSource]', error);
    return { success: false, error: 'Operation failed' };
  }
}

/** IPC `db:payments:getTransactions` */
export function getTransactions({ source_id, tenant_id }: { source_id: string; tenant_id: string }) {
  try {
    const db = getDb();
    if (!source_id || !tenant_id) return [];
    return paymentSourcesSql.findPaymentSourceTransactionsBySourceId2(db).all(source_id, tenant_id);
  } catch (error) {
    console.error('[db:payments:getTransactions]', error);
    return { error: 'Operation failed' };
  }
}

/** IPC `db:payments:addTransaction` */
export function addTransaction(t: PaymentTransactionInput) {
  try {
    const db = getDb();
    if (!t?.tenant_id || !t?.source_id) return { success: false, error: 'tenant_id and source_id are required' };
    if (!['CASH_IN', 'CASH_OUT'].includes(t.type)) return { success: false, error: 'type must be CASH_IN or CASH_OUT' };
    const amount = Number(t.amount);
    if (!isFinite(amount) || amount <= 0) return { success: false, error: 'amount must be a positive number' };
    const syncToLedger = t.sync_to_ledger === true || t.sync_to_ledger === 1;
    if (syncToLedger && !t.party_id?.trim()) {
      return { success: false, error: 'Please select a party to add this entry to the main Ledger' };
    }

    const tx = db.transaction(() => {
      const source = paymentSourcesSql.findPaymentSourcesBySourceId(db).get(t.source_id, t.tenant_id) as PaymentSourceInput;
      if (!source) throw new Error('Payment account not found');

      const country = getStoreCountrySetting(db, t.tenant_id);
      const roundedAmount = roundStoreMoney(amount, country);
      const txId = t.transaction_id || crypto.randomUUID();
      const txDate = t.transaction_date || null;

      const linked = syncLinkedPartyLedger(db, {
        tenant_id: t.tenant_id,
        source,
        transaction_id: txId,
        type: t.type,
        amount: roundedAmount,
        category: t.category,
        notes: t.notes,
        reference_number: t.reference_number,
        transaction_date: txDate,
        entered_by: t.entered_by,
        entered_by_name: t.entered_by_name,
        syncToLedger,
        partyId: t.party_id?.trim() || null,
        balanceType: t.balance_type,
      });

      paymentSourcesSql.insertPaymentSourceTransactionWithLedgerLink(db).run(
        txId, t.tenant_id, t.source_id, t.type, roundedAmount,
        t.category?.trim() || null, t.notes?.trim() || null, t.reference_number?.trim() || null,
        txDate, 0, t.entered_by || null, t.entered_by_name || null,
        linked.linked_ledger_id ? 1 : 0, linked.party_id, linked.party_name, linked.linked_ledger_id
      );

      const newBalance = recalcPaymentSourceBalances(db, t.source_id, t.tenant_id);
      return { balance: newBalance, transaction_id: txId };
    });

    const result = tx();
    return { success: true, balance: result.balance, transaction_id: result.transaction_id };
  } catch (error) {
    console.error('[db:payments:addTransaction]', error);
    const msg = (error as Error)?.message;
    if (msg === 'Selected party not found' || msg === 'Payment account not found') {
      return { success: false, error: msg };
    }
    return { success: false, error: 'Operation failed' };
  }
}

/** IPC `db:payments:updateTransaction` */
export function updateTransaction(t: PaymentTransactionInput) {
  try {
    const db = getDb();
    if (!t?.tenant_id || !t?.transaction_id) return { success: false, error: 'tenant_id and transaction_id are required' };
    if (!['CASH_IN', 'CASH_OUT'].includes(t.type)) return { success: false, error: 'type must be CASH_IN or CASH_OUT' };
    const amount = Number(t.amount);
    if (!isFinite(amount) || amount <= 0) return { success: false, error: 'amount must be a positive number' };
    const syncToLedger = t.sync_to_ledger === true || t.sync_to_ledger === 1;
    if (syncToLedger && !t.party_id?.trim()) {
      return { success: false, error: 'Please select a party to add this entry to the main Ledger' };
    }

    const tx = db.transaction(() => {
      const existing = paymentSourcesSql.findPaymentSourceTransactionById(db).get(t.transaction_id, t.tenant_id) as StoredTxRow | undefined;
      if (!existing) throw new Error('Transaction not found');

      const source = paymentSourcesSql.findPaymentSourcesBySourceId(db).get(existing.source_id, t.tenant_id) as PaymentSourceInput | undefined;
      if (!source) throw new Error('Payment account not found');

      const country = getStoreCountrySetting(db, t.tenant_id);
      const roundedAmount = roundStoreMoney(amount, country);
      const txDate = t.transaction_date || existing.transaction_date || null;

      const linked = syncLinkedPartyLedger(db, {
        tenant_id: t.tenant_id,
        source,
        transaction_id: existing.transaction_id,
        type: t.type,
        amount: roundedAmount,
        category: t.category,
        notes: t.notes,
        reference_number: t.reference_number,
        transaction_date: txDate,
        entered_by: t.entered_by,
        entered_by_name: t.entered_by_name,
        syncToLedger,
        partyId: t.party_id?.trim() || null,
        balanceType: t.balance_type,
        existingLinkedLedgerId: existing.linked_ledger_id,
        existingPartyId: existing.party_id,
      });

      paymentSourcesSql.updatePaymentSourceTransactionById(db).run(
        t.type,
        roundedAmount,
        t.category?.trim() || null,
        t.notes?.trim() || null,
        t.reference_number?.trim() || null,
        t.transaction_date || null,
        linked.linked_ledger_id ? 1 : 0,
        linked.party_id,
        linked.party_name,
        linked.linked_ledger_id,
        existing.transaction_id,
        t.tenant_id
      );

      return recalcPaymentSourceBalances(db, existing.source_id, t.tenant_id);
    });

    const balance = tx();
    return { success: true, balance };
  } catch (error) {
    console.error('[db:payments:updateTransaction]', error);
    const msg = (error as Error)?.message;
    if (msg === 'Transaction not found' || msg === 'Selected party not found' || msg === 'Payment account not found') {
      return { success: false, error: msg };
    }
    return { success: false, error: 'Operation failed' };
  }
}

/** IPC `db:payments:deleteTransaction` */
export function deleteTransaction({ transaction_id, tenant_id }: { transaction_id: string; tenant_id: string }) {
  try {
    const db = getDb();
    if (!transaction_id || !tenant_id) return { success: false, error: 'transaction_id and tenant_id are required' };

    const tx = db.transaction(() => {
      const existing = paymentSourcesSql.findPaymentSourceTransactionById(db).get(transaction_id, tenant_id) as StoredTxRow | undefined;
      if (!existing) throw new Error('Transaction not found');

      if (existing.linked_ledger_id) {
        partyLedgerSql.updatePartyLedgerIsDeleted(db).run(existing.linked_ledger_id);
        if (existing.party_id) recalcPartyBalances(db, existing.party_id);
      }

      paymentSourcesSql.deletePaymentSourceTransactionById(db).run(transaction_id, tenant_id);
      return recalcPaymentSourceBalances(db, existing.source_id, tenant_id);
    });

    const balance = tx();
    return { success: true, balance };
  } catch (error) {
    console.error('[db:payments:deleteTransaction]', error);
    if ((error as Error)?.message === 'Transaction not found') {
      return { success: false, error: 'Transaction not found' };
    }
    return { success: false, error: 'Operation failed' };
  }
}
