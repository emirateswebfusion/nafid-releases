import React, { useRef } from 'react';
import { getCurrencyPrefix } from '../../../utils/localization/storeProfile';
import clsx from 'clsx';
import { DateRangeFilter } from '../../ui/DateRangeFilter';
import { TYPE_CONFIG, QUICK_CATEGORIES, formatDateTime } from '../paymentMethodsTypes';
import { formatCurrency } from '../../../utils/pricing/money';
import {
  PlusCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Search,
  X,
  History,
  Pencil,
  Trash2,
  BookOpen,
  Check,
  Loader2,
} from 'lucide-react';
import { Input } from '../../ui/Input';
import { Skeleton } from '../../ui/Skeleton';
import type { PaymentSource, SourceTransaction } from '../paymentMethodsTypes';
import type { PaymentMethodsState } from '../hooks/usePaymentMethodsState';

export interface PaymentTransactionsViewProps {
  filteredTransactions: SourceTransaction[];
  isOwner: boolean;
  saveTransaction: () => Promise<boolean>;
  startEditTransaction: (t: SourceTransaction) => void;
  cancelEditTransaction: () => void;
  deleteTransaction: (t: SourceTransaction) => Promise<void>;
  txTotalIn: number;
  txTotalOut: number;
  selectedSource: PaymentSource;
  pmState: PaymentMethodsState;
}

const LOG_PRESETS = ['Vehicle Repair', 'Tea / Snacks', ...QUICK_CATEGORIES];

