import { BrowserWindow } from 'electron';
import path from 'path';

let reusableReceiptWindow: BrowserWindow | null = null;
let receiptWindowBusy = false;

/** Creates a hidden BrowserWindow sized for a thermal receipt roll. */
export function createReceiptBrowserWindow(widthMm: number): BrowserWindow {
  return new BrowserWindow({
    show: false,
    width: Math.ceil(widthMm * 96 / 25.4),
    height: 4000,
    useContentSize: true,
    webPreferences: {
      backgroundThrottling: false,
      preload: path.join(__dirname, '../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
}

/** Pre-warms a hidden receipt window after startup so the first checkout avoids renderer spawn cost. */
export function warmReceiptWindow(): void {
  if (receiptWindowBusy || (reusableReceiptWindow && !reusableReceiptWindow.isDestroyed())) return;
  try {
    reusableReceiptWindow = createReceiptBrowserWindow(80);
  } catch { /* ignore pre-warm failures */ }
}

/** Acquires the reusable receipt window if idle, or falls back to a dedicated window for concurrent jobs. */
export function acquireReceiptWindow(widthMm: number): { win: BrowserWindow; isReusable: boolean } {
  if (!receiptWindowBusy && reusableReceiptWindow && !reusableReceiptWindow.isDestroyed()) {
    receiptWindowBusy = true;
    const targetWidth = Math.ceil(widthMm * 96 / 25.4);
    if (typeof reusableReceiptWindow.setContentSize === 'function') {
      reusableReceiptWindow.setContentSize(targetWidth, 4000);
    }
    return { win: reusableReceiptWindow, isReusable: true };
  }
  const win = createReceiptBrowserWindow(widthMm);
  if (!receiptWindowBusy) {
    reusableReceiptWindow = win;
    receiptWindowBusy = true;
    return { win, isReusable: true };
  }
  return { win, isReusable: false };
}

/** Releases a receipt window after printing, keeping healthy reusable windows alive. */
export function releaseReceiptWindow(win: BrowserWindow, isReusable: boolean, keepAlive: boolean): void {
  if (isReusable) {
    receiptWindowBusy = false;
    if (!keepAlive) {
      if (reusableReceiptWindow === win) reusableReceiptWindow = null;
      if (!win.isDestroyed()) win.close();
    }
    return;
  }
  if (!keepAlive && !win.isDestroyed()) {
    win.close();
  }
}

/** Returns true if the given window is the hidden reusable thermal receipt renderer. */
export function isReusableReceiptWindow(win: BrowserWindow | undefined): boolean {
  return Boolean(win && reusableReceiptWindow && win === reusableReceiptWindow);
}

/** Closes the cached receipt window on app shutdown. */
export function closeReusableReceiptWindow(): void {
  receiptWindowBusy = false;
  if (reusableReceiptWindow && !reusableReceiptWindow.isDestroyed()) {
    reusableReceiptWindow.close();
  }
  reusableReceiptWindow = null;
}
