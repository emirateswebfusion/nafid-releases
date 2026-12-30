import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeftRight, ArrowUpDown, FileText, Loader2, TrendingUp, X } from 'lucide-react';
import clsx from 'clsx';
import { partiesApi } from '../../../data/parties';
import { ensureSuccess } from '../../../data/client';
import { getCurrencyDecimals, getCurrencyPrefix, localizeTaxText } from '../../../utils/localization/storeProfile';
import { toStoreWallClock } from '../../../utils/time/timezoneHelper';
import { formatSignedLedgerBalance, toUtcIso } from '../partyFormat';
import type { Party } from '../partyTypes';

export interface PartyTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  parties: Party[];
  initialParty?: Party | null;
  enablePartyGst: boolean;
  enablePartyEstimate: boolean;
  defaultBalanceType: 'GST' | 'ESTIMATE';
  tenantId: string | null;
  userId: string | null;
  userName: string | null;
  getPartyBalance: (p: Party) => number;
  onTransferred: (summary: { fromName: string; toName: string; amount: number; referenceNumber?: string }) => Promise<void> | void;
}

type FieldErrors = {
  fromPartyId?: string;
  toPartyId?: string;
  amount?: string;
  submit?: string;
};

const fieldCls =
  'w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none transition-colors';

function balanceLabel(bal: number): string {
  if (bal > 0) return 'Receivable';
  if (bal < 0) return 'Payable';
  return 'Settled';
}

/**
 * Native modal `<dialog>` for recording a direct, non-cash party-to-party journal transfer.
 * From Party (B) gets DEBIT (reduces receivable); To Party (A) gets CREDIT (reduces payable).
 */
export const PartyTransferModal: React.FC<PartyTransferModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <PartyTransferDialogContent {...props} />;
};

