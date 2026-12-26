import { bindBridge } from './client';
import type { PaymentSourcesRow, PaymentSourceTransactionsRow } from './dbRows';

/** A payment account as stored. Flag columns may hold booleans written by older terminals. */
export interface PaymentSource extends Omit<PaymentSourcesRow, 'is_default' | 'is_enabled'> {
  is_default: number | boolean | null;
  is_enabled: number | boolean | null;
}

/** A transaction inside a payment account's Transaction Log, with optional main Ledger link fields. */
export interface PaymentSourceTransaction extends PaymentSourceTransactionsRow {
  sync_to_ledger?: number | boolean | null;
  party_id?: string | null;
  party_name?: string | null;
  linked_ledger_id?: string | null;
}

/** Bank/UPI payment accounts and their transaction logs. Channel catalog — the only way UI code reaches these IPC channels. */
export const paymentSourcesApi = bindBridge({
  getSources: 'dbPaymentGetSources',
  addSource: 'dbPaymentAddSource',
  updateSource: 'dbPaymentUpdateSource',
  deleteSource: 'dbPaymentDeleteSource',
  getTransactions: 'dbPaymentGetTransactions',
  addTransaction: 'dbPaymentAddTransaction',
  updateTransaction: 'dbPaymentUpdateTransaction',
  deleteTransaction: 'dbPaymentDeleteTransaction',
});
