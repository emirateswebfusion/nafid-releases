import { acknowledgeLegacySnapshot } from '../../db/statements/sync/legacyAcknowledgement.js';
import { getDb } from '../../db/localDb.js';
import { BATCH_SIZE, parseIsDeleted, toSqliteDate } from '../syncConfig.js';
import { notifyPullProgress } from '../syncProgress.js';
import { cursorKey, pullPaginated, pushBatch } from '../syncTransport.js';
import * as stockDocsSyncSql from '../../db/statements/sync/stockDocsSync.js';

/** Stock documents sync: scrap categories / transactions, purchase bills and returns (push and pull). */
// ── Scrap Categories Sync (Edge → Cloud) ─────────────────────────────────────
export async function syncScrapCategories(token: string, tenantId: string) {
  const db = getDb();
  const pending = stockDocsSyncSql.selectScrapCategories(db).all(tenantId) as Record<string, unknown>[];

  if (pending.length === 0) return;
  console.log(`[SyncWorker] Pushing ${pending.length} scrap categories to cloud in batches of ${BATCH_SIZE}...`);

  const updateStmt = stockDocsSyncSql.updateScrapCategories(db);

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const categories = batch.map((c: Record<string, unknown>) => ({
      ...c,
      is_deleted: !!c.is_deleted,
    }));

    const synced = await pushBatch(
      '/api/sync/scrap_categories',
      token,
      categories,
      'scrap_categories',
      `Scrap Categories batch ${Math.floor(i / BATCH_SIZE) + 1}`,
    );
    if (synced.length > 0) {
      const tx = db.transaction((ids: string[]) => { for (const id of ids) acknowledgeLegacySnapshot(db, 'scrap_categories', 'scrap_category_id', tenantId, batch.find(row => row.scrap_category_id === id), () => updateStmt.run(id, tenantId)); });
      tx(synced);
    }
  }
}

// ── Scrap Transactions Sync (Edge → Cloud) ──────────────────────────────────
export async function syncScrapTransactions(token: string, tenantId: string) {
  const db = getDb();
  const pending = stockDocsSyncSql.selectScrapTransactions(db).all(tenantId) as Record<string, unknown>[];

  if (pending.length === 0) return;
  console.log(`[SyncWorker] Pushing ${pending.length} scrap transactions to cloud in batches of ${BATCH_SIZE}...`);

  const updateStmt = stockDocsSyncSql.updateScrapTransactions(db);

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const synced = await pushBatch(
      '/api/sync/scrap_transactions',
      token,
      batch,
      'scrap_transactions',
      `Scrap Transactions batch ${Math.floor(i / BATCH_SIZE) + 1}`,
    );
    if (synced.length > 0) {
      const tx = db.transaction((ids: string[]) => { for (const id of ids) acknowledgeLegacySnapshot(db, 'scrap_transactions', 'transaction_id', tenantId, batch.find(row => row.transaction_id === id), () => updateStmt.run(id, tenantId)); });
      tx(synced);
    }
  }
}

// ── Pull Scrap Categories (Cloud → Edge) ────────────────────────────────────
export async function pullScrapCategories(token: string, tenantId: string): Promise<boolean> {
  const db = getDb();

  const upsert = stockDocsSyncSql.insertScrapCategories(db);

  const result = await pullPaginated({
    token,
    tenantId,
    table: 'scrap_categories',
    urlPath: '/api/sync/scrap_categories',
    label: 'scrap categories',
    onProgress: (fetched) => notifyPullProgress('scrap categories', fetched),
    processPage: (rows) => {
      const tx = db.transaction((categories: Record<string, unknown>[]) => {
        for (const c of categories) {
          try {
            upsert.run({
              scrap_category_id: c.scrap_category_id,
              tenant_id: tenantId,
              name: (c as { name: string }).name,
              purchase_price: c.purchase_price ?? 0,
              selling_price: c.selling_price ?? 0,
              current_stock: c.current_stock ?? 0,
              unit: c.unit || 'Kgs',
              is_deleted: parseIsDeleted(c.is_deleted),
              created_at: toSqliteDate((c.created_at as string | number | Date | null | undefined)),
              updated_at: toSqliteDate((c.updated_at as string | number | Date | null | undefined)),
            });
          } catch (e) {
            console.error('[SyncWorker] Error pulling scrap category:', (e as Error).message);
            throw e;
          }
        }
      });
      tx(rows);
      return 0; // Downloads cannot acknowledge an unconfirmed local upload.
    },
  });

  if (result.hasChanged && result.count > 0) {
    console.log(`[SyncWorker] Pulled ${result.count} scrap categories from cloud.${result.reconciled > 0 ? ` Reconciled ${result.reconciled}.` : ''}`);
  } else if (result.failed) {
    console.error('[SyncWorker] Pull scrap categories failed.');
  }
  return result.hasChanged && result.count > 0;
}

