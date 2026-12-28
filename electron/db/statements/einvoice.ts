import type { Db } from './types.js';

/** SQL for the read-only mirror of server-owned UAE e-invoice statuses (migration 017). */

export const upsertEinvoiceDocument = (db: Db) => db.prepare(`
    INSERT INTO einvoice_documents (
      document_id, tenant_id, document_kind, document_number, document_type, status, buyer_endpoint, provider_id,
      asp_reference, fta_reference, errors, attempts, submitted_at, created_at, updated_at
    ) VALUES (
      @document_id, @tenant_id, @document_kind, @document_number, @document_type, @status, @buyer_endpoint, @provider_id,
      @asp_reference, @fta_reference, @errors, @attempts, @submitted_at, @created_at, @updated_at
    )
    ON CONFLICT(document_id) DO UPDATE SET
      document_number = excluded.document_number, document_type = excluded.document_type, status = excluded.status,
      buyer_endpoint = excluded.buyer_endpoint, provider_id = excluded.provider_id, asp_reference = excluded.asp_reference,
      fta_reference = excluded.fta_reference, errors = excluded.errors, attempts = excluded.attempts,
      submitted_at = excluded.submitted_at, updated_at = excluded.updated_at
  `);

/** Statuses for a page of documents (invoice_id / return_id); the caller binds the tenant and a JSON array of ids. */
export const selectEinvoiceStatuses = (db: Db) => db.prepare(`
    SELECT document_id, document_kind, document_number, document_type, status, buyer_endpoint, fta_reference, errors, updated_at
      FROM einvoice_documents
     WHERE tenant_id = ? AND document_id IN (SELECT value FROM json_each(?))
  `);

export const countEinvoiceStatuses = (db: Db) => db.prepare(`
    SELECT status, COUNT(*) AS count FROM einvoice_documents WHERE tenant_id = ? GROUP BY status
  `);

export const selectCustomerEinvoiceProfile = (db: Db) => db.prepare(`
    SELECT customer_id, name, phone, address, gstin, einvoice_profile FROM customers
     WHERE tenant_id = ? AND customer_id = ? AND (is_deleted IS NULL OR is_deleted = 0)
  `);

export const updateCustomerEinvoiceProfile = (db: Db) => db.prepare(`
    UPDATE customers SET einvoice_profile = ?, sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP
     WHERE tenant_id = ? AND customer_id = ?
  `);

/** In-scope B2B/B2G invoices older than N days that are still NOT_SYNCED, QUEUED, or failed/invalid (14-day UAE legal limit). */
export const selectEinvoiceAgeingSummary = (db: Db) => db.prepare(`
    SELECT
      COUNT(*) AS total_count,
      COALESCE(SUM(CASE WHEN d.document_id IS NULL THEN 1 ELSE 0 END), 0) AS not_synced_count,
      COALESCE(SUM(CASE WHEN d.status = 'QUEUED' THEN 1 ELSE 0 END), 0) AS queued_count,
      COALESCE(SUM(CASE WHEN d.status IN ('VALIDATION_FAILED', 'FAILED', 'REJECTED') THEN 1 ELSE 0 END), 0) AS failed_count,
      MIN(i.created_at) AS oldest_created_at
    FROM invoices i
    LEFT JOIN customers c ON c.customer_id = i.customer_id AND c.tenant_id = i.tenant_id
    LEFT JOIN einvoice_documents d ON d.document_id = i.invoice_id AND d.tenant_id = i.tenant_id
    WHERE i.tenant_id = ?
      AND (i.is_deleted IS NULL OR i.is_deleted = 0)
      AND UPPER(COALESCE(i.invoice_type, 'GST')) NOT IN ('QUOTATION', 'ESTIMATE', 'HELD', 'FILING_ONLY')
      AND datetime(i.created_at) <= datetime('now', '-' || CAST(? AS INTEGER) || ' days')
      AND (
        (i.customer_gstin IS NOT NULL AND TRIM(i.customer_gstin) != '')
        OR (c.einvoice_profile IS NOT NULL AND TRIM(c.einvoice_profile) NOT IN ('', '{}'))
      )
      AND (
        d.document_id IS NULL
        OR d.status IN ('QUEUED', 'VALIDATION_FAILED', 'FAILED', 'REJECTED')
      )
  `);
