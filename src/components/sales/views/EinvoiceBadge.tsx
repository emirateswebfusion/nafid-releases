import { useState } from 'react';
import clsx from 'clsx';
import { Loader2, RotateCcw } from 'lucide-react';
import type { EinvoiceStatus, EinvoiceStatusRow } from '../../../data/einvoice';
import { einvoiceCloud } from '../../../data/cloud/einvoiceCloud';
import { useAuthStore } from '../../../store/authStore';
import { einvoiceErrorLines, einvoiceStatusLabel, needsPaperCopy, type StatusTone } from '../../../utils/einvoice/einvoice';

const TONES: Record<StatusTone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  pending: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  error: 'bg-red-500/10 text-red-600 dark:text-red-400',
};

const RETRYABLE: ReadonlySet<EinvoiceStatus> = new Set(['FAILED', 'REJECTED', 'VALIDATION_FAILED']);

/** UAE e-invoice status of one invoice; the tooltip lists missing data / ASP errors and the paper-copy requirement. */
export function EinvoiceBadge({ row }: { row: EinvoiceStatusRow | undefined }) {
  const { role } = useAuthStore();
  const [retrying, setRetrying] = useState(false);
  const [queuedOverride, setQueuedOverride] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const effectiveStatus: EinvoiceStatus | undefined = queuedOverride ? 'QUEUED' : row?.status;
  const { label, tone } = einvoiceStatusLabel(effectiveStatus);
  const canRetry = Boolean(
    row && !queuedOverride && RETRYABLE.has(row.status) && (role === 'ADMIN' || role === 'SUPER_ADMIN'),
  );

  const details = [
    ...(row ? einvoiceErrorLines(row.errors).filter(line => !['B2C', 'NOT_A_SALE', 'DELETED'].includes(line)) : []),
    ...(row?.fta_reference ? [`FTA reference ${row.fta_reference}`] : []),
    ...(row && needsPaperCopy(row.buyer_endpoint) && row.status !== 'NOT_REQUIRED' ? ['Buyer is not on e-invoicing yet: also give a printed tax invoice'] : []),
    ...(retryError ? [`Retry error: ${retryError}`] : []),
  ];

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!row || retrying) return;
    setRetrying(true);
    setRetryError(null);
    try {
      await einvoiceCloud.retryDocument(row.document_id);
      setQueuedOverride(true);
      void einvoiceCloud.processNow().catch(() => {});
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={details.join('\n') || undefined}
        className={clsx('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap', TONES[tone])}
      >
        {label}{details.length > 0 && effectiveStatus !== 'REPORTED' ? ' ⓘ' : ''}
      </span>
      {canRetry && (
        <button
          type="button"
          onClick={(e) => void handleRetry(e)}
          disabled={retrying}
          title="Retry e-invoice submission"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-border bg-card hover:bg-muted text-[10px] font-bold text-primary cursor-pointer disabled:opacity-60 transition-colors"
        >
          {retrying ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
          Retry
        </button>
      )}
    </span>
  );
}
