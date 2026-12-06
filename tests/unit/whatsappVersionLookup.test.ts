import { afterEach, expect, it, vi } from 'vitest';
vi.mock('electron', () => ({ app: { getPath: () => '' }, BrowserWindow: { getAllWindows: () => [] }, ipcMain: { handle: vi.fn(), once: vi.fn() }, powerMonitor: { on: vi.fn() } }));
vi.mock('../../electron/hardware/receiptHtml.js', () => ({ buildReceiptHtml: vi.fn() }));
import { isWhatsAppSessionUnusable, resolveWhatsAppVersion } from '../../electron/whatsapp/whatsappService';
afterEach(() => vi.useRealTimers());
it('uses the looked-up WhatsApp Web version when GitHub answers', async () => {
  await expect(resolveWhatsAppVersion(async () => ({ version: [2, 3000, 1] }))).resolves.toEqual([2, 3000, 1]);
});
it('falls back to the bundled version when the lookup fails', async () => {
  await expect(resolveWhatsAppVersion(() => Promise.reject(new Error('blocked')))).resolves.toBeUndefined();
});
it('stops waiting for a stalled lookup so the QR can still be generated', async () => {
  vi.useFakeTimers();
  const result = resolveWhatsAppVersion(() => new Promise(() => {}));
  await vi.advanceTimersByTimeAsync(8000);
  await expect(result).resolves.toBeUndefined();
});
it('falls back to the secondary version lookup when the primary returns isLatest: false', async () => {
  await expect(
    resolveWhatsAppVersion(
      async () => ({ version: [2, 3000, 1], isLatest: false }),
      async () => ({ version: [2, 3000, 2], isLatest: true }),
    )
  ).resolves.toEqual([2, 3000, 2]);
});
it('keeps WhatsApp credentials on transient badSession/multideviceMismatch and only wipes on loggedOut or repeated failures', () => {
  const reasons = { loggedOut: 401, badSession: 500, multideviceMismatch: 411 };
  expect(isWhatsAppSessionUnusable(401, 0, reasons)).toBe(true);
  expect(isWhatsAppSessionUnusable(500, 1, reasons)).toBe(false);
  expect(isWhatsAppSessionUnusable(500, 2, reasons)).toBe(false);
  expect(isWhatsAppSessionUnusable(500, 3, reasons)).toBe(true);
  expect(isWhatsAppSessionUnusable(411, 1, reasons)).toBe(false);
  expect(isWhatsAppSessionUnusable(411, 3, reasons)).toBe(true);
  expect(isWhatsAppSessionUnusable(408, 10, reasons)).toBe(false);
});
