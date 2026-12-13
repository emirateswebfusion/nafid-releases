import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('missing pull-cursor recovery & PurchaseBillManager sync refresh', () => {
  it('bypasses checkCloudStatus when hasMissingCatalogCursor is true and guards cloud_check_cursor', () => {
    const src = read('electron/sync/syncCycle.ts');
    expect(src).toContain('const cloudCheckSince = hasMissingCatalogCursor ? null : (getMeta(checkCursorKey) || latestPulledTs);');
    expect(src).toContain('if (!deltaRes.incomplete)');
    expect(src).toContain('if (!getMeta(cursorKey(tenantId, table))) incomplete = true;');
  });

  it('subscribes PurchaseBillManager to bridgeEvents.onSyncDataUpdated', () => {
    const src = read('src/components/purchase/PurchaseBillManager.tsx');
    expect(src).toContain('bridgeEvents.onSyncDataUpdated');
  });
});
