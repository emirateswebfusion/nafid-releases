import { randomUUID } from 'node:crypto';
import { getDb } from '../db/localDb.js';
import * as partiesSql from '../db/statements/parties.js';
import * as partyLedgerSql from '../db/statements/partyLedger.js';
import { deterministicUUID } from '../utils/ids.js';
import { recalcPartyBalances } from './partyLedgerService.js';
import { getStoreCountrySetting, roundStoreMoney } from './storeCountryService.js';
import type { PartyRow } from './typesA.js';

export interface PartyTransferInput {
  tenant_id: string;
  from_party_id: string;
  to_party_id: string;
  amount: number;
  balance_type?: 'GST' | 'ESTIMATE';
  transaction_date?: string;
  notes?: string | null;
  reference_number?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
}

export interface PartyTransferResult {
  success: boolean;
  error?: string;
  reference_number?: string;
  from_ledger_id?: string;
  to_ledger_id?: string;
  deleted_count?: number;
}

/** Generate a short human-readable journal reference (`JRN-XXXXXXXX`). */
function makeTransferRef(): string {
  return `JRN-${randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

/**
 * IPC `db:addPartyTransfer`
 *
 * Atomically records a direct non-cash party-to-party settlement on `party_ledger`:
 *   - From Party (Party B, who settles / reduces receivable): DEBIT = amount
 *   - To Party (Party A, paid toward / reduces payable): CREDIT = amount
 *
 * Both legs use `payment_method = 'JOURNAL'` and share a deterministic reference (`JRN-...`),
 * so neither `cash_transactions` nor `payment_sources` is touched, and deleting either leg
 * via `deletePartyTransfer` removes both legs together.
 */
export function addPartyTransfer(input: PartyTransferInput): PartyTransferResult {
  try {
    const tenantId = (input.tenant_id || '').trim();
    const fromPartyId = (input.from_party_id || '').trim();
    const toPartyId = (input.to_party_id || '').trim();

    if (!tenantId) return { success: false, error: 'Missing store context' };
    if (!fromPartyId || !toPartyId) return { success: false, error: 'Select both From Party and To Party' };
    if (fromPartyId === toPartyId) return { success: false, error: 'From Party and To Party must be different' };

    const rawAmount = Number(input.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return { success: false, error: 'Enter a valid positive amount' };
    }

    const db = getDb();
    return db.transaction(() => {
      const fromParty = partiesSql.findPartiesByPartyId2(db).get(fromPartyId, tenantId) as (PartyRow & { name?: string }) | undefined;
      const toParty = partiesSql.findPartiesByPartyId2(db).get(toPartyId, tenantId) as (PartyRow & { name?: string }) | undefined;

      if (!fromParty) {
        return { success: false, error: 'From Party not found' };
      }
      if (!toParty) {
        return { success: false, error: 'To Party not found' };
      }

      const country = getStoreCountrySetting(db, tenantId);
      const amount = roundStoreMoney(rawAmount, country);
      if (amount <= 0) {
        return { success: false, error: 'Enter a valid positive amount' };
      }

      const balanceType = input.balance_type === 'ESTIMATE' ? 'ESTIMATE' : 'GST';
      const txDate = (input.transaction_date || '').trim() || new Date().toISOString();
      const transferRef = makeTransferRef();
      const transferKey = randomUUID();
      const fromLedgerId = deterministicUUID(`party_transfer:${transferKey}:from`);
      const toLedgerId = deterministicUUID(`party_transfer:${transferKey}:to`);

      const customRef = (input.reference_number || '').trim();
      const notes = (input.notes || '').trim();
      const suffixParts = [
        customRef ? `Ref: ${customRef}` : '',
        notes,
      ].filter(Boolean);
      const suffix = suffixParts.length > 0 ? ` — ${suffixParts.join(' · ')}` : '';

      const fromDesc = `Journal Transfer to ${toParty.name || 'Party'}${suffix}`;
      const toDesc = `Journal Transfer from ${fromParty.name || 'Party'}${suffix}`;

      const upsert = partyLedgerSql.upsertPartyLedgerEntry(db);

      // From Party (Party B): DEBIT reduces positive receivable balance.
      upsert.run({
        ledger_id: fromLedgerId,
        party_id: fromPartyId,
        tenant_id: tenantId,
        transaction_date: txDate,
        description: fromDesc,
        credit_amount: 0,
        debit_amount: amount,
        balance_type: balanceType,
        payment_method: 'JOURNAL',
        reference_number: transferRef,
        created_by: input.created_by || null,
        created_by_name: input.created_by_name || null,
      });

      // To Party (Party A): CREDIT moves negative payable balance toward zero.
      upsert.run({
        ledger_id: toLedgerId,
        party_id: toPartyId,
        tenant_id: tenantId,
        transaction_date: txDate,
        description: toDesc,
        credit_amount: amount,
        debit_amount: 0,
        balance_type: balanceType,
        payment_method: 'JOURNAL',
        reference_number: transferRef,
        created_by: input.created_by || null,
        created_by_name: input.created_by_name || null,
      });

      recalcPartyBalances(db, fromPartyId);
      recalcPartyBalances(db, toPartyId);

      return {
        success: true,
        reference_number: transferRef,
        from_ledger_id: fromLedgerId,
        to_ledger_id: toLedgerId,
      };
    })();
  } catch (error) {
    console.error('[db:addPartyTransfer]', error);
    return { success: false, error: 'Operation failed' };
  }
}

/**
 * IPC `db:deletePartyTransfer`
 *
 * Atomically soft-deletes both linked legs of a `JOURNAL` party-to-party transfer
 * sharing `reference_number` and recalculates every affected party's balance.
 */
export function deletePartyTransfer(payload: { tenant_id: string; reference_number: string }): PartyTransferResult {
  try {
    const tenantId = (payload?.tenant_id || '').trim();
    const ref = (payload?.reference_number || '').trim();
    if (!tenantId || !ref) {
      return { success: false, error: 'Transfer reference is required' };
    }

    const db = getDb();
    return db.transaction(() => {
      const legs = partyLedgerSql.findJournalTransferLegs(db).all(tenantId, ref) as Array<{ ledger_id: string; party_id: string }>;
      if (legs.length === 0) {
        return { success: false, error: 'Journal transfer not found' };
      }

      const affectedParties = new Set<string>();
      for (const leg of legs) {
        partyLedgerSql.updatePartyLedgerIsDeleted(db).run(leg.ledger_id);
        affectedParties.add(leg.party_id);
      }

      for (const partyId of affectedParties) {
        recalcPartyBalances(db, partyId);
      }

      return { success: true, reference_number: ref, deleted_count: legs.length };
    })();
  } catch (error) {
    console.error('[db:deletePartyTransfer]', error);
    return { success: false, error: 'Operation failed' };
  }
}
