import { DatabaseSync } from 'node:sqlite';
import type Database from 'better-sqlite3';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { ensureSchemaColumns } from '../../electron/db/schemaColumns';
import { runColumnMigrations } from '../../electron/db/migrationsColumns';

const state = vi.hoisted(() => ({ db: null as unknown as Database.Database }));
vi.mock('electron', () => ({ BrowserWindow: { getAllWindows: () => [] } }));
vi.mock('../../electron/db/localDb', () => ({ getDb: () => state.db }));
vi.mock('../../electron/whatsapp/shopClosingReportService', () => ({ sendShopClosingReport: vi.fn() }));
vi.mock('../../electron/sync/syncWorker', () => ({
  runInitialSync: async () => {},
  triggerUrgentCashSync: async () => {},
}));

import { addTransaction } from '../../electron/services/cashierService';
import { addParty } from '../../electron/services/partiesService';
import { computeDrawerTotals } from '../../electron/services/cashDrawerSession';
import { localDate } from '../../electron/services/storeTime';

let raw: DatabaseSync;
const SHOP = 'shop_1';
let today: string;

beforeEach(() => {
  raw = new DatabaseSync(':memory:');
  state.db = Object.assign(raw, {
    transaction: (fn: () => unknown) => () => {
      raw.exec('SAVEPOINT test_tx');
      try {
        const result = fn();
        raw.exec('RELEASE test_tx');
        return result;
      } catch (e) {
        raw.exec('ROLLBACK TO test_tx; RELEASE test_tx');
        throw e;
      }
    },
  }) as unknown as Database.Database;

  createCoreTables(state.db);
  createExtendedTables(state.db);
  ensureSchemaColumns(state.db);
  runColumnMigrations(state.db);
  raw.exec('ALTER TABLE invoices ADD COLUMN counts_in_revenue INTEGER NOT NULL DEFAULT 1;');

  today = localDate(new Date(), SHOP);
  raw.prepare(`
    INSERT INTO cash_drawer (drawer_id, tenant_id, business_date, status, opening_balance, cash_sales, cash_in, cash_out, current_cash, expected_closing, sync_status)
    VALUES ('d_1', ?, ?, 'OPEN', 1000, 0, 0, 0, 1000, 1000, 'SYNCED')
  `).run(SHOP, today);
});

afterEach(() => raw.close());

