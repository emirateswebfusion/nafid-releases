import type { Migration } from './runner.js';

export const m029PaymentTxLedgerLink: Migration = {
  version: 29,
  name: 'payment-tx-ledger-link',
  up(db) {
    const cols = (db.prepare('PRAGMA table_info(payment_source_transactions)').all() as { name: string }[]).map(c => c.name);
    if (!cols.includes('sync_to_ledger')) {
      db.exec('ALTER TABLE payment_source_transactions ADD COLUMN sync_to_ledger INTEGER NOT NULL DEFAULT 0');
    }
    if (!cols.includes('party_id')) {
      db.exec('ALTER TABLE payment_source_transactions ADD COLUMN party_id TEXT');
    }
    if (!cols.includes('party_name')) {
      db.exec('ALTER TABLE payment_source_transactions ADD COLUMN party_name TEXT');
    }
    if (!cols.includes('linked_ledger_id')) {
      db.exec('ALTER TABLE payment_source_transactions ADD COLUMN linked_ledger_id TEXT');
    }
  },
};
