import { useEffect, useState, type CSSProperties } from 'react';
import { useAuthStore } from '../../store/authStore';
import { authApi } from '../../data/auth';
import { hasBridge, isDesktopRuntime } from '../../data/client';
import { settingsApi } from '../../data/settings';

function parseShowShopName(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized !== 'false' && normalized !== '0' && normalized !== '';
  }
  return Boolean(value);
}

/**
 * Resolves the shop name and `label_show_shop_name` setting inside isolated
 * barcode print windows, including staff PIN and offline sessions where
 * `auth:getToken` has no cloud payload.
 */
export function useBarcodeShopHeader() {
  const authShopName = useAuthStore((state: { shopName: string | null }) => state.shopName);
  const [shopName, setShopName] = useState<string | null>(null);
  const [shopNameReady, setShopNameReady] = useState(false);
  const [showShopName, setShowShopName] = useState(true);
  const [showShopNameReady, setShowShopNameReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let name = authShopName || null;
      let tid = useAuthStore.getState().tenantId;

      if (isDesktopRuntime() && hasBridge('authGetToken')) {
        try {
          const stored = await authApi.getToken();
          if (stored) {
            if (stored.shop_name) name = stored.shop_name;
            if (stored.tenant_id) tid = stored.tenant_id;
          }
        } catch {
          // fall back to other session sources
        }
      }

      if (isDesktopRuntime() && (!name || !tid) && hasBridge('authGetOfflineSession')) {
        try {
          const offline = await authApi.getOfflineSession() as { shop_name?: string; tenant_id?: string } | null;
          if (offline) {
            if (!name && offline.shop_name) name = offline.shop_name;
            if (!tid && offline.tenant_id) tid = offline.tenant_id;
          }
        } catch {
          // fall back to terminal config
        }
      }

      if (isDesktopRuntime() && (!name || !tid) && hasBridge('authGetTerminalConfig')) {
        try {
          const cfg = await authApi.getTerminalConfig();
          if (cfg?.isConfigured) {
            if (!name && cfg.shop_name) name = cfg.shop_name;
            if (!tid && cfg.tenant_id) tid = cfg.tenant_id;
          }
        } catch {
          // fall back to settings DB
        }
      }

      if (isDesktopRuntime() && hasBridge('settingsGet')) {
        try {
          let dbShopName = await settingsApi.get({ tenant_id: tid || 'global', key: 'shop_name' });
          if ((typeof dbShopName !== 'string' || !dbShopName.trim()) && tid && tid !== 'global') {
            dbShopName = await settingsApi.get({ tenant_id: 'global', key: 'shop_name' });
          }
          if (typeof dbShopName === 'string' && dbShopName.trim()) {
            name = dbShopName.trim();
          }
        } catch {
          // keep resolved name
        }
      }

      if (!cancelled) {
        setShopName(name);
        setShopNameReady(true);
      }

      if (isDesktopRuntime() && hasBridge('settingsGet')) {
        try {
          let v = await settingsApi.get({ tenant_id: tid || 'global', key: 'label_show_shop_name' });
          if ((v === null || v === undefined) && tid && tid !== 'global') {
            v = await settingsApi.get({ tenant_id: 'global', key: 'label_show_shop_name' });
          }
          if (v !== null && v !== undefined) {
            setShowShopName(parseShowShopName(v));
          }
        } catch {
          // fallback keeps default
        }
      }

      if (!cancelled) {
        setShowShopNameReady(true);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [authShopName]);

  return { shopName, shopNameReady, showShopName, showShopNameReady };
}

/**
 * Computes single-line shop header styling that scales font size to fit
 * within `availableWidthPx` instead of wrapping onto a second line.
 */
export function getShopNameStyle(shopName: string, availableWidthPx: number): CSSProperties {
  const len = Math.max(1, shopName.trim().length);
  const maxFontSize = 9;
  const minFontSize = 5.5;
  const fitted = Math.min(
    maxFontSize,
    Math.max(minFontSize, Math.floor((availableWidthPx / (len * 0.76)) * 2) / 2),
  );

  return {
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: `${fitted}px`,
    fontWeight: 800,
    lineHeight: 1.1,
    letterSpacing: '0.03em',
    color: '#000',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '100%',
    width: '100%',
    textAlign: 'center',
    padding: '0 2px',
    boxSizing: 'border-box',
    marginBottom: '1px',
  };
}
