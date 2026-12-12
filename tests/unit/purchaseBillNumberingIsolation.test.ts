import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { m024PurchaseInterstate } from '../../electron/db/migrations/024-purchase-interstate';

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('../../electron/db/localDb', () => ({ getDb: () => state.db }));
vi.mock('../../electron/services/cashDrawerService', () => ({ getOpenCashDrawer: () => null }));
vi.mock('../../electron/services/partyLedgerService', () => ({ recalcPartyBalances: vi.fn() }));
vi.mock('../../electron/services/invoiceNumberService', () => ({ getOrInitTerminalCode: () => 'TERM2' }));
vi.mock('../../electron/services/storeTime', () => ({ localTimestamp: () => '2026-12-12', localDate: () => '2026-12-12' }));
vi.mock('../../electron/sync/syncWorker', () => ({ runInitialSync: async () => {} }));

import { getNextPurchaseBillNumber, peekNextPurchaseBillNumber } from '../../electron/services/purchasesService';
import { LOCAL_DEVICE_SETTING_KEYS } from '../../electron/sync/entities/settingsSync';
import { tableRowsQuery } from '../../electron/db/statements/sync/localHostServer';

describe('purchase bill numbering terminal isolation', () => {
  let sql: DatabaseSync;

  beforeEach(() => {
    sql = new DatabaseSync(':memory:');
    createCoreTables(sql as unknown as Parameters<typeof createCoreTables>[0]);
    createExtendedTables(sql as unknown as Parameters<typeof createExtendedTables>[0]);
    m024PurchaseInterstate.up(sql as unknown as Parameters<typeof m024PurchaseInterstate.up>[0]);
    state.db = {
      prepare: (s: string) => sql.prepare(s),
      transaction: (fn: () => unknown) => () => {
        sql.exec('BEGIN');
        try {
          const result = fn();
          sql.exec('COMMIT');
          return result;
        } catch (e) {
          sql.exec('ROLLBACK');
          throw e;
        }
      },
    };
  });

  afterEach(() => sql.close());

  it('ignores synced bills from another terminal prefix when generating bill numbers', () => {
    sql.prepare(
      'INSERT INTO purchase_bills (purchase_bill_id, tenant_id, bill_number, supplier_name, total_amount, bill_type) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('pb-other-1', 't1', '6EFJ-PUR-006', 'A&S MARKETING', 1000, 'GST');
    sql.prepare(
      'INSERT INTO purchase_bills (purchase_bill_id, tenant_id, bill_number, supplier_name, total_amount, bill_type) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('pb-other-2', 't1', '6EFJ-PUR-010', 'ISMAIL TRADRES', 2000, 'GST');

    expect(peekNextPurchaseBillNumber({ tenant_id: 't1', bill_type: 'GST' })).toEqual({
      success: true,
      billNumber: 'TERM2-PUR-001',
      counter: 1,
    });

    expect(getNextPurchaseBillNumber({ tenant_id: 't1', bill_type: 'GST' })).toEqual({
      success: true,
      billNumber: 'TERM2-PUR-001',
      counter: 1,
    });

    sql.prepare(
      'INSERT INTO purchase_bills (purchase_bill_id, tenant_id, bill_number, supplier_name, total_amount, bill_type) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('pb-local-1', 't1', 'TERM2-PUR-001', 'kottaram trading company', 500, 'GST');

    expect(peekNextPurchaseBillNumber({ tenant_id: 't1', bill_type: 'GST' })).toEqual({
      success: true,
      billNumber: 'TERM2-PUR-002',
      counter: 2,
    });

    expect(peekNextPurchaseBillNumber({ tenant_id: 't1', bill_type: 'ESTIMATE' })).toEqual({
      success: true,
      billNumber: 'TERM2-PUR-002-EST',
      counter: 2,
    });
  });

  it('treats purchase_bill_counter as a device-local setting in cloud and LAN sync', () => {
    expect(LOCAL_DEVICE_SETTING_KEYS).toContain('purchase_bill_counter');
    const q = tableRowsQuery(state.db as Parameters<typeof tableRowsQuery>[0], 'settings', ['key', 'value', 'updated_at'], null, 100, 0);
    expect(q.params).toContain('purchase_bill_counter');
  });
});