// ── Pull Scrap Transactions (Cloud → Edge) ─────────────────────────────────
export async function pullScrapTransactions(token: string, tenantId: string): Promise<boolean> {
  const db = getDb();

  const upsert = stockDocsSyncSql.insertScrapTransactions(db);

  const result = await pullPaginated({
    token,
    tenantId,
    table: 'scrap_transactions',
    urlPath: '/api/sync/scrap_transactions',
    label: 'scrap transactions',
    onProgress: (fetched) => notifyPullProgress('scrap transactions', fetched),
    processPage: (rows) => {
      const tx = db.transaction((transactions: Record<string, unknown>[]) => {
        for (const t of transactions) {
          try {
            upsert.run({
              transaction_id: t.transaction_id,
              tenant_id: tenantId,
              type: t.type,
              scrap_category_id: t.scrap_category_id,
              quantity: t.quantity,
              rate: t.rate,
              total_amount: t.total_amount ?? 0,
              party_name: t.party_name || null,
              customer_phone: t.customer_phone || null,
              customer_address: t.customer_address || null,
              notes: t.notes || null,
              scrap_invoice_number: t.scrap_invoice_number || null,
              payment_status: t.payment_status || 'CASH',
              is_deleted: parseIsDeleted(t.is_deleted),
              transaction_date: toSqliteDate((t.transaction_date as string | number | Date | null | undefined)),
              created_at: toSqliteDate((t.created_at as string | number | Date | null | undefined)),
              updated_at: toSqliteDate((t.updated_at as string | number | Date | null | undefined)),
            });
          } catch (e) {
            console.error('[SyncWorker] Error pulling scrap transaction:', (e as Error).message);
            throw e;
          }
        }
      });
      tx(rows);
      return 0; // Downloads cannot acknowledge an unconfirmed local upload.
    },
  });

  if (result.hasChanged && result.count > 0) {
    console.log(`[SyncWorker] Pulled ${result.count} scrap transactions from cloud.${result.reconciled > 0 ? ` Reconciled ${result.reconciled}.` : ''}`);
  } else if (result.failed) {
    console.error('[SyncWorker] Pull scrap transactions failed.');
  }
  return result.hasChanged && result.count > 0;
}

// ── Sync Purchase Bills (Edge → Cloud) ───────────────────────────────────────
export async function syncPurchaseBills(token: string, tenantId: string) {
  const db = getDb();
  const pending = stockDocsSyncSql.selectPurchaseBills(db).all(tenantId) as Record<string, unknown>[];

  if (pending.length === 0) return;
  console.log(`[SyncWorker] Pushing ${pending.length} purchase bills to cloud in batches of ${BATCH_SIZE}...`);

  const updateStmt = stockDocsSyncSql.updatePurchaseBills(db);
  const itemsUpdateStmt = stockDocsSyncSql.updatePurchaseBillItems(db);

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    // Enrich with items
    const enriched = batch.map((bill: Record<string, unknown>) => {
      const items = stockDocsSyncSql.selectPurchaseBillItems(db).all(bill.purchase_bill_id, tenantId);
      return { ...bill, stock_sync_mode: 'PRODUCT_SNAPSHOT', items };
    });
    const synced = await pushBatch(
      '/api/sync/purchase_bills',
      token,
      enriched,
      'purchase_bills',
      `Purchase Bills batch ${Math.floor(i / BATCH_SIZE) + 1}`,
    );
    if (synced.length > 0) {
      const tx = db.transaction((ids: string[]) => {
        for (const id of ids) {
          acknowledgeLegacySnapshot(db, 'purchase_bills', 'purchase_bill_id', tenantId, batch.find(row => row.purchase_bill_id === id), () => { updateStmt.run(id, tenantId); itemsUpdateStmt.run(id, tenantId); }, { table: 'purchase_bill_items', parentColumn: 'purchase_bill_id', rows: enriched[batch.findIndex(row => row.purchase_bill_id === id)]?.items as Record<string, unknown>[] ?? [] });
        }
      });
      tx(synced);
    }
  }
}

