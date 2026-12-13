import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { m024PurchaseInterstate } from '../../electron/db/migrations/024-purchase-interstate';

const state = vi.hoisted(() => ({
  db: null as unknown,
  rows: [] as Record<string, unknown>[],
}));

vi.mock('../../electron/db/localDb', () => ({ getDb: () => state.db }));
vi.mock('../../electron/sync/syncProgress', () => ({ notifyPullProgress: vi.fn() }));
vi.mock('../../electron/sync/syncTransport', () => ({
  getSyncTargetLabel: () => 'Cloud',
  pushBatch: vi.fn(async () => []),
  pullPaginated: vi.fn(async ({ processPage }: { processPage: (rows: Record<string, unknown>[]) => number }) => {
    processPage(state.rows);
    return { hasChanged: true, count: state.rows.length, reconciled: 0, failed: false };
  }),
}));

import { pullProducts } from '../../electron/sync/entities/catalogSync';

describe('pullProducts soft-deleted product FK preservation', () => {
  let sql: DatabaseSync;

  beforeEach(() => {
    sql = new DatabaseSync(':memory:');
    sql.exec('PRAGMA foreign_keys = ON');
    createCoreTables(sql as unknown as Parameters<typeof createCoreTables>[0]);
    createExtendedTables(sql as unknown as Parameters<typeof createExtendedTables>[0]);
    m024PurchaseInterstate.up(sql as unknown as Parameters<typeof m024PurchaseInterstate.up>[0]);
    state.db = {
      prepare: (s: string) => sql.prepare(s),
      transaction: (fn: (arg: unknown) => unknown) => (arg: unknown) => {
        sql.exec('BEGIN');
        try {
          const result = fn(arg);
          sql.exec('COMMIT');
          return result;
        } catch (e) {
          sql.exec('ROLLBACK');
          throw e;
        }
      },
    };
    state.rows = [];
  });

  afterEach(() => sql.close());

  it('inserts soft-deleted products on a fresh terminal so purchase_bill_items FK constraints succeed', async () => {
    state.rows = [
      {
        product_id: 'del-prod-1',
        tenant_id: 't1',
        name: 'NOLTA APPACHATTY',
        sku_barcode: '1671BYZ.N',
        base_price: 100,
        purchase_price: 80,
        is_deleted: true,
        created_at: '2026-11-25T04:49:41.000Z',
        updated_at: '2026-12-01T06:28:56.236Z',
      },
    ];

    await pullProducts('token', 't1');

    const prod = sql.prepare('SELECT product_id, is_deleted FROM products WHERE product_id = ?').get('del-prod-1') as { product_id: string; is_deleted: number } | undefined;
    expect(prod).toEqual({ product_id: 'del-prod-1', is_deleted: 1 });

    sql.prepare(
      'INSERT INTO purchase_bills (purchase_bill_id, tenant_id, bill_number, supplier_name, total_amount, bill_type) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('pb-1', 't1', '6EFJ-PUR-007', 'kottaram trading company', 12034, 'GST');

    expect(() =>
      sql.prepare(
        'INSERT INTO purchase_bill_items (item_id, purchase_bill_id, tenant_id, product_id, name, quantity, purchase_price, total_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run('item-1', 'pb-1', 't1', 'del-prod-1', 'NOLTA APPACHATTY', 1, 80, 80)
    ).not.toThrow();
  });
});
