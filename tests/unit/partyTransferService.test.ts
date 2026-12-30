import { DatabaseSync } from 'node:sqlite';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { ensureSchemaColumns } from '../../electron/db/schemaColumns';
import { runColumnMigrations } from '../../electron/db/migrationsColumns';
import { runStartupMigrations } from '../../electron/db/migrations';

const state = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock('electron', () => ({ BrowserWindow: { getAllWindows: () => [] } }));
vi.mock('../../electron/db/localDb', () => ({ getDb: () => state.db }));
vi.mock('../../electron/sync/syncWorker', () => ({ runInitialSync: async () => {}, triggerUrgentCashSync: async () => {} }));

import * as parties from '../../electron/services/partiesService';
import * as partyTransfer from '../../electron/services/partyTransferService';
import { localDate } from '../../electron/services/storeTime';

let raw: DatabaseSync;

beforeEach(() => {
  raw = new DatabaseSync(':memory:');
  let tx = 0;
  state.db = Object.assign(raw, {
    transaction: (fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => {
      const id = `transfer_${++tx}`;
      raw.exec(`SAVEPOINT ${id}`);
      try {
        const result = fn(...args);
        raw.exec(`RELEASE ${id}`);
        return result;
      } catch (error) {
        raw.exec(`ROLLBACK TO ${id}; RELEASE ${id}`);
        throw error;
      }
    },
    pragma: (sql: string) => raw.prepare(`PRAGMA ${sql}`).all(),
  }) as unknown as Database.Database;

  createCoreTables(state.db);
  createExtendedTables(state.db);
  ensureSchemaColumns(state.db);
  runColumnMigrations(state.db);
  runStartupMigrations(state.db);

  const day = localDate(new Date(), 'shop');
  raw.prepare("INSERT INTO cash_drawer(drawer_id,tenant_id,business_date,status,opening_balance) VALUES('drawer','shop',?,'OPEN',1000)").run(day);

  // Party A: we owe ₹5,000 (PAYABLE -> stored as -5000).
  expect(parties.addParty({
    party_id: 'party-a', tenant_id: 'shop', name: 'Party A Supplier', party_type: 'SUPPLIER', balance_type: 'PAYABLE', balance: 5000,
  }).success).toBe(true);

  // Party B: owes us ₹5,000 (RECEIVABLE -> stored as +5000).
  expect(parties.addParty({
    party_id: 'party-b', tenant_id: 'shop', name: 'Party B Customer', party_type: 'CUSTOMER', balance_type: 'RECEIVABLE', balance: 5000,
  }).success).toBe(true);
});

afterEach(() => raw.close());

const balanceOf = (partyId: string) => Number(raw.prepare('SELECT balance FROM parties WHERE party_id = ?').get(partyId)?.balance);
const count = (table: string) => Number(raw.prepare(`SELECT count(*) n FROM ${table}`).get()?.n);

describe('partyTransferService', () => {
  it('settles Party B toward Party A directly with zero cash or bank impact', () => {
    expect(balanceOf('party-a')).toBe(-5000);
    expect(balanceOf('party-b')).toBe(5000);

    const res = partyTransfer.addPartyTransfer({
      tenant_id: 'shop',
      from_party_id: 'party-b',
      to_party_id: 'party-a',
      amount: 5000,
      balance_type: 'GST',
      reference_number: 'INV-102',
      notes: 'Direct settlement',
      created_by: 'owner-1',
      created_by_name: 'Owner',
    });

    expect(res.success).toBe(true);
    expect(res.reference_number).toMatch(/^JRN-[A-Z0-9]{8}$/);
    expect(balanceOf('party-a')).toBe(0);
    expect(balanceOf('party-b')).toBe(0);

    // No cash drawer or payment account movements.
    expect(count('cash_transactions')).toBe(0);
    expect(count('payment_source_transactions')).toBe(0);

    const rows = raw.prepare("SELECT party_id, credit_amount, debit_amount, payment_method, reference_number, description FROM party_ledger WHERE payment_method = 'JOURNAL'").all() as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(2);
    expect(rows.every(r => r.reference_number === res.reference_number)).toBe(true);

    const fromRow = rows.find(r => r.party_id === 'party-b');
    const toRow = rows.find(r => r.party_id === 'party-a');
    expect(fromRow?.debit_amount).toBe(5000);
    expect(fromRow?.credit_amount).toBe(0);
    expect(String(fromRow?.description)).toContain('Party A Supplier');
    expect(String(fromRow?.description)).toContain('Ref: INV-102');

    expect(toRow?.credit_amount).toBe(5000);
    expect(toRow?.debit_amount).toBe(0);
    expect(String(toRow?.description)).toContain('Party B Customer');
  });

  it('deletes both linked journal legs atomically and restores both balances', () => {
    const res = partyTransfer.addPartyTransfer({
      tenant_id: 'shop',
      from_party_id: 'party-b',
      to_party_id: 'party-a',
      amount: 2000,
    });
    expect(res.success).toBe(true);
    expect(balanceOf('party-a')).toBe(-3000);
    expect(balanceOf('party-b')).toBe(3000);

    const del = partyTransfer.deletePartyTransfer({
      tenant_id: 'shop',
      reference_number: res.reference_number as string,
    });
    expect(del.success).toBe(true);
    expect(del.deleted_count).toBe(2);
    expect(balanceOf('party-a')).toBe(-5000);
    expect(balanceOf('party-b')).toBe(5000);
  });

  it('rejects same party, invalid amounts, and cross-tenant parties', () => {
    expect(partyTransfer.addPartyTransfer({
      tenant_id: 'shop', from_party_id: 'party-a', to_party_id: 'party-a', amount: 100,
    }).success).toBe(false);

    expect(partyTransfer.addPartyTransfer({
      tenant_id: 'shop', from_party_id: 'party-b', to_party_id: 'party-a', amount: 0,
    }).success).toBe(false);

    expect(partyTransfer.addPartyTransfer({
      tenant_id: 'other-shop', from_party_id: 'party-b', to_party_id: 'party-a', amount: 100,
    }).success).toBe(false);

    expect(partyTransfer.addPartyTransfer({
      tenant_id: 'shop', from_party_id: 'missing', to_party_id: 'party-a', amount: 100,
    }).success).toBe(false);
  });
});
