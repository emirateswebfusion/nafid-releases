export type FeatureKey =
  | 'billing'
  | 'cash_settlement'
  | 'cash_register'
  | 'inventory'
  | 'combo_offers'
  | 'categories_grades'
  | 'pricing_tiers'
  | 'stock_report'
  | 'quotations'
  | 'purchase_bills'
  | 'warranties'
  | 'returns'
  | 'scrap'
  | 'parties'
  | 'payments'
  | 'customers'
  | 'staff'
  | 'staff_attendance'
  | 'biller_pin'
  | 'sales_staff'
  | 'staff_credit_billing'
  | 'sales_history'
  | 'loyalty'
  | 'ecommerce'
  | 'ai_assistant'
  | 'recycle_bin'
  | 'gst_reports'
  | 'restaurant_mode'
  | 'dining_tables'
  | 'takeaway_delivery'
  | 'kitchen_display'
  | 'financial_reports'
  | 'advertisements';

export type FeatureFlags = Record<FeatureKey, boolean>;

export interface FeatureDef {
  key: FeatureKey;
  label: string;
  desc: string;
}

export const isAiAssistantAvailable = true;

export const FEATURE_LIST: FeatureDef[] = [
  { key: 'billing', label: 'Billing', desc: 'Create new invoices and manage sales' },
  { key: 'cash_settlement', label: 'Cash Settlement', desc: 'Settle pending bills, manage cash drawer, and day-end closing' },
  { key: 'cash_register', label: 'Cash Register', desc: 'Quick cash-in / cash-out panel on the billing page' },
  { key: 'inventory', label: 'Inventory Manager', desc: 'Manage products, stock levels, and pricing' },
  { key: 'ecommerce', label: 'E-Commerce Admin & Vendor Portal', desc: 'Manage online products, sync stock, and process FusionCart online orders' },
  { key: 'combo_offers', label: 'Combo Offers', desc: 'Create and manage product bundles and combo offers' },
  { key: 'categories_grades', label: 'Categories & Grades', desc: 'Configure category classifications, grade rules, purchase price, and MRP' },
  { key: 'pricing_tiers', label: 'Pricing Tiers', desc: 'Create dynamic price tiers (Retail, Wholesale…) and set per-tier prices' },
  { key: 'stock_report', label: 'Stock Report', desc: 'Print A4 stock reports with PDF export' },
  { key: 'quotations', label: 'Quotations', desc: 'Quotation mode on billing and the quotation manager' },
  { key: 'purchase_bills', label: 'Purchase Bills', desc: 'Record and manage GST purchase bills' },
  { key: 'warranties', label: 'Warranty Bills', desc: 'Register and print warranty certificates' },
  { key: 'returns', label: 'Returns', desc: 'Return mode on billing and the returns manager' },
  { key: 'scrap', label: 'Enable Scrap Management', desc: 'Scrap mode, scrap deduction, and scrap manager' },
  { key: 'parties', label: 'Ledger', desc: 'Track credit parties, balances, and payments' },
  { key: 'payments', label: 'Payment Accounts', desc: 'Manage bank accounts, UPI IDs & cards for receiving payments and track per-account transaction logs' },
  { key: 'customers', label: 'Customers', desc: 'Browse customer list, points balances, and purchase history' },
  { key: 'staff', label: 'Staff Management', desc: 'Central employee directory, salary book, advances, and staff ledger' },
  { key: 'staff_attendance', label: 'Enable Staff Attendance', desc: 'Track daily staff attendance, leaves, and working hours' },
  { key: 'biller_pin', label: 'Enable Biller PIN', desc: 'Require 4-digit PIN verification when printing bills for accountability' },
  { key: 'sales_staff', label: 'Enable Customer Handler / Sales Staff', desc: 'Allow selecting customer handler / sales staff on billing for sales attribution' },
  { key: 'staff_credit_billing', label: 'Show Staff in Billing & Ledger', desc: 'Show staff in customer search and record staff credit purchases directly in staff ledger' },
  { key: 'sales_history', label: 'Sales History', desc: 'Review past transactions and reports' },
  { key: 'gst_reports', label: 'GST Reports & Returns', desc: 'GSTR-1 returns, HSN summaries, and tax return filing export' },
  { key: 'recycle_bin', label: 'Recycle Bin', desc: 'Restore accidentally deleted bills, inventory items, and customer contacts' },
  { key: 'loyalty', label: 'Loyalty Points', desc: 'Earn and redeem loyalty points on purchases' },
  { key: 'dining_tables', label: 'Tables & Orders', desc: 'Manage seating, open table orders and send kitchen tickets' },
  { key: 'takeaway_delivery', label: 'Takeaway & Delivery', desc: 'Manage takeaway tokens and delivery orders' },
  { key: 'kitchen_display', label: 'Kitchen Display', desc: 'Track preparation, ready and served kitchen tickets' },
  { key: 'financial_reports', label: 'Financial Reports', desc: 'Sales, payments, profit analysis and business reports' },
  { key: 'advertisements', label: 'Advertisements & Promotions', desc: 'Create promotional cards and track customer views' },
  { key: 'restaurant_mode', label: 'Food Orders & Kitchen', desc: 'Tables, takeaway and delivery orders, kitchen tickets (KOT), kitchen display and service charge' },
  ...(isAiAssistantAvailable ? [
    { key: 'ai_assistant' as FeatureKey, label: 'AI Business Assistant', desc: 'Smart AI chatbot for sales analytics, stock alerts, credit reports & commands' }
  ] : []),
];

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  billing: true,
  cash_settlement: true,
  cash_register: true,
  inventory: true,
  ecommerce: false,
  combo_offers: true,
  categories_grades: true,
  pricing_tiers: true,
  stock_report: true,
  quotations: true,
  purchase_bills: true,
  warranties: true,
  returns: true,
  scrap: true,
  parties: true,
  payments: true,
  customers: true,
  staff: true,
  staff_attendance: false,
  biller_pin: false,
  sales_staff: false,
  staff_credit_billing: false,
  sales_history: true,
  gst_reports: true,
  loyalty: true,
  ai_assistant: isAiAssistantAvailable,
  recycle_bin: true,
  restaurant_mode: false,
  dining_tables: false,
  takeaway_delivery: false,
  kitchen_display: false,
  financial_reports: true,
  advertisements: true,
};

