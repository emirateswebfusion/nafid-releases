import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { isDesktopRuntime } from '../../../data/client';
import { einvoiceApi, type EinvoiceAgeingSummary } from '../../../data/einvoice';
import { isUaeStore } from '../../../utils/localization/storeProfile';

/**
 * UAE-only alert shown when any in-scope B2B/B2G invoice has been NOT_SYNCED, QUEUED,
 * or VALIDATION_FAILED / FAILED for more than 3 days (approaching the UAE 14-day legal issue limit).
 */
export function EinvoiceAgeingBanner({ tenantId }: { tenantId: string | null }) {
  const [data, setData] = useState<{ summary: EinvoiceAgeingSummary; ageDays: number | null } | null>(null);
  const isUae = isUaeStore();

  useEffect(() => {
    if (!isUae || !isDesktopRuntime() || !tenantId) return;
    let active = true;
    void einvoiceApi.getAgeingSummary({ tenant_id: tenantId, days: 3 })
      .then((res) => {
        if (!active) return;
        const oldestMs = res.oldest_created_at
          ? Date.parse(res.oldest_created_at.replace(' ', 'T') + (res.oldest_created_at.includes('Z') ? '' : 'Z'))
          : NaN;
        const ageDays = Number.isFinite(oldestMs) ? Math.floor((Date.now() - oldestMs) / 86_400_000) : null;
        setData({ summary: res, ageDays });
      })
      .catch(() => { /* Non-blocking dashboard banner */ });
    return () => { active = false; };
  }, [isUae, tenantId]);

  if (!isUae || !data || data.summary.total_count <= 0) return null;
  const { summary, ageDays } = data;

  const parts: string[] = [];
  if (summary.not_synced_count > 0) parts.push(`${summary.not_synced_count} not synced`);
  if (summary.queued_count > 0) parts.push(`${summary.queued_count} queued`);
  if (summary.failed_count > 0) parts.push(`${summary.failed_count} failed / missing data`);

  const urgent = ageDays !== null && ageDays >= 10;

  return (
    <div
      role="alert"
      className={`mb-4 rounded-2xl border px-4 py-3 flex items-start gap-3 text-xs ${
        urgent
          ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
          : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
      }`}
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          UAE E-Invoicing 14-Day Legal Limit Alert: {summary.total_count} B2B/B2G{' '}
          {summary.total_count === 1 ? 'invoice is' : 'invoices are'} older than 3 days without FTA/Peppol acceptance
          {ageDays !== null ? ` (oldest: ${ageDays}d)` : ''}.
        </p>
        <p className="mt-0.5 opacity-90">
          {parts.length > 0 ? `Breakdown: ${parts.join(', ')}. ` : ''}
          Sync this terminal and review errors in Sales History or Settings → UAE E-Invoicing before the 14-day deadline.
        </p>
      </div>
    </div>
  );
}