// ── Pull Purchase Bills (Cloud → Edge) ───────────────────────────────────────
export async function pullPurchaseBills(token: string, tenantId: string): Promise<boolean> {
  const db = getDb();

  const upsertBill = stockDocsSyncSql.insertPurchaseBills(db);

  const upsertItem = stockDocsSyncSql.insertPurchaseBillItems(db);

  const deleteItems = stockDocsSyncSql.deletePurchaseBillItems(db);
  const localBillCheck = stockDocsSyncSql.selectPurchaseBills2(db);
  const hasParty = stockDocsSyncSql.hasPartyById(db);
  const hasProduct = stockDocsSyncSql.hasProductById(db);
  let missingPartyFk = false;
  let missingProductFk = false;

  const result = await pullPaginated({
    token,
    tenantId,
    table: 'purchase_bills',
    urlPath: '/api/sync/purchase_bills',
    label: 'purchase bills',
    onProgress: (fetched) => notifyPullProgress('purchase bills', fetched),
    processPage: (rows) => {
      const tx = db.transaction((bills: Record<string, unknown>[]) => {
        for (const bill of bills) {
          try {
            // Never touch a locally-PENDING edit that diverges from the cloud (a change that
            // hasn't synced yet). Replacing header or items here would resurrect the deleted
            // lines of an edited bill. The push path will sync it later.
            const prior = localBillCheck.get(bill.purchase_bill_id, tenantId) as Record<string, unknown>;
            const isDirtyPending = !!prior
              && (prior.sync_status === 'PENDING' || prior.sync_status === 'FAILED')
              && toSqliteDate((bill.updated_at as string | number | Date | null | undefined)) !== prior.updated_at;
            if (isDirtyPending) continue;

            const info = upsertBill.run({
              purchase_bill_id: bill.purchase_bill_id,
              tenant_id: tenantId,
              bill_number: bill.bill_number,
              supplier_id: bill.supplier_id || null,
              supplier_name: bill.supplier_name,
              bill_date: bill.bill_date || null,
              invoice_number: bill.invoice_number || null,
              notes: bill.notes || null,
              total_amount: bill.total_amount ?? 0,
              bill_type: bill.bill_type || 'GST',
              payment_type: bill.payment_type || 'CASH',
              is_interstate: bill.is_interstate === true || Number(bill.is_interstate) === 1 ? 1 : 0,
              created_at: toSqliteDate((bill.created_at as string | number | Date | null | undefined)),
              updated_at: toSqliteDate((bill.updated_at as string | number | Date | null | undefined)),
            });
            if (info.changes > 0 && Array.isArray(bill.items)) {
              deleteItems.run(bill.purchase_bill_id, tenantId);
              for (const item of bill.items) {
                upsertItem.run({
                  item_id: item.item_id,
                  purchase_bill_id: bill.purchase_bill_id,
                  tenant_id: tenantId,
                  product_id: item.product_id,
                  name: item.name,
                  quantity: item.quantity ?? 0,
                  purchase_price: item.purchase_price ?? 0,
                  total_amount: item.total_amount ?? 0,
                  selling_price: item.selling_price ?? 0,
                  offer_price: item.offer_price ?? null,
                  is_gst_applicable: item.is_gst_applicable === false ? 0 : 1,
                  tax_rate_percent: item.tax_rate_percent ?? 0,
                  hsn_sac_code: item.hsn_sac_code || null,
                  skip_stock_update: item.skip_stock_update ? 1 : 0,
                  created_at: toSqliteDate(item.created_at),
                  updated_at: toSqliteDate(item.updated_at),
                });
              }
            }
          } catch (e) {
            const msg = (e as Error).message;
            if (msg.includes('FOREIGN KEY constraint failed')) {
              const missingSupplier = bill.supplier_id && !hasParty.get(bill.supplier_id, tenantId);
              const missingProducts = Array.isArray(bill.items)
                ? bill.items
                    .filter((it: Record<string, unknown>) => it.product_id && !hasProduct.get(it.product_id, tenantId))
                    .map((it: Record<string, unknown>) => String(it.product_id))
                : [];
              if (missingSupplier) missingPartyFk = true;
              if (missingProducts.length > 0) missingProductFk = true;
              console.error(
                `[SyncWorker] Error pulling purchase bill ${String(bill.bill_number || bill.purchase_bill_id)}: ${msg}`,
                { missingSupplier: missingSupplier ? bill.supplier_id : null, missingProducts }
              );
            } else {
              console.error('[SyncWorker] Error pulling purchase bill:', msg);
            }
            throw e;
          }
        }
      });
      tx(rows);
      return 0; // Downloads cannot acknowledge an unconfirmed local upload.
    },
  });

  if (result.hasChanged && result.count > 0) {
    console.log(`[SyncWorker] Pulled ${result.count} purchase bills from cloud.${result.reconciled > 0 ? ` Reconciled ${result.reconciled}.` : ''}`);
  } else if (result.failed) {
    if (missingPartyFk || missingProductFk) {
      const clearMeta = stockDocsSyncSql.deleteSyncMetaByKey(db);
      if (missingPartyFk) clearMeta.run(`account_pull_seq:${tenantId}:parties`);
      if (missingProductFk) clearMeta.run(cursorKey(tenantId, 'products'));
      console.warn('[SyncWorker] Reset parent sync cursors after purchase bill FK failure; will re-sync on next cycle.', {
        missingPartyFk,
        missingProductFk,
      });
    }
    console.error('[SyncWorker] Pull purchase bills failed.');
  }
  return result.hasChanged && result.count > 0;
}

