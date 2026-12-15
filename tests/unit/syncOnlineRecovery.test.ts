import { describe, it, expect, vi, beforeEach } from 'vitest';

const fixture = vi.hoisted(() => ({
  windows: [] as Array<{ isDestroyed: () => boolean; webContents: { send: ReturnType<typeof vi.fn>; isDestroyed: () => boolean } }>,
  fetchMock: vi.fn(),
}));

vi.mock('electron', () => ({
  BrowserWindow: {
    getAllWindows: () => fixture.windows,
  },
}));

vi.mock('../../electron/db/localDb.js', () => ({
  getDb: () => ({
    transaction: (fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => fn(...args),
  }),
}));

vi.mock('../../electron/db/statements/sync/syncTransport.js', () => ({
  selectSettings: () => ({ get: () => undefined }),
  selectSyncMeta: () => ({ get: () => undefined }),
  insertSyncMeta: () => ({ run: vi.fn() }),
}));

vi.mock('../../electron/db/statements/sync/accountMetadata.js', () => ({
  read: () => ({ get: () => undefined }),
  write: () => ({ run: vi.fn() }),
  remove: () => ({ run: vi.fn() }),
}));

vi.mock('../../electron/db/statements/outbox.js', () => ({
  withSyncApplyGuard: (_db: unknown, fn: () => unknown) => fn(),
}));

vi.mock('../../electron/sync/cloudAccess.js', () => ({
  calculateEffectiveCloudAccess: () => ({ isCloudAllowed: true, stateName: 'LOCAL_PLUS_CLOUD', activeReason: 'ok' }),
}));

vi.mock('../../electron/sync/syncConfig.js', () => ({
  CURSOR_REPLAY_SECONDS: 5,
  FETCH_TIMEOUT_MS: 5000,
  PULL_MAX_PAGES: 2,
  PULL_MAX_RETRIES: 3,
  PULL_PAGE_SIZE: 10,
  getAuthConfig: () => ({ tenant_id: 't1', jwt_token: 'tok' }),
}));

vi.mock('../../electron/services/lanPairing.js', () => ({
  LAN_KEY_HEADER: 'x-lan-key',
  getLanPairingKey: () => 'key',
}));

import { syncState } from '../../electron/sync/syncState.js';
import { getOnlineStatus, notifyOnlineStatus } from '../../electron/sync/syncProgress.js';
import { pushBatch } from '../../electron/sync/syncTransport.js';

describe('sync online status recovery and 429 retries', () => {
  beforeEach(() => {
    fixture.windows = [];
    fixture.fetchMock.mockReset();
    vi.stubGlobal('fetch', fixture.fetchMock);
    syncState.isSyncActive = true;
    syncState.currentActiveRoute = 'NONE';
    syncState.lastPushRejections = null;
  });

  it('broadcasts sync:online-status to all non-destroyed windows even when index 0 is another window', () => {
    const hiddenWin = { isDestroyed: () => false, webContents: { send: vi.fn(), isDestroyed: () => false } };
    const destroyedWin = { isDestroyed: () => true, webContents: { send: vi.fn(), isDestroyed: () => true } };
    const mainWin = { isDestroyed: () => false, webContents: { send: vi.fn(), isDestroyed: () => false } };
    fixture.windows = [hiddenWin, destroyedWin, mainWin];

    notifyOnlineStatus(true, 'CLOUD');

    expect(getOnlineStatus()).toEqual({ online: true, route: 'CLOUD' });
    expect(hiddenWin.webContents.send).toHaveBeenCalledWith('sync:online-status', true, 'CLOUD');
    expect(destroyedWin.webContents.send).not.toHaveBeenCalled();
    expect(mainWin.webContents.send).toHaveBeenCalledWith('sync:online-status', true, 'CLOUD');
  });

  it('retries pushBatch on HTTP 429 and succeeds on subsequent attempt', async () => {
    fixture.fetchMock
      .mockResolvedValueOnce(new Response('rate limited', { status: 429, headers: { 'retry-after': '0' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ synced: ['id-1'], failed: [] }), { status: 200 }));

    const synced = await pushBatch('/api/sync/products', 'tok', [{ product_id: 'id-1' }], 'products', 'Products');

    expect(synced).toEqual(['id-1']);
    expect(fixture.fetchMock).toHaveBeenCalledTimes(2);
  });
});