describe('cash register addTransaction payment_method handling', () => {
  it('defaults to CASH and updates cash_transactions and cash_drawer totals', () => {
    const res = addTransaction({
      tenant_id: SHOP,
      type: 'CASH_OUT',
      amount: 250,
      category: 'Transport',
      user_id: 'u_1',
      user_name: 'Owner',
    });
    expect(res.success).toBe(true);

    const cashRows = raw.prepare('SELECT amount, type FROM cash_transactions WHERE tenant_id = ?').all(SHOP);
    expect(cashRows).toEqual([{ amount: 250, type: 'CASH_OUT' }]);

    const totals = computeDrawerTotals(state.db, SHOP, { drawer_id: 'd_1', business_date: today, status: 'OPEN', opening_balance: 1000 });
    expect(totals).toMatchObject({ cash_in: 0, cash_out: 250, expected: 750 });
  });

  it.each(['UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE'])(
    'does not reflect %s entries in cash_transactions or cash drawer totals',
    (method) => {
      const res = addTransaction({
        tenant_id: SHOP,
        type: 'CASH_OUT',
        amount: 400,
        category: 'Electricity',
        notes: `Paid via ${method}`,
        payment_method: method,
        user_id: 'u_1',
        user_name: 'Owner',
      });
      expect(res.success).toBe(true);

      const cashCount = (raw.prepare('SELECT COUNT(*) AS n FROM cash_transactions WHERE tenant_id = ?').get(SHOP) as { n: number }).n;
      expect(cashCount).toBe(0);

      const totals = computeDrawerTotals(state.db, SHOP, { drawer_id: 'd_1', business_date: today, status: 'OPEN', opening_balance: 1000 });
      expect(totals).toMatchObject({ cash_in: 0, cash_out: 0, expected: 1000 });

      const drawer = raw.prepare('SELECT cash_in, cash_out, current_cash, expected_closing FROM cash_drawer WHERE drawer_id = ?').get('d_1');
      expect(drawer).toEqual({ cash_in: 0, cash_out: 0, current_cash: 1000, expected_closing: 1000 });

      const audit = raw.prepare('SELECT action, details FROM cashier_audit_log WHERE tenant_id = ?').get(SHOP) as { action: string; details: string };
      expect(audit.action).toBe('CASH_OUT');
      expect(JSON.parse(audit.details)).toMatchObject({ payment_method: method, amount: 400 });
    },
  );

  it('posts non-cash non-party entry to default enabled payment source account', () => {
    raw.prepare(`
      INSERT INTO payment_sources (source_id, tenant_id, name, type, current_balance, is_default, is_enabled, is_deleted)
      VALUES ('src_upi', ?, 'Main UPI', 'UPI', 2000, 1, 1, 0)
    `).run(SHOP);

    const res = addTransaction({
      tenant_id: SHOP,
      type: 'CASH_IN',
      amount: 500,
      category: 'Other Income',
      notes: 'UPI deposit',
      payment_method: 'UPI',
      user_id: 'u_1',
      user_name: 'Owner',
    });
    expect(res.success).toBe(true);

    const src = raw.prepare('SELECT current_balance FROM payment_sources WHERE source_id = ?').get('src_upi');
    expect(src).toEqual({ current_balance: 2500 });

    const pst = raw.prepare('SELECT type, amount, reference_number, running_balance FROM payment_source_transactions WHERE source_id = ?').get('src_upi');
    expect(pst).toEqual({ type: 'CASH_IN', amount: 500, reference_number: 'Cash Register', running_balance: 2500 });

    const cashCount = (raw.prepare('SELECT COUNT(*) AS n FROM cash_transactions WHERE tenant_id = ?').get(SHOP) as { n: number }).n;
    expect(cashCount).toBe(0);
  });

  it('records non-cash party entry in party_ledger with selected method without affecting cash drawer', () => {
    addParty({ party_id: 'p_1', tenant_id: SHOP, name: 'Test Supplier', party_type: 'SUPPLIER' });
    raw.prepare(`
      INSERT INTO payment_sources (source_id, tenant_id, name, type, current_balance, is_default, is_enabled, is_deleted)
      VALUES ('src_bank', ?, 'Main Bank', 'BANK', 5000, 1, 1, 0)
    `).run(SHOP);

    const res = addTransaction({
      tenant_id: SHOP,
      type: 'CASH_OUT',
      amount: 1200,
      payment_method: 'BANK_TRANSFER',
      user_id: 'u_1',
      user_name: 'Owner',
      party: { party_id: 'p_1', ledger_id: 'l_bank_1', description: 'Bank Transfer paid' },
    });
    expect(res.success).toBe(true);

    const ledger = raw.prepare('SELECT payment_method, credit_amount, reference_number FROM party_ledger WHERE ledger_id = ?').get('l_bank_1');
    expect(ledger).toEqual({ payment_method: 'BANK_TRANSFER', credit_amount: 1200, reference_number: 'Cash Register' });

    const src = raw.prepare('SELECT current_balance FROM payment_sources WHERE source_id = ?').get('src_bank');
    expect(src).toEqual({ current_balance: 3800 });

    const cashCount = (raw.prepare('SELECT COUNT(*) AS n FROM cash_transactions WHERE tenant_id = ?').get(SHOP) as { n: number }).n;
    expect(cashCount).toBe(0);

    const totals = computeDrawerTotals(state.db, SHOP, { drawer_id: 'd_1', business_date: today, status: 'OPEN', opening_balance: 1000 });
    expect(totals).toMatchObject({ cash_in: 0, cash_out: 0, expected: 1000 });
  });

  it('rejects invalid payment methods', () => {
    const res = addTransaction({
      tenant_id: SHOP,
      type: 'CASH_OUT',
      amount: 100,
      payment_method: 'BITCOIN',
      user_id: 'u_1',
    });
    expect(res).toEqual({ success: false, error: 'Invalid payment method' });
  });
});