// ── Sync Returns (Edge → Cloud) ──────────────────────────────────────────
export async function syncReturns(token: string, tenantId: string) {
  const db = getDb();
  const pending = stockDocsSyncSql.selectReturns(db).all(tenantId) as Record<string, unknown>[];

  if (pending.length === 0) return;
  console.log(`[SyncWorker] Pushing ${pending.length} returns to cloud in batches of ${BATCH_SIZE}...`);

  const updateStmt = stockDocsSyncSql.updateReturns(db);
  const itemsUpdateStmt = stockDocsSyncSql.updateReturnItems(db);

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const enriched = batch.map((r: Record<string, unknown>) => {
      const items = stockDocsSyncSql.selectReturnItems(db).all(r.return_id, tenantId);
      return { ...r, stock_sync_mode: 'PRODUCT_SNAPSHOT', items };
    });
    const synced = await pushBatch(
      '/api/sync/returns',
      token, enriched, 'returns', `Returns batch ${Math.floor(i / BATCH_SIZE) + 1}`,
    );
    if (synced.length > 0) {
      const tx = db.transaction((ids: string[]) => {
        for (const id of ids) {
          acknowledgeLegacySnapshot(db, 'returns', 'return_id', tenantId, batch.find(row => row.return_id === id), () => { updateStmt.run(id, tenantId); itemsUpdateStmt.run(id, tenantId); }, { table: 'return_items', parentColumn: 'return_id', rows: enriched[batch.findIndex(row => row.return_id === id)]?.items as Record<string, unknown>[] ?? [] });
        }
      });
      tx(synced);
    }
  }
}

// ── Pull Returns (Cloud → Edge) ──────────────────────────────────────────
export async function pullReturns(token: string, tenantId: string): Promise<boolean> {
  const db = getDb();

  const upsertReturn = stockDocsSyncSql.insertReturns(db);

  const upsertItem = stockDocsSyncSql.insertReturnItems(db);

  const result = await pullPaginated({
    token,
    tenantId,
    table: 'returns',
    urlPath: '/api/sync/returns',
    label: 'returns',
    onProgress: (fetched) => notifyPullProgress('returns', fetched),
    processPage: (rows) => {
      const tx = db.transaction((returns: Record<string, unknown>[]) => {
        for (const r of returns) {
          try {
            const info = upsertReturn.run({
              return_id: r.return_id, invoice_id: r.invoice_id, tenant_id: tenantId,
              user_id: r.user_id || null, return_number: r.return_number,
              customer_name: r.customer_name || null, customer_phone: r.customer_phone || null,
              customer_address: r.customer_address || null,
              subtotal: r.subtotal, tax_total: r.tax_total ?? 0, grand_total: r.grand_total,
              reason: r.reason || null, reason_code: r.reason_code || null,
              credit_note_number: r.credit_note_number || null,
              is_deleted: parseIsDeleted(r.is_deleted),
              return_date: toSqliteDate((r.return_date as string | number | Date | null | undefined)),
              refund_method: r.refund_method || r.payment_method || null,
              adjusted_invoice_number: r.adjusted_invoice_number || null,
              adjusted_amount: Number(r.adjusted_amount) || 0,
              created_at: toSqliteDate((r.created_at as string | number | Date | null | undefined)), updated_at: toSqliteDate((r.updated_at as string | number | Date | null | undefined)),
            });
            if (info.changes > 0 && Array.isArray(r.items)) {
              for (const item of r.items) {
                upsertItem.run({
                  return_item_id: item.return_item_id, return_id: r.return_id, tenant_id: tenantId,
                  invoice_item_id: item.invoice_item_id || null, product_id: item.product_id,
                  name: item.name, quantity: item.quantity, unit_price: item.unit_price,
                  tax_amount: item.tax_amount ?? 0, total: item.total,
                  combo_details: item.combo_details ? (typeof item.combo_details === 'string' ? item.combo_details : JSON.stringify(item.combo_details)) : null,
                  created_at: toSqliteDate(item.created_at),
                });
              }
            }
          } catch (e) {
            console.error('[SyncWorker] Error pulling return:', (e as Error).message);
            throw e;
          }
        }
      });
      tx(rows);
      return 0; // Downloads cannot acknowledge an unconfirmed local upload.
    },
  });

  if (result.hasChanged && result.count > 0) {
    console.log(`[SyncWorker] Pulled ${result.count} returns from cloud.${result.reconciled > 0 ? ` Reconciled ${result.reconciled} PENDING.` : ''}`);
  } else if (result.failed) {
    console.error('[SyncWorker] Pull returns failed.');
  }
  return result.hasChanged && result.count > 0;
}
