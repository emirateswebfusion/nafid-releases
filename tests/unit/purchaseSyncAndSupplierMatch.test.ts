import { DatabaseSync } from 'node:sqlite';
import type Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as stockDocsSyncSql from '../../electron/db/statements/sync/stockDocsSync';

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

describe('purchase bill supplier auto-link and sync FK self-heal', () => {
  it('auto-links exact supplier name in PurchaseBillManager and delegates in PurchaseBillFormHeaderCard', () => {
    const manager = read('src/components/purchase/PurchaseBillManager.tsx');
    expect(manager).toContain('handleSupplierInputChange');
    expect(manager).toContain('setSupplierId(bill.supplier_id ?? \'\')');

    const header = read('src/components/purchase/views/PurchaseBillFormHeaderCard.tsx');
    expect(header).toContain('onSupplierInputChange');

    const saveHook = read('src/components/purchase/hooks/usePurchaseBillSave.ts');
    expect(saveHook).toContain('if (!supplierId)');
  });

  it('resets account_pull_seq and server_seq_cursor in forceResyncEntities', () => {
    const worker = read('electron/sync/syncWorker.ts');
    expect(worker).toContain('account_pull_seq:${tenantId}:${table}');
    expect(worker).toContain("deleteKey.run('server_seq_cursor')");
  });

  it('detects missing local party/product FKs and clears their sync cursors', () => {
    const raw = new DatabaseSync(':memory:');
    const db = raw as unknown as Database.Database;
    try {
      raw.exec(`
        CREATE TABLE parties (party_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL);
        CREATE TABLE products (product_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL);
        CREATE TABLE sync_meta (key TEXT PRIMARY KEY, value TEXT);
        INSERT INTO parties (party_id, tenant_id) VALUES ('p1', 't1');
        INSERT INTO products (product_id, tenant_id) VALUES ('prod1', 't1');
        INSERT INTO sync_meta (key, value) VALUES ('account_pull_seq:t1:parties', '100'), ('pull_cursor:t1:products', '2026-12-01T00:00:00.000Z');
      `);

      expect(stockDocsSyncSql.hasPartyById(db).get('p1', 't1')).toBeTruthy();
      expect(stockDocsSyncSql.hasPartyById(db).get('p2', 't1')).toBeUndefined();
      expect(stockDocsSyncSql.hasProductById(db).get('prod1', 't1')).toBeTruthy();
      expect(stockDocsSyncSql.hasProductById(db).get('prod2', 't1')).toBeUndefined();

      stockDocsSyncSql.deleteSyncMetaByKey(db).run('account_pull_seq:t1:parties');
      stockDocsSyncSql.deleteSyncMetaByKey(db).run('pull_cursor:t1:products');

      expect(raw.prepare('SELECT COUNT(*) AS n FROM sync_meta').get()).toEqual({ n: 0 });
    } finally {
      raw.close();
    }

    const syncSrc = read('electron/sync/entities/stockDocsSync.ts');
    expect(syncSrc).toContain("if (msg.includes('FOREIGN KEY constraint failed'))");
    expect(syncSrc).toContain('if (missingPartyFk) clearMeta.run(`account_pull_seq:${tenantId}:parties`);');
    expect(syncSrc).toContain("if (missingProductFk) clearMeta.run(cursorKey(tenantId, 'products'));");
  });
});
