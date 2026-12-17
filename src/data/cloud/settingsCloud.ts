import { cloudFetch } from './client';

export interface ClaimInvoicePrefixesInput {
  terminal_code: string;
  prefixes: {
    gst_b2b?: string;
    gst_b2c?: string;
  };
}

/**
 * Reserves per-terminal B2B/B2C invoice prefixes on the cloud server.
 * Throws a validation error if another terminal in the same shop already owns the prefix.
 * Ignores offline/transient errors so offline shops can still save settings locally.
 */
export async function claimInvoicePrefixes(input: ClaimInvoicePrefixesInput): Promise<void> {
  try {
    await cloudFetch<{ success: boolean }>('/api/settings/claim-invoice-prefixes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  } catch (err) {
    if (err instanceof Error && /already in use/i.test(err.message)) {
      throw err;
    }
    console.warn('[settingsCloud] Could not verify invoice prefixes online:', err);
  }
}
