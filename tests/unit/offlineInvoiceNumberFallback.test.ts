import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCoreTables } from '../../electron/db/schemaCoreTables';
import { createExtendedTables } from '../../electron/db/schemaExtendedTables';
import { getGuaranteedNextInvoiceNumber } from '../../electron/services/invoiceNumberService';
import { syncNeedsAttention } from '../../src/utils/sync/syncOutcome';

describe('offline shared-series invoice fallback & rejection surfacing', () => {
  let sql: DatabaseSync;
  let db: Parameters<typeof getGuaranteedNextInvoiceNumber>[0];

  beforeEach(() => {
    sql = new DatabaseSync(':memory:');
    createCoreTables(sql as unknown as Parameters<typeof createCoreTables>[0]);
    createExtendedTables(sql as unknown as Parameters<typeof createExtendedTables>[0]);
    sql.prepare("INSERT INTO settings (tenant_id, key, value, sync_status) VALUES ('global', 'terminal_code', ?, 'LOCAL')").run(JSON.stringify('T2AB'));
    sql.prepare("INSERT INTO settings (tenant_id, key, value, sync_status) VALUES ('global', 'gst_invoice_counter_config', ?, 'LOCAL')").run(JSON.stringify({ prefix: 'GST-', counter: 15 }));
    db = { prepare: (s: string) => sql.prepare(s) } as unknown as Parameters<typeof getGuaranteedNextInvoiceNumber>[0];
  });

  afterEach(() => sql.close());

  it('uses a terminal-scoped offline prefix without mutating the online shared GST config', () => {
    const first = getGuaranteedNextInvoiceNumber(db, 'tenant-1', 'gst_invoice_counter_config', undefined, true);
    expect(first).toEqual({ invoiceNumber: 'GST-T2AB-001', counter: 1, prefix: 'GST-T2AB-' });

    const second = getGuaranteedNextInvoiceNumber(db, 'tenant-1', 'gst_invoice_counter_config', undefined, true);
    expect(second).toEqual({ invoiceNumber: 'GST-T2AB-002', counter: 2, prefix: 'GST-T2AB-' });

    const b2b = getGuaranteedNextInvoiceNumber(db, 'tenant-1', 'gst_b2b_invoice_counter_config', undefined, true);
    expect(b2b).toEqual({ invoiceNumber: 'B2B-T2AB-001', counter: 1, prefix: 'B2B-T2AB-' });

    // Online shared config remains untouched
    const onlineRow = sql.prepare("SELECT value FROM settings WHERE tenant_id = 'global' AND key = 'gst_invoice_counter_config'").get() as { value: string };
    expect(JSON.parse(onlineRow.value)).toEqual({ prefix: 'GST-', counter: 15 });
  });

  it('flags duplicate-number sync rejection notices with syncNeedsAttention', () => {
    expect(syncNeedsAttention('1 document failed to upload due to duplicate bill/invoice numbers and need review.')).toBe(true);
    expect(syncNeedsAttention('2 records failed to upload and are waiting to upload.')).toBe(true);
  });
});
