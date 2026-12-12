import { getDb } from '../db/localDb';
import * as printerSql from '../db/statements/printer.js';

export function getPrinterConfig(tenantId: string, type: 'barcode' | 'receipt' = 'barcode') {
  try {
    const db = getDb();
    const key = type === 'receipt' ? 'receipt_printer_config' : 'barcode_printer_config';
    const tid = tenantId || 'global';

    let row: Record<string, unknown> = (printerSql.findSettingsByKey(db).get(tid, key) as Record<string, unknown>);
    if (!row && tid !== 'global') {
      row = (printerSql.findSettingsByKeyValue(db).get(key) as Record<string, unknown>);
    }
    if (!row) {
      row = (printerSql.findOneSettingByKey(db).get(key) as Record<string, unknown>);
    }
    if (row) {
      try { return JSON.parse((row.value as string)); } catch { /* ignore */ }
    }
    
    // Fallback to legacy printer_config
    let legacyRow: Record<string, unknown> = (printerSql.findSettingsByKeyPrinterConfig(db).get(tid) as Record<string, unknown>);
    if (!legacyRow && tid !== 'global') {
      legacyRow = (printerSql.findSettingsByKeyPrinterConfig2(db).get() as Record<string, unknown>);
    }
    if (!legacyRow) {
      legacyRow = (printerSql.findOneSettingByKeyPrinterConfig(db).get() as Record<string, unknown>);
    }
    if (legacyRow) {
      try {
        const parsed = JSON.parse((legacyRow.value as string));
        if (parsed && parsed.ip === '192.168.1.100') return { type: 'none' };
        return parsed;
      } catch { /* ignore */ }
    }
    return { type: 'none' };
  } catch {
    return { type: 'none' };
  }
}

export function getPrintFormatConfig(tenantId: string) {
  try {
    const db = getDb();
    const row: Record<string, unknown> = (printerSql.findSettingsByKeyPrintFormat(db).get(tenantId || 'global') as Record<string, unknown>);
    if (row) {
      try {
        const parsed = JSON.parse((row.value as string));
        if (typeof parsed === 'string') return { format: parsed };
        return parsed;
      } catch {
        return { format: row.value };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getLabelCodeType(tenantId: string): string {
  try {
    const db = getDb();
    const row: Record<string, unknown> = (printerSql.findSettingsByKeyLabelCodeType(db).get(tenantId || 'global', 'label_code_type') as Record<string, unknown>);
    if (row) {
      let val: unknown = (row.value as Record<string, unknown>);
      try {
        const parsed = JSON.parse((row.value as string));
        if (typeof parsed === 'string') val = parsed;
      } catch {
        // Value is a raw (non-JSON) string, e.g. cloud-synced 'qrcode' — use as-is
      }
      if (val === 'barcode' || val === 'qrcode') return val;
    }
    return 'barcode';
  } catch {
    return 'barcode';
  }
}
