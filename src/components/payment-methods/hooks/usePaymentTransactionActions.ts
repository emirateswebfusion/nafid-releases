import { defaultTxForm, type PaymentSource, type SourceTransaction } from '../paymentMethodsTypes';
import { paymentSourcesApi } from '../../../data/paymentSources';
import { partiesApi } from '../../../data/parties';
import { hasBridge } from '../../../data/client';
import type { PaymentMethodsState } from './usePaymentMethodsState';

export interface UsePaymentTransactionActionsContext {
  loadSources: (silent?: boolean) => Promise<void>;
  showMessage: (text: string, type?: "success" | "error") => void;
  tenantId: string | null;
  userId: string | null;
  userName: string | null;
  pmState: PaymentMethodsState;
}

/** Open the selected payment account's Transaction Log and add / edit / delete entries with optional main Ledger sync. */
export function usePaymentTransactionActions(ctx: UsePaymentTransactionActionsContext) {
  const { loadSources, showMessage, tenantId, userId, userName } = ctx;
  const {
    selectedSource, editingTx, setEditingTx, setIsSavingTx, setDeletingTxId, setLoadingTx,
    setSelectedSource, setShowNotes, setTransactions, setTxForm, setTxSearch, setView, setParties, txForm,
  } = ctx.pmState;

  const refreshTransactions = async (sourceId: string) => {
    try {
      const res = await paymentSourcesApi.getTransactions({ source_id: sourceId, tenant_id: tenantId || '' });
      setTransactions(Array.isArray(res) ? res : []);
    } catch {
      setTransactions([]);
    }
  };

  const openTransactions = async (s: PaymentSource) => {
    setSelectedSource(s);
    setView('transactions');
    setTxSearch('');
    setShowNotes(false);
    setEditingTx(null);
    setTxForm({ ...defaultTxForm, type: 'CASH_IN' });
    setLoadingTx(true);
    try {
      const txPromise = paymentSourcesApi.getTransactions({ source_id: s.source_id, tenant_id: tenantId || '' });
      const partiesPromise = hasBridge('dbGetParties')
        ? partiesApi.getParties(tenantId || '').catch(() => [])
        : Promise.resolve([]);
      const [res, partyList] = await Promise.all([txPromise, partiesPromise]);
      setTransactions(Array.isArray(res) ? res : []);
      if (Array.isArray(partyList)) setParties(partyList);
    } catch {
      setTransactions([]);
    } finally {
      setLoadingTx(false);
    }
  };

  const startEditTransaction = (t: SourceTransaction) => {
    setEditingTx(t);
    setShowNotes(Boolean(t.notes));
    setTxForm({
      type: t.type === 'CASH_OUT' ? 'CASH_OUT' : 'CASH_IN',
      amount: String(t.amount ?? ''),
      category: t.category || '',
      notes: t.notes || '',
      reference_number: t.reference_number || '',
      sync_to_ledger: Boolean(t.sync_to_ledger && Number(t.sync_to_ledger) === 1) || Boolean(t.linked_ledger_id),
      party_id: t.party_id || '',
      party_name: t.party_name || '',
    });
  };

  const cancelEditTransaction = () => {
    setEditingTx(null);
    setShowNotes(false);
    setTxForm(prev => ({ ...defaultTxForm, type: prev.type }));
  };

  const saveTransaction = async (): Promise<boolean> => {
    if (!selectedSource) return false;
    const amount = parseFloat(txForm.amount);
    if (!isFinite(amount) || amount <= 0) {
      showMessage('Please enter a valid positive amount', 'error');
      return false;
    }
    if (txForm.sync_to_ledger && !txForm.party_id) {
      showMessage('Please select a party to sync this entry to the main Ledger', 'error');
      return false;
    }

    setIsSavingTx(true);
    try {
      const payload = {
        tenant_id: tenantId,
        source_id: selectedSource.source_id,
        type: txForm.type,
        amount,
        category: txForm.category.trim() || null,
        notes: txForm.notes.trim() || null,
        reference_number: txForm.reference_number.trim() || null,
        sync_to_ledger: txForm.sync_to_ledger,
        party_id: txForm.sync_to_ledger ? txForm.party_id : null,
        party_name: txForm.sync_to_ledger ? txForm.party_name : null,
        entered_by: userId,
        entered_by_name: userName,
      };

      const res = editingTx
        ? await paymentSourcesApi.updateTransaction({ ...payload, transaction_id: editingTx.transaction_id })
        : await paymentSourcesApi.addTransaction(payload);

      if (!res.success) {
        showMessage(res.error || 'Failed to save transaction', 'error');
        return false;
      }

      if (editingTx) {
        showMessage(txForm.sync_to_ledger ? 'Entry updated & synced to main Ledger' : 'Transaction entry updated');
      } else {
        showMessage(
          txForm.sync_to_ledger
            ? 'Entry added & synced to main Ledger'
            : (txForm.type === 'CASH_IN' ? 'Money In added to Transaction Log' : 'Money Out added to Transaction Log')
        );
      }

      if (typeof res.balance === 'number') {
        const nextBalance = res.balance;
        setSelectedSource(prev => prev && prev.source_id === selectedSource.source_id ? { ...prev, current_balance: nextBalance } : prev);
      }

      setEditingTx(null);
      setShowNotes(false);
      // Keep the current direction (CASH_IN / CASH_OUT) for fast continuous bill-style entry; reset ledger sync to avoid accidental sync.
      setTxForm(prev => ({ ...defaultTxForm, type: prev.type }));
      await refreshTransactions(selectedSource.source_id);
      await loadSources(true);
      return true;
    } catch (e) {
      showMessage((e as { message?: string } | null)?.message || 'Operation failed', 'error');
      return false;
    } finally {
      setIsSavingTx(false);
    }
  };

  const deleteTransaction = async (t: SourceTransaction) => {
    if (!selectedSource) return;
    setDeletingTxId(t.transaction_id);
    try {
      const res = await paymentSourcesApi.deleteTransaction({
        transaction_id: t.transaction_id,
        tenant_id: tenantId || '',
      });
      if (!res.success) {
        showMessage(res.error || 'Failed to delete transaction', 'error');
        return;
      }
      if (editingTx?.transaction_id === t.transaction_id) {
        cancelEditTransaction();
      }
      if (typeof res.balance === 'number') {
        const nextBalance = res.balance;
        setSelectedSource(prev => prev && prev.source_id === selectedSource.source_id ? { ...prev, current_balance: nextBalance } : prev);
      }
      showMessage(t.linked_ledger_id ? 'Entry deleted & removed from main Ledger' : 'Transaction entry deleted');
      await refreshTransactions(selectedSource.source_id);
      await loadSources(true);
    } catch (e) {
      showMessage((e as { message?: string } | null)?.message || 'Delete failed', 'error');
    } finally {
      setDeletingTxId(null);
    }
  };

  return { openTransactions, saveTransaction, startEditTransaction, cancelEditTransaction, deleteTransaction };
}