export function resolveFeatureFlags(stored: unknown): FeatureFlags {
  const flags = { ...DEFAULT_FEATURE_FLAGS };
  if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
    const values = stored as Record<string, unknown>;
    if (Object.keys(values).length === 0) {
      for (const def of FEATURE_LIST) flags[def.key] = false;
    }
    for (const def of FEATURE_LIST) {
      if (typeof values[def.key] === 'boolean') flags[def.key] = values[def.key] as boolean;
    }
    for (const key of ['dining_tables', 'takeaway_delivery', 'kitchen_display'] as const) {
      if (typeof values[key] !== 'boolean') flags[key] = values.restaurant_mode === true;
    }
  }
  return sanitizeFeatureFlags(flags);
}

export function isFeatureEnabled(flags: FeatureFlags | null, key: FeatureKey): boolean {
  if (!flags || flags[key] !== true) return false;
  if (key === 'dining_tables' || key === 'takeaway_delivery' || key === 'kitchen_display') return flags.restaurant_mode;
  return true;
}

/** Individual choices preserve the existing Settings parent-enabling behavior. */
export function updateFeatureFlag(flags: FeatureFlags, key: FeatureKey, value: boolean): FeatureFlags {
  return sanitizeFeatureFlags({ ...flags, [key]: value,
    ...(key === 'cash_register' && value ? { cash_settlement: true } : {}),
    ...(['dining_tables', 'takeaway_delivery', 'kitchen_display'].includes(key) && value ? { restaurant_mode: true } : {}),
  });
}

export function sanitizeFeatureFlags(flags: FeatureFlags): FeatureFlags {
  const sanitized = { ...flags };
  // If Cash Settlement is turned OFF, Express Cash Register is also turned OFF automatically
  if (sanitized.cash_settlement === false) {
    sanitized.cash_register = false;
  }
  if (!sanitized.restaurant_mode) {
    sanitized.dining_tables = false;
    sanitized.takeaway_delivery = false;
    sanitized.kitchen_display = false;
  }
  return sanitized;
}

export { useFeatureFlagsStore, cashierPageTitle, wereFeatureFlagsStored } from '../store/featureFlagsStore';