const PartyTransferDialogContent: React.FC<PartyTransferModalProps> = ({
  onClose,
  parties,
  initialParty,
  enablePartyGst,
  enablePartyEstimate,
  defaultBalanceType,
  tenantId,
  userId,
  userName,
  getPartyBalance,
  onTransferred,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fromRef = useRef<HTMLSelectElement>(null);
  const toRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const titleId = useId();
  const fromId = useId();
  const toId = useId();
  const amountId = useId();
  const dateId = useId();
  const refId = useId();
  const notesId = useId();
  const fromErrId = useId();
  const toErrId = useId();
  const amountErrId = useId();
  const submitErrId = useId();

  const [fromPartyId, setFromPartyId] = useState(() => {
    if (!initialParty) return '';
    return getPartyBalance(initialParty) < 0 ? '' : initialParty.party_id;
  });
  const [toPartyId, setToPartyId] = useState(() => {
    if (!initialParty) return '';
    return getPartyBalance(initialParty) < 0 ? initialParty.party_id : '';
  });
  const [amount, setAmount] = useState('');
  const [balanceType, setBalanceType] = useState<'GST' | 'ESTIMATE'>(defaultBalanceType);
  const [txDate, setTxDate] = useState(() => {
    const now = toStoreWallClock();
    return `${now.date}T${now.time}`;
  });
  const [customRef, setCustomRef] = useState('');
  const [notes, setNotes] = useState('');
  const [touched, setTouched] = useState<{ from?: boolean; to?: boolean; amount?: boolean }>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const sortedParties = useMemo(
    () => [...parties].sort((a, b) => a.name.localeCompare(b.name)),
    [parties]
  );

  // Open the native top-layer <dialog> on mount and close on unmount.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const fromParty = useMemo(
    () => parties.find(p => p.party_id === fromPartyId) || null,
    [parties, fromPartyId]
  );
  const toParty = useMemo(
    () => parties.find(p => p.party_id === toPartyId) || null,
    [parties, toPartyId]
  );

  const parsedAmount = Number(amount);
  const hasValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const effectiveBalanceType: 'GST' | 'ESTIMATE' =
    enablePartyGst && enablePartyEstimate
      ? balanceType
      : enablePartyEstimate && !enablePartyGst
      ? 'ESTIMATE'
      : 'GST';

  const validate = (values: { fromPartyId: string; toPartyId: string; amount: string }): FieldErrors => {
    const next: FieldErrors = {};
    if (!values.fromPartyId) next.fromPartyId = 'Select the party settling this balance.';
    if (!values.toPartyId) next.toPartyId = 'Select the party receiving credit.';
    else if (values.fromPartyId && values.fromPartyId === values.toPartyId) {
      next.toPartyId = 'From Party and To Party must be different.';
    }
    const amt = Number(values.amount);
    if (!values.amount.trim() || !Number.isFinite(amt) || amt <= 0) {
      next.amount = 'Enter a valid amount greater than 0.';
    }
    return next;
  };

  const handleSwap = () => {
    setFromPartyId(toPartyId);
    setToPartyId(fromPartyId);
    setErrors(prev => ({ ...prev, fromPartyId: undefined, toPartyId: undefined, submit: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const nextErrors = validate({ fromPartyId, toPartyId, amount });
    setTouched({ from: true, to: true, amount: true });
    setErrors(nextErrors);

    if (nextErrors.fromPartyId) { fromRef.current?.focus(); return; }
    if (nextErrors.toPartyId) { toRef.current?.focus(); return; }
    if (nextErrors.amount) { amountRef.current?.focus(); return; }
    if (!tenantId || !fromParty || !toParty) {
      setErrors({ submit: 'Missing store or party context.' });
      return;
    }

    setIsSaving(true);
    try {
      const result = await partiesApi.addPartyTransfer({
        tenant_id: tenantId,
        from_party_id: fromParty.party_id,
        to_party_id: toParty.party_id,
        amount: parsedAmount,
        balance_type: effectiveBalanceType,
        transaction_date: toUtcIso(txDate) || new Date().toISOString(),
        reference_number: customRef.trim() || null,
        notes: notes.trim() || null,
        created_by: userId,
        created_by_name: userName || undefined,
      });
      ensureSuccess(result, 'Party transfer');
      await onTransferred({
        fromName: fromParty.name,
        toName: toParty.name,
        amount: parsedAmount,
        referenceNumber: result.reference_number,
      });
      onClose();
    } catch (err) {
      setErrors({ submit: (err as Error)?.message || 'Transfer failed. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    if (!isSaving) onClose();
  };

  const currency = getCurrencyPrefix();
  const decimals = getCurrencyDecimals();
  const fromCurrentBal = fromParty ? getPartyBalance(fromParty) : 0;
  const toCurrentBal = toParty ? getPartyBalance(toParty) : 0;
  const fromAfterBal = hasValidAmount ? fromCurrentBal - parsedAmount : fromCurrentBal;
  const toAfterBal = hasValidAmount ? toCurrentBal + parsedAmount : toCurrentBal;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
        }
      }}
      {...({ closedby: 'closerequest' } as Record<string, string>)}
      className="m-auto w-full max-w-xl rounded-3xl border border-border bg-card p-0 text-foreground shadow-2xl overscroll-contain backdrop:bg-black/50 backdrop:backdrop-blur-xs backdrop:overflow-hidden backdrop:overscroll-contain"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
            <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 id={titleId} className="text-base font-black text-foreground truncate">
              Party-to-Party Transfer
            </h1>
            <p className="text-xs text-muted-foreground">
              Move balance between two parties (no cash or bank entry)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { if (!isSaving) onClose(); }}
          disabled={isSaving}
          aria-label="Close transfer dialog"
          className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
        {/* From Party (Party B -> DEBIT) */}
        <div className="space-y-1.5">
          <label htmlFor={fromId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            From Party (settled by / gets Debit) <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <select
            ref={fromRef}
            id={fromId}
            name="from_party_id"
            required
            autoFocus
            value={fromPartyId}
            aria-invalid={Boolean(touched.from && errors.fromPartyId)}
            aria-describedby={touched.from && errors.fromPartyId ? fromErrId : undefined}
            onChange={e => {
              const value = e.target.value;
              setFromPartyId(value);
              setErrors(prev => ({
                ...prev,
                fromPartyId: undefined,
                toPartyId: value && value === toPartyId ? 'From Party and To Party must be different.' : undefined,
                submit: undefined,
              }));
            }}
            onBlur={() => {
              setTouched(prev => ({ ...prev, from: true }));
              const next = validate({ fromPartyId, toPartyId, amount });
              setErrors(prev => ({ ...prev, fromPartyId: next.fromPartyId }));
            }}
            className={clsx(fieldCls, touched.from && errors.fromPartyId && 'border-rose-500 bg-rose-500/5')}
          >
            <option value="">Select party who is settling...</option>
            {sortedParties.map(p => {
              const bal = getPartyBalance(p);
              return (
                <option key={p.party_id} value={p.party_id}>
                  {p.name} ({formatSignedLedgerBalance(bal)} {balanceLabel(bal)})
                </option>
              );
            })}
          </select>
          {touched.from && errors.fromPartyId && (
            <p id={fromErrId} className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.fromPartyId}
            </p>
          )}
        </div>

        {/* Swap Button */}
        <div className="flex justify-center -my-1">
          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-muted/60 hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
            Swap Parties
          </button>
        </div>

        {/* To Party (Party A -> CREDIT) */}
        <div className="space-y-1.5">
          <label htmlFor={toId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            To Party (paid toward / gets Credit) <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <select
            ref={toRef}
            id={toId}
            name="to_party_id"
            required
            value={toPartyId}
            aria-invalid={Boolean(touched.to && errors.toPartyId)}
            aria-describedby={touched.to && errors.toPartyId ? toErrId : undefined}
            onChange={e => {
              const value = e.target.value;
              setToPartyId(value);
              setErrors(prev => ({
                ...prev,
                toPartyId: value && value === fromPartyId ? 'From Party and To Party must be different.' : undefined,
                submit: undefined,
              }));
            }}
            onBlur={() => {
              setTouched(prev => ({ ...prev, to: true }));
              const next = validate({ fromPartyId, toPartyId, amount });
              setErrors(prev => ({ ...prev, toPartyId: next.toPartyId }));
            }}
            className={clsx(fieldCls, touched.to && errors.toPartyId && 'border-rose-500 bg-rose-500/5')}
          >
            <option value="">Select party being paid toward...</option>
            {sortedParties.map(p => {
              const bal = getPartyBalance(p);
              return (
                <option key={p.party_id} value={p.party_id}>
                  {p.name} ({formatSignedLedgerBalance(bal)} {balanceLabel(bal)})
                </option>
              );
            })}
          </select>
          {touched.to && errors.toPartyId && (
            <p id={toErrId} className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {errors.toPartyId}
            </p>
          )}
        </div>

        {/* GST vs Estimate radio group (only when both are enabled) */}
        {enablePartyGst && enablePartyEstimate && (
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
              Adjust Against
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              <label
                className={clsx(
                  'flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-xs font-black cursor-pointer transition-colors',
                  balanceType === 'GST'
                    ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                )}
              >
                <input
                  type="radio"
                  name="transfer_balance_type"
                  value="GST"
                  checked={balanceType === 'GST'}
                  onChange={() => setBalanceType('GST')}
                  className="accent-sky-600"
                />
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                {localizeTaxText('GST')} Balance
              </label>
              <label
                className={clsx(
                  'flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-xs font-black cursor-pointer transition-colors',
                  balanceType === 'ESTIMATE'
                    ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                )}
              >
                <input
                  type="radio"
                  name="transfer_balance_type"
                  value="ESTIMATE"
                  checked={balanceType === 'ESTIMATE'}
                  onChange={() => setBalanceType('ESTIMATE')}
                  className="accent-violet-600"
                />
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                Estimate Balance
              </label>
            </div>
          </fieldset>
        )}

        {/* Amount + Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor={amountId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Amount ({currency}) <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              ref={amountRef}
              id={amountId}
              name="amount"
              type="text"
              inputMode="decimal"
              required
              placeholder="0.00"
              value={amount}
              aria-invalid={Boolean(touched.amount && errors.amount)}
              aria-describedby={touched.amount && errors.amount ? amountErrId : undefined}
              onChange={e => {
                const raw = e.target.value;
                if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                  setAmount(raw);
                  setErrors(prev => ({ ...prev, amount: undefined, submit: undefined }));
                }
              }}
              onBlur={() => {
                setTouched(prev => ({ ...prev, amount: true }));
                const next = validate({ fromPartyId, toPartyId, amount });
                setErrors(prev => ({ ...prev, amount: next.amount }));
              }}
              className={clsx(fieldCls, 'font-mono font-black text-base', touched.amount && errors.amount && 'border-rose-500 bg-rose-500/5')}
            />
            {touched.amount && errors.amount && (
              <p id={amountErrId} className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {errors.amount}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={dateId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Date &amp; Time
            </label>
            <input
              id={dateId}
              name="transaction_date"
              type="datetime-local"
              value={txDate}
              onChange={e => setTxDate(e.target.value)}
              className={fieldCls}
            />
          </div>
        </div>

        {/* Optional reference + remarks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor={refId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              External Ref # (Optional)
            </label>
            <input
              id={refId}
              name="reference_number"
              type="text"
              placeholder="e.g. INV-102"
              value={customRef}
              onChange={e => setCustomRef(e.target.value)}
              className={fieldCls}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={notesId} className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Remarks (Optional)
            </label>
            <input
              id={notesId}
              name="notes"
              type="text"
              placeholder="Direct settlement note"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className={fieldCls}
            />
          </div>
        </div>

        {/* Live Balance Impact Preview */}
        {fromParty && toParty && fromParty.party_id !== toParty.party_id && (
          <div className="rounded-2xl border border-border bg-muted/40 p-3.5 space-y-2 text-xs">
            <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Balance Impact Preview
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground truncate">{fromParty.name}</span>
              <span className="font-mono text-right shrink-0">
                <span className="text-muted-foreground">{formatSignedLedgerBalance(fromCurrentBal)}</span>
                <span className="mx-1.5 text-muted-foreground">→</span>
                <span className="font-black text-foreground">{formatSignedLedgerBalance(fromAfterBal)}</span>
                {hasValidAmount && (
                  <span className="ml-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    (DEBIT {currency}{parsedAmount.toFixed(decimals)})
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground truncate">{toParty.name}</span>
              <span className="font-mono text-right shrink-0">
                <span className="text-muted-foreground">{formatSignedLedgerBalance(toCurrentBal)}</span>
                <span className="mx-1.5 text-muted-foreground">→</span>
                <span className="font-black text-foreground">{formatSignedLedgerBalance(toAfterBal)}</span>
                {hasValidAmount && (
                  <span className="ml-1.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    (CREDIT {currency}{parsedAmount.toFixed(decimals)})
                  </span>
                )}
              </span>
            </div>
            <p className="pt-1.5 border-t border-border/60 text-[11px] font-semibold text-muted-foreground">
              Cash Drawer / Bank Accounts: <span className="text-foreground font-bold">No change</span>
            </p>
          </div>
        )}

        {errors.submit && (
          <div id={submitErrId} role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            {errors.submit}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <button
            type="button"
            onClick={() => { if (!isSaving) onClose(); }}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl border border-border bg-background hover:bg-muted text-xs font-bold text-foreground transition-colors cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition-all active:scale-95 cursor-pointer disabled:opacity-60 flex items-center gap-2 shadow-sm"
          >
            {isSaving ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Posting...</>
            ) : (
              <><ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" /> Post Transfer</>
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
};
