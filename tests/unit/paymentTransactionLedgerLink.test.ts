import { DatabaseSync } from 'node:sqlite';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { ensureSchemaColumns } from '../../electron/db/schemaColumns';
import { runColumnMigrations } from '../../electron/db/migrationsColumns';
import { m029PaymentTxLedgerLink } from '../../electron/db/migrations/029-payment-tx-ledger-link';

let raw: DatabaseSync;
let db: Database.Database;

vi.mock('../../electron/db/localDb.js', () => ({
  getDb: () => db,
}));

import { addTransaction, updateTransaction, deleteTransaction } from '../../electron/services/paymentSourcesService';

beforeEach(() => {
  raw = new DatabaseSync(':memory:');
  db = raw as unknown as Database.Database;
  db.transaction = <T extends (...args: unknown[]) => unknown>(fn: T) => fn as unknown as Database.Transaction<T>;
  createCoreTables(db);
  createExtendedTables(db);
  ensureSchemaColumns(db);
  runColumnMigrations(db);
  m029PaymentTxLedgerLink.up(db);

  raw.prepare(`INSERT INTO payment_sources (source_id, tenant_id, name, type, opening_balance, current_balance, is_enabled, is_deleted)
    VALUES ('axis', 't', 'Axis Bank', 'BANK', 1000, 1000, 1, 0)`).run();
  raw.prepare(`INSERT INTO parties (party_id, tenant_id, name, balance, gst_balance, estimate_balance, is_deleted)
    VALUES ('p1', 't', 'Indian Glass House', 0, 0, 0, 0)`).run();
  raw.prepare(`INSERT INTO parties (party_id, tenant_id, name, balance, gst_balance, estimate_balance, is_deleted)
    VALUES ('p2', 't', 'Suhaib', 0, 0, 0, 0)`).run();
});

afterEach(() => raw.close());

const accountBalance = () => (raw.prepare('SELECT current_balance AS b FROM payment_sources WHERE source_id = ?').get('axis') as { b: number }).b;
const partyBalance = (id: string) => (raw.prepare('SELECT balance AS b FROM parties WHERE party_id = ?').get(id) as { b: number }).b;
const activeLedgerCount = () => (raw.prepare('SELECT COUNT(*) AS c FROM party_ledger WHERE is_deleted IS NULL OR is_deleted = 0').get() as { c: number }).c;

describe('payment account Transaction Log & optional main Ledger sync', () => {
  it('keeps regular expenses strictly inside Transaction Log without touching main Ledger', () => {
    const r1 = addTransaction({
      transaction_id: 'tx-repair',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 50,
      category: 'Vehicle repair',
      sync_to_ledger: false,
    });
    const r2 = addTransaction({
      transaction_id: 'tx-tea',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 100,
      category: 'Tea',
      sync_to_ledger: false,
    });

    expect(r1.success).toBe(true);
    expect(r2.success).toBe(true);
    expect(accountBalance()).toBe(850);
    expect(activeLedgerCount()).toBe(0);
    expect(partyBalance('p1')).toBe(0);
  });

  it('syncs to main Ledger when checked, updates on edit/party change, removes on uncheck/delete', () => {
    // 1. Add ₹100 payout to Indian Glass House with sync_to_ledger = true
    const created = addTransaction({
      transaction_id: 'tx-igh',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 100,
      category: 'Glass Payment',
      notes: 'Via Axis Bank',
      reference_number: 'UTR-101',
      sync_to_ledger: true,
      party_id: 'p1',
    });
    expect(created.success).toBe(true);
    expect(accountBalance()).toBe(900);
    expect(activeLedgerCount()).toBe(1);
    expect(partyBalance('p1')).toBe(100);

    const ledgerRow = raw.prepare('SELECT * FROM party_ledger WHERE is_deleted = 0').get() as Record<string, unknown>;
    expect(ledgerRow.party_id).toBe('p1');
    expect(ledgerRow.credit_amount).toBe(100);
    expect(ledgerRow.debit_amount).toBe(0);
    expect(String(ledgerRow.description)).toContain('Axis Bank');
    expect(ledgerRow.payment_method).toBe('BANK_TRANSFER');

    // 2. Edit amount to ₹250 and switch party to Suhaib
    const updated = updateTransaction({
      transaction_id: 'tx-igh',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 250,
      category: 'Glass Payment',
      sync_to_ledger: true,
      party_id: 'p2',
    });
    expect(updated.success).toBe(true);
    expect(accountBalance()).toBe(750);
    expect(partyBalance('p1')).toBe(0);
    expect(partyBalance('p2')).toBe(250);
    expect(activeLedgerCount()).toBe(1);

    // 3. Uncheck sync_to_ledger -> entry stays in account log, removed from main Ledger
    const unchecked = updateTransaction({
      transaction_id: 'tx-igh',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 250,
      category: 'Glass Payment',
      sync_to_ledger: false,
      party_id: null,
    });
    expect(unchecked.success).toBe(true);
    expect(accountBalance()).toBe(750);
    expect(partyBalance('p2')).toBe(0);
    expect(activeLedgerCount()).toBe(0);

    // 4. Re-check sync_to_ledger then delete transaction -> both account & main Ledger updated
    const relinked = updateTransaction({
      transaction_id: 'tx-igh',
      tenant_id: 't',
      source_id: 'axis',
      type: 'CASH_OUT',
      amount: 150,
      category: 'Glass Payment',
      sync_to_ledger: true,
      party_id: 'p1',
    });
    expect(relinked.success).toBe(true);
    expect(accountBalance()).toBe(850);
    expect(partyBalance('p1')).toBe(150);

    const deleted = deleteTransaction({ transaction_id: 'tx-igh', tenant_id: 't' });
    expect(deleted.success).toBe(true);
    expect(accountBalance()).toBe(1000);
    expect(partyBalance('p1')).toBe(0);
    expect(activeLedgerCount()).toBe(0);
  });
});