/** Transaction Log of the selected payment account: live balance header, bill-style continuous entry bar with optional main Ledger sync, and editable log table. */
export function PaymentTransactionsView({
  selectedSource,
  filteredTransactions,
  isOwner,
  saveTransaction,
  startEditTransaction,
  cancelEditTransaction,
  deleteTransaction,
  txTotalIn,
  txTotalOut,
  pmState,
}: PaymentTransactionsViewProps) {
  const {
    isSavingTx,
    loadingTx,
    deletingTxId,
    editingTx,
    parties,
    setShowNotes,
    setTxForm,
    setTxSearch,
    showNotes,
    txForm,
    txSearch,
  } = pmState;

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveTransaction();
    if (ok) {
      amountInputRef.current?.focus();
    }
  };

  const handleEditClick = (t: SourceTransaction) => {
    startEditTransaction(t);
    setTimeout(() => amountInputRef.current?.focus(), 0);
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      {/* Header account summary card with live balance */}
      <div className="bg-card/80 border border-border/80 rounded-3xl p-6 shadow-sm backdrop-blur-md select-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className={clsx('w-14 h-14 rounded-2xl flex items-center justify-center border shadow-inner', TYPE_CONFIG[selectedSource.type].badgeBg)}>
            {(() => {
              const Icon = TYPE_CONFIG[selectedSource.type].icon;
              return <Icon className="w-7 h-7" />;
            })()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-foreground">{selectedSource.name}</h2>
              {selectedSource.is_default === 1 && (
                <span className="text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-full px-2 py-0.5">
                  Default
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground font-semibold mt-0.5">
              {TYPE_CONFIG[selectedSource.type].label}
              {selectedSource.bank_name && ` · ${selectedSource.bank_name}`}
              {selectedSource.account_number && ` · ${selectedSource.account_number}`}
              {selectedSource.upi_id && ` · ${selectedSource.upi_id}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 self-end md:self-auto">
          <div className="text-right">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Net Cash In</span>
            <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">+{formatCurrency(txTotalIn)}</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Net Cash Out</span>
            <span className="font-mono text-sm font-bold text-red-600 dark:text-red-400">-{formatCurrency(txTotalOut)}</span>
          </div>
          <div className="text-right pl-4 border-l border-border/60">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Current Balance</span>
            <span className="font-mono text-xl font-black text-foreground">{formatCurrency(selectedSource.current_balance)}</span>
          </div>
        </div>
      </div>

      {/* Bill-Style Continuous Transaction Entry Bar */}
      {isOwner && (
        <form
          onSubmit={handleSubmit}
          className={clsx(
            'bg-card/80 border rounded-3xl p-5 shadow-sm backdrop-blur-md space-y-4 transition-colors',
            editingTx ? 'border-primary/60 ring-2 ring-primary/15' : 'border-border/80'
          )}
        >
          <div className="flex items-center justify-between border-b border-border/40 pb-3 flex-wrap gap-2">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2 select-none">
              <PlusCircle className="w-4 h-4 text-primary" />
              <span>{editingTx ? 'Edit Transaction Entry' : 'Quick Entry (Bill-Style)'}</span>
              {!editingTx && (
                <span className="text-[10px] font-semibold normal-case tracking-normal text-muted-foreground">
                  — press Enter to add continuously
                </span>
              )}
            </h3>
            <div className="flex items-center gap-2">
              {editingTx && (
                <button
                  type="button"
                  onClick={cancelEditTransaction}
                  className="px-3 py-1 rounded-xl text-xs font-bold bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => setTxForm({ ...txForm, type: 'CASH_IN' })}
                className={clsx(
                  'px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  txForm.type === 'CASH_IN' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-muted text-muted-foreground hover:text-foreground'
                )}
              >
                + Money In (Deposit)
              </button>
              <button
                type="button"
                onClick={() => setTxForm({ ...txForm, type: 'CASH_OUT' })}
                className={clsx(
                  'px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  txForm.type === 'CASH_OUT' ? 'bg-red-600 text-white shadow-sm' : 'bg-muted text-muted-foreground hover:text-foreground'
                )}
              >
                - Money Out (Withdrawal)
              </button>
            </div>
          </div>

          {/* Quick Category Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mr-1 select-none">Presets:</span>
            {LOG_PRESETS.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setTxForm({ ...txForm, category: cat });
                  amountInputRef.current?.focus();
                }}
                className={clsx(
                  'px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all cursor-pointer',
                  txForm.category === cat
                    ? 'bg-primary/10 border-primary/40 text-primary font-bold'
                    : 'bg-muted/40 border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label className="text-[10px] font-bold text-muted-foreground mb-1 block uppercase tracking-wider">Amount ({getCurrencyPrefix()}) *</label>
              <Input
                ref={amountInputRef}
                type="number"
                step="any"
                min="0"
                value={txForm.amount}
                onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="text-[10px] font-bold text-muted-foreground mb-1 block uppercase tracking-wider">Description / Category</label>
              <Input
                value={txForm.category}
                onChange={e => setTxForm({ ...txForm, category: e.target.value })}
                placeholder="e.g. Vehicle repair, Tea, Indian Glass House"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="text-[10px] font-bold text-muted-foreground mb-1 block uppercase tracking-wider">Reference / UTR</label>
              <Input
                value={txForm.reference_number}
                onChange={e => setTxForm({ ...txForm, reference_number: e.target.value })}
                placeholder="e.g. UTR-94827103"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={isSavingTx}
                className={clsx(
                  'w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-sm disabled:opacity-50 cursor-pointer h-10',
                  editingTx
                    ? 'bg-primary text-primary-foreground shadow-primary/20'
                    : txForm.type === 'CASH_IN'
                      ? 'bg-emerald-600 text-white shadow-emerald-900/20'
                      : 'bg-red-600 text-white shadow-red-900/20'
                )}
              >
                {editingTx ? (
                  <Check className="w-4 h-4" />
                ) : txForm.type === 'CASH_IN' ? (
                  <ArrowDownToLine className="w-4 h-4" />
                ) : (
                  <ArrowUpFromLine className="w-4 h-4" />
                )}
                <span>{isSavingTx ? 'Saving...' : editingTx ? 'Save Edit' : 'Post Entry'}</span>
              </button>
            </div>
          </div>

          {/* Optional Add to Main Ledger Toggle + Party Picker */}
          <div className="pt-2 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={txForm.sync_to_ledger}
                  onChange={e => {
                    const checked = e.target.checked;
                    setTxForm({
                      ...txForm,
                      sync_to_ledger: checked,
                      party_id: checked ? txForm.party_id : '',
                      party_name: checked ? txForm.party_name : '',
                    });
                  }}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                />
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-primary" />
                  Add to Main Ledger
                </span>
              </label>

              {txForm.sync_to_ledger ? (
                <select
                  value={txForm.party_id}
                  onChange={e => {
                    const id = e.target.value;
                    const found = parties.find(p => p.party_id === id);
                    setTxForm({
                      ...txForm,
                      party_id: id,
                      party_name: found?.name || '',
                    });
                  }}
                  aria-label="Select party for Main Ledger"
                  className="h-9 px-3 text-xs font-semibold rounded-xl border border-primary/40 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 min-w-[220px]"
                >
                  <option value="">Select party / recipient...</option>
                  {parties.map(p => (
                    <option key={p.party_id} value={p.party_id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[11px] text-muted-foreground font-medium">
                  Stays only in {selectedSource.name}&apos;s Transaction Log
                </span>
              )}
            </div>

            {!showNotes && (
              <button
                type="button"
                onClick={() => setShowNotes(true)}
                className="text-[11px] font-bold text-primary hover:underline cursor-pointer self-start sm:self-auto"
              >
                + Add notes to transaction
              </button>
            )}
          </div>

          {showNotes && (
            <div>
              <Input
                value={txForm.notes}
                onChange={e => setTxForm({ ...txForm, notes: e.target.value })}
                placeholder="Add optional notes or reference detail..."
              />
            </div>
          )}
        </form>
      )}

      {/* Transaction Log Table */}
      <div className="bg-card/80 border border-border/80 rounded-3xl relative z-20 shadow-sm backdrop-blur-md">
        <div className="p-4 border-b border-border/60 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-extrabold text-foreground uppercase tracking-wider">Transaction Log</h3>
            <span className="text-xs text-muted-foreground font-semibold">({filteredTransactions.length} entries)</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap sm:justify-end">
            <DateRangeFilter
              align="right"
              startDate={pmState.startDate}
              endDate={pmState.endDate}
              onChange={(start, end) => {
                pmState.setStartDate(start);
                pmState.setEndDate(end);
              }}
            />
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50 pointer-events-none" />
              <input
                type="text"
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
                placeholder="Search UTR, description, notes..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-background/60 border border-border/60 rounded-xl focus:outline-none focus:border-primary transition-all font-semibold text-foreground"
              />
              {txSearch && (
                <button
                  onClick={() => setTxSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground p-0.5 hover:text-foreground rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {loadingTx ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 rounded-xl" />)}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <History className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-xs font-semibold">No transactions recorded in this account&apos;s Transaction Log yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left uppercase tracking-wider text-muted-foreground border-b border-border/60 bg-muted/40 font-extrabold text-[10px]">
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Description &amp; Notes</th>
                  <th className="px-5 py-3">Reference / UTR</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Running Balance</th>
                  {isOwner && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-medium">
                {filteredTransactions.map(t => {
                  const isOpening = t.category === 'Opening Balance';
                  const isSynced = Boolean((t.sync_to_ledger && Number(t.sync_to_ledger) === 1) || t.linked_ledger_id);
                  const isEditingThis = editingTx?.transaction_id === t.transaction_id;
                  const isDeletingThis = deletingTxId === t.transaction_id;

                  return (
                    <tr
                      key={t.transaction_id}
                      className={clsx(
                        'transition-colors',
                        isEditingThis ? 'bg-primary/5' : 'hover:bg-muted/30'
                      )}
                    >
                      <td className="px-5 py-3.5 text-muted-foreground font-mono whitespace-nowrap">
                        {formatDateTime(t.transaction_date)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={clsx(
                          'inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border',
                          t.type === 'CASH_IN'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
                        )}>
                          {t.type === 'CASH_IN' ? <ArrowDownToLine className="w-3 h-3" /> : <ArrowUpFromLine className="w-3 h-3" />}
                          {t.type === 'CASH_IN' ? 'Deposit' : 'Withdrawal'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-foreground">{t.category || 'Account Entry'}</span>
                          {isSynced && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25">
                              <BookOpen className="w-2.5 h-2.5" />
                              Main Ledger{t.party_name ? `: ${t.party_name}` : ''}
                            </span>
                          )}
                        </div>
                        {t.notes && <span className="text-muted-foreground text-[11px] block mt-0.5">{t.notes}</span>}
                        {t.entered_by_name && <span className="text-[10px] text-muted-foreground/70 block">By: {t.entered_by_name}</span>}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-muted-foreground font-semibold">
                        {t.reference_number ? (
                          <span className="bg-muted px-2 py-0.5 rounded border border-border/60 text-[11px]">
                            {t.reference_number}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={clsx(
                        'px-5 py-3.5 text-right font-mono font-bold whitespace-nowrap text-sm',
                        t.type === 'CASH_IN' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      )}>
                        {t.type === 'CASH_IN' ? '+' : '-'}{formatCurrency(t.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-foreground whitespace-nowrap">
                        {formatCurrency(t.running_balance)}
                      </td>
                      {isOwner && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {isOpening ? (
                            <span className="text-[10px] text-muted-foreground/60 font-semibold">Opening</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditClick(t)}
                                disabled={isDeletingThis}
                                title="Edit Entry"
                                className="p-1.5 text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted border border-border/60 rounded-lg transition-all cursor-pointer disabled:opacity-50"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteTransaction(t)}
                                disabled={isDeletingThis}
                                title="Delete Entry"
                                className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10 border border-red-500/20 rounded-lg transition-all cursor-pointer disabled:opacity-50"
                              >
                                {isDeletingThis ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
