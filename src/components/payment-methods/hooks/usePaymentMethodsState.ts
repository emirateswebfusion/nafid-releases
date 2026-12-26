import { useState } from 'react';
import { type View, type PaymentSource, defaultForm, defaultTxForm, type SourceTransaction, type TxFormState } from '../paymentMethodsTypes';
import { type UpiPageConfig, DEFAULT_UPI_PAGE_CONFIG } from '../../../utils/print/upiConfig';
import type { Party } from '../../../data/parties';

/**
 * State of the payment accounts screen: view, payment accounts and filters, the add / edit form, the selected account's
 * Transaction Log and bill-style entry form, parties for optional main Ledger sync, UPI page settings, delete confirmation, and loading / saving flags.
 */
export function usePaymentMethodsState() {
  const [view, setView] = useState<View>('list');
  const [sources, setSources] = useState<PaymentSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BANK' | 'CARD' | 'UPI'>('ALL');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<PaymentSource | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedSource, setSelectedSource] = useState<PaymentSource | null>(null);
  const [transactions, setTransactions] = useState<SourceTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txSearch, setTxSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [txForm, setTxForm] = useState<TxFormState>(defaultTxForm);
  const [editingTx, setEditingTx] = useState<SourceTransaction | null>(null);
  const [isSavingTx, setIsSavingTx] = useState(false);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [parties, setParties] = useState<Party[]>([]);
  const [upiPageConfig, setUpiPageConfig] = useState<UpiPageConfig>(DEFAULT_UPI_PAGE_CONFIG);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [sourceToDelete, setSourceToDelete] = useState<PaymentSource | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);

  return {
    startDate, setStartDate, endDate, setEndDate, view, setView, sources, setSources, loading, setLoading, search, setSearch, typeFilter, setTypeFilter,
    statusMessage, setStatusMessage, copiedId, setCopiedId, editing, setEditing, form, setForm, isSaving,
    setIsSaving, selectedSource, setSelectedSource, transactions, setTransactions, loadingTx, setLoadingTx, txSearch,
    setTxSearch, showNotes, setShowNotes, txForm, setTxForm, editingTx, setEditingTx, isSavingTx, setIsSavingTx,
    deletingTxId, setDeletingTxId, parties, setParties, upiPageConfig,
    setUpiPageConfig, togglingId, setTogglingId, deleteConfirmOpen, setDeleteConfirmOpen, sourceToDelete,
    setSourceToDelete, deleteSaving, setDeleteSaving,
  };
}

export type PaymentMethodsState = ReturnType<typeof usePaymentMethodsState>;
