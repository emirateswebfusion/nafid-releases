# Nafid POS v2.2.123

## What's New

- **Non-Cash Party-to-Party Journal Transfers**: Added `PartyTransferModal` and `partyTransferService` (`PartyManager.tsx`, `LedgerEntries.tsx`, `partyLedger.ts`) to transfer balances between customers and suppliers via non-cash journal entries (PR #173).
- **Sq Ft Product Unit & Decimal Billing**: Added `Sq Ft` as a product unit with decimal quantity billing, inventory, purchase, and receipt/invoice printing support (`productsService.ts`, `BillingPage.tsx`, `InventoryFormView.tsx`, `receiptCore.ts`; PR #171).
- **Startup & Sync Performance**: Removed duplicate startup deduplication, lazy-loaded the receipt print window (`receiptWindowPool.ts`, `printer.ts`), and reduced sync worker progress overhead (`syncWorker.ts`, `syncProgress.ts`; PR #172).

**Download:** [Nafid-Setup-2.2.123.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.123/Nafid-Setup-2.2.123.exe)

# Nafid POS v2.2.122

## What's New

- **Linked Party Sync & Customer ID Guard on Bill Edits**: Kept the linked `parties` row in sync during in-place customer typo fixes and required an explicit matching `customer_id` before applying bill-edit profile updates (`customerIdentity.ts`, `invoiceEditService.ts`; PR #170).

**Download:** [Nafid-Setup-2.2.122.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.122/Nafid-Setup-2.2.122.exe)

# Nafid POS v2.2.121

## What's New

- **In-Place Customer Typo Fixes & Error Labels**: Allowed in-place customer name/phone typo fixes during invoice editing without creating duplicate customer records, and improved error toast labels for bill update and checkout failures (`customerIdentity.ts`, `invoiceEditService.ts`, `BillingToasts.tsx`, `BillingTotalsPanel.tsx`; PR #169).

**Download:** [Nafid-Setup-2.2.121.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.121/Nafid-Setup-2.2.121.exe)

# Nafid POS v2.2.119

## What's New

- **Dashboard Payment Accounts Card Label**: Updated the Owner Dashboard card title and description to **Payment Accounts** (`cardDefinitions.ts`, `useDashboardCards.ts`, `featureFlags.ts`; PR #167).

**Download:** [Nafid-Setup-2.2.119.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.119/Nafid-Setup-2.2.119.exe)

# Nafid POS v2.2.118

## What's New

- **Payment Accounts & Transaction Log with Optional Ledger Sync**: Renamed Payment Methods to **Payment Accounts** and added a bill-style Transaction Log (`PaymentTransactionsView.tsx`, `usePaymentTransactionActions.ts`, `paymentSourcesService.ts`, `paymentSources.ts`) with optional Party Ledger synchronization backed by migration `029-payment-tx-ledger-link` (PR #166).

**Download:** [Nafid-Setup-2.2.118.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.118/Nafid-Setup-2.2.118.exe)

# Nafid POS v2.2.117

## What's New

- **Cash Register Payment Method Selector**: Added a payment method selector to the cash register entry modal (`CashTransactionModal.tsx`, `useCashDrawerActions.ts`, `cashierService.ts`, `CashRegisterPanel.tsx`, `CashierSettlement.tsx`), allowing cash register inflows and outflows to record and persist their payment method (PR #165).

**Download:** [Nafid-Setup-2.2.117.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.117/Nafid-Setup-2.2.117.exe)

# Nafid POS v2.2.116

## What's New

- **Billing Salesman Placement & Control Alignment**: Moved `SalesmanSelectRow` from the billing totals panel into `BillingCustomerDetails` and aligned control heights across customer details, salesman selection, and printing settings (`BillingCustomerDetails.tsx`, `BillingTotalsPanel.tsx`, `SalesmanSelectRow.tsx`, `PrintingSettingsTab.tsx`; PR #164).

**Download:** [Nafid-Setup-2.2.116.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.116/Nafid-Setup-2.2.116.exe)

# Nafid POS v2.2.115

## What's New

- **Dot Matrix Bill Layout & Qty Formatting**: Adjusted 12 CPI dot matrix tractor-feed width to 84 columns, removed duplicate unit labels from the Qty column, kept the `Paid` amount at the bottom of the bill, and renamed `Mode` to `Payment Mode` (`dotMatrixConfig.ts`, `dotMatrixFormatter.ts`, `PrintingSettingsTab.tsx`; PR #161, PR #163).
- **BoS-to-GST Ledger Deduplication**: Prevented duplicate party ledger entries when converting Bill of Supply invoices to GST (`bosConversionService.ts`, `partyLedgerService.ts`, `partyLedger.ts`; PR #162).
- **Staff Administration Heading**: Simplified the staff management screen heading to `Staff Administration` (`StaffManager.tsx`; PR #160).

**Download:** [Nafid-Setup-2.2.115.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.115/Nafid-Setup-2.2.115.exe)

# Nafid POS v2.2.114

## What's New

- **Dot Matrix 88-Column 12 CPI Width**: Expanded 12 CPI dot matrix tractor-feed width to 88 columns (`dotMatrixConfig.ts`, `dotMatrixFormatter.ts`) to make full use of the right margin (PR #158).
- **Dot Matrix Bill Layout & Salesman Selection**: Added `SalesmanSelectRow` in the billing totals panel (`BillingTotalsPanel.tsx`, `cartStore.ts`), persisted salesman details on invoices and reprints, and updated dot matrix bill formatting with improved payment mode placement, totals row alignment, and salesman printing (PR #159).

**Download:** [Nafid-Setup-2.2.114.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.114/Nafid-Setup-2.2.114.exe)

# Nafid POS v2.2.113

## What's New

- **Barcode Shop Name for Staff Sessions & Single-Line Fit**: Added `useBarcodeShopHeader` and `getShopNameStyle` (`src/components/print/useBarcodeShopHeader.ts`) across single and bulk barcode label views so shop names resolve reliably during staff PIN and offline sessions (`authGetOfflineSession`, `authGetTerminalConfig`, and `settingsGet`) and auto-scale to fit on a single line without wrapping (PR #157).

**Download:** [Nafid-Setup-2.2.113.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.113/Nafid-Setup-2.2.113.exe)

# Nafid POS v2.2.112

## What's New

- **Per-Terminal B2B/B2C Prefixes & Consecutive Offline Numbering**: Added cloud prefix claiming (`claimInvoicePrefixes`) in Settings so each terminal reserves unique `gst_b2b` and `gst_b2c` prefixes within a shop, prioritized local `gst_b2b_invoice_counter_config` / `gst_b2c_invoice_counter_config` prefixes in `invoiceNumberService` and `useSettingsLoader`, and kept offline fallback numbering consecutive under the terminal's configured prefix (PR #156).

**Download:** [Nafid-Setup-2.2.112.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.112/Nafid-Setup-2.2.112.exe)

# Nafid POS v2.2.111

## What's New

- **Unified Staff Credit Balance Across Ledger, Billing & Returns**: Fixed staff credit balance consistency by ordering `staff_ledger` queries by `transaction_date DESC, created_at DESC, ledger_id DESC`, adding tenant-scoped `STAFF_RETURN` ledger/adjustment entries on returns against staff credit bills, refreshing staff balances after checkout in `useCustomerDirectory`, and displaying debit/credit directions cleanly in `StaffPayTabs` (PR #155).

**Download:** [Nafid-Setup-2.2.111.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.111/Nafid-Setup-2.2.111.exe)

# Nafid POS v2.2.110

## What's New

- **Dot Matrix 12 CPI & 120-Column Tractor Paper Layout**: Switched 80-column tractor-feed dot matrix printing to `12cpi` pitch and updated condensed mode to 120 columns (`dotMatrixConfig.ts`, `dotMatrixFormatter.ts`, and Printing Settings) so bills and wide HSN/GST columns fit cleanly without clipping past the right margin (PR #154).

**Download:** [Nafid-Setup-2.2.110.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.110/Nafid-Setup-2.2.110.exe)

# Nafid POS v2.2.109

## What's New

- **ESC/P Raw Dot Matrix Bill Printing**: Added production raw ESC/P dot matrix printing (`electron/hardware/escP.ts`, `rawSpooler.ts`, and `src/utils/print/dotMatrix/*`) supporting Windows raw spooler and network dot matrix printers across billing checkout, scrap checkout, returns, cashier modal, and sales reprints (PR #153).
- **Dot Matrix Printing Settings**: Added Dot Matrix format and printer configuration controls in Printing Settings (`PrintingSettingsTab.tsx`), including column width, condensed/CPI options, form-feed settings, and test print.

**Download:** [Nafid-Setup-2.2.109.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.109/Nafid-Setup-2.2.109.exe)

# Nafid POS v2.2.108

## What's New

- **Online Status Recovery**: Added `sync:getOnlineStatus` IPC query on startup/mount in `useSyncStatus` and emitted online status updates after successful outbox and sync cycles so the sync indicator recovers immediately from stale offline states (PR #152).
- **Bounded Sync Timeouts & HTTP 429/5xx Retries**: Bounded `FETCH_TIMEOUT_MS` to `45 s` (and `unifiedDeltaPull` to `30 s`) and added `Retry-After` / exponential-backoff retries for transient HTTP `429` and `5xx` responses on both push batches and paginated pulls.

**Download:** [Nafid-Setup-2.2.108.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.108/Nafid-Setup-2.2.108.exe)

# Nafid POS v2.2.107

## What's New

- **Faster Thermal Receipt Printing & Non-Blocking Printer Cache**: Added a pre-warmed reusable hidden receipt window (`receiptWindowPool.ts`) to eliminate per-checkout renderer spawn overhead, switched system printer lookups to stale-while-revalidate caching with in-flight deduplication, and reduced receipt font/height measurement timeouts (`150 ms` / `300 ms`) (PR #151).
- **Thermal Receipt Print Spooler Title**: Set a clean `Nafid Receipt` document title on thermal receipt HTML so Windows Print Spooler and `POS-80` drivers receive a valid job name.

**Download:** [Nafid-Setup-2.2.107.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.107/Nafid-Setup-2.2.107.exe)

# Nafid POS v2.2.106

## What's New

- **Thermal Receipt Print Spooler Compatibility**: Added a clean document title (`Nafid Receipt`) to thermal receipt HTML so Windows Print Spooler and `POS-80` thermal printer drivers receive a valid job name instead of a raw `data:text/html` URL.

**Download:** [Nafid-Setup-2.2.106.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.106/Nafid-Setup-2.2.106.exe)

# Nafid POS v2.2.105

## What's New

- **Soft-Deleted Product FK Sync Fix**: Updated `pullProducts` to persist soft-deleted product rows (`is_deleted = 1`) when syncing to terminals that do not yet have them locally, preventing foreign-key constraint failures on historical invoices, purchase bills, returns, and quotations (PR #150).

**Download:** [Nafid-Setup-2.2.105.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.105/Nafid-Setup-2.2.105.exe)

# Nafid POS v2.2.104

## What's New

- **Missing Table Pull Cursor Recovery**: Updated `unifiedDeltaPull` to detect incomplete table pulls, initialize cursors for empty synced tables, and prevent `cloud_check_cursor` from skipping pulls while any table cursor is missing (`hasMissingCatalogCursor` or `incomplete`).
- **Purchase Bill Live Sync Refresh**: Subscribed `PurchaseBillManager` to `onSyncDataUpdated` events so purchase bills downloaded during background syncs refresh automatically in the open view.

**Download:** [Nafid-Setup-2.2.104.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.104/Nafid-Setup-2.2.104.exe)

# Nafid POS v2.2.103

## What's New

- **Terminal-Scoped Offline Tax Invoice Fallback**: Tagged offline fallback numbers for shared-prefix tax series (`GST-`, `VAT-`, `B2B-`, `B2C-`) with the terminal code (`<prefix><terminalCode>-`) under a dedicated `offline_<configKey>` counter during checkout and BoS-to-GST conversion, preventing cross-terminal duplicate invoice numbers while preserving online shared-prefix counters.
- **Sync Upload Rejection Alerts**: Tracked failed sync uploads in `syncState.lastPushRejections` and surfaced clear completion notices when documents fail to upload due to duplicate bill/invoice numbers or other server rejections.

**Download:** [Nafid-Setup-2.2.103.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.103/Nafid-Setup-2.2.103.exe)

# Nafid POS v2.2.102

## What's New

- **Per-Terminal Purchase Bill Numbering Isolation**: Scoped `getNextOrPeekPurchaseBillNumber` strictly to each terminal's own prefix so purchase bill counters no longer adopt or collide with another terminal's prefix, and added `purchase_bill_counter` to `LOCAL_DEVICE_SETTING_KEYS` and LAN host exclusions so counters stay device-local across cloud and LAN syncs.
- **USB Barcode Batch Printing & SVG Memoization**: Batched large USB barcode print jobs in `printBarcodeUSB` and memoized the rendered CODE128 barcode SVG as a reusable image in `PrintBarcodeView` (PR #146).

**Download:** [Nafid-Setup-2.2.102.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.102/Nafid-Setup-2.2.102.exe)

# Nafid POS v2.2.100

## What's New

- **Cloud Sync Egress & Delta-Pull Optimization**: Enabled `keys_only` delta-pull requests, fixed `cloud_check_cursor` tracking in `checkCloudStatus`, and initialized cursors for empty synced tables so no-change sync cycles skip redundant downloads cleanly.
- **Lightweight Pending Bill Poll & Stuck Pending Backoff**: Kept `triggerFastLightweightBillPull` lightweight even when the outbox is enabled, and added `unchangedPendingCycles` backoff so stuck pending records do not lock terminals into a 15-second sync loop or block idle cycle skipping.

**Download:** [Nafid-Setup-2.2.100.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.100/Nafid-Setup-2.2.100.exe)

# Nafid POS v2.2.99

## What's New

- **Tenant-Scoped Triple Invoice Series Lookup**: Billing settings now read the tenant-scoped `three_invoice_series` configuration before falling back to `global`, ensuring shop-specific B2B/B2C series settings apply reliably.
- **GST Invoice Series & Multi-Terminal Sync**: Prevented GST invoice prefixes from falling back to the generic terminal code, defaulting to `GST-` (or `VAT-` in VAT countries), and synchronized `invoice_number` updates during invoice conflict upserts.
- **Automated Pre-Push Security Gate**: Added `check:security` (`scripts/check-security.mjs`) to enforce security checks before pushing releases.

**Download:** [Nafid-Setup-2.2.99.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.99/Nafid-Setup-2.2.99.exe)

# Nafid POS v2.2.97

## What's New

- **WhatsApp QR Version Lookup Fix**: Queried WhatsApp Web version directly (`fetchLatestWaWebVersion`) with fallback and timeout handling to resolve 405 QR stalls, and surfaced a clear connection error when QR generation cannot reach WhatsApp without a registered session.
- **WhatsApp Session & Shop Phone Preservation**: Retained WhatsApp sessions across transient connection/server errors with automatic reconnect on system wake, and preserved `shop_phone` formatting (including leading zeros) across settings reads, billing hooks, and printed receipts.
- **Purchase Supplier Matching & Sync Self-Healing**: Required a linked supplier for purchase bills, added automatic party matching, and enabled self-healing for foreign-key sync cursors.
- **Scan & Go & Billing Improvements**: Unified guest order modes and WhatsApp link sharing, gated the Scan & Go carts header button via billing UI configuration, and omitted separate tax lines on Bill of Supply and Estimate returns.

**Download:** [Nafid-Setup-2.2.97.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.97/Nafid-Setup-2.2.97.exe)

# Nafid POS v2.2.92

## What's New

- **Restaurant, Staff & Stock Report Sync Fixes**: Prevented pulled restaurant rows from echoing back into the outbox; preserved staff profile fields when toggling active status; marked staff cash-drawer updates for sync; and refreshed Stock Report caches automatically after background syncs.
- **Returns, Customers & Outbox Reliability**: Synced return deletion, reason codes, credit note numbers, and combo details; freed phone numbers on soft-deleted customers; rebuilt outbox triggers for all synced tables; and ensured source-recovery errors no longer block normal cloud sync cycles.
- **Manual Sync & Conflict Visibility**: "Sync this computer" now retries safe exhausted outbox operations and displays live pending, queued, exhausted, and conflict counts.

**Download:** [Nafid-Setup-2.2.92.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.92/Nafid-Setup-2.2.92.exe)

# Nafid POS v2.2.91

## What's New

- **Sync Integrity & Pending Work Protection**: Ordinary cloud/LAN downloads no longer clear unsent `PENDING` or `FAILED` local edits; pending records are cleared only after confirmed upload acknowledgement, and unsafe customer/pricing-tier identity remaps are blocked.
- **Background Quotation & Warranty Sync**: Pending offline quotations now push automatically during normal background sync cycles, and warranty records stay synchronized during delta pulls.
- **Unified Shop Features & Source Recovery**: Trial registration and shop setup align business-category feature defaults cleanly, and support-authorized source-terminal recovery creates durable local backups before applying cloud updates.

**Download:** [Nafid-Setup-2.2.91.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.91/Nafid-Setup-2.2.91.exe)

# Nafid POS v2.2.90

## What's New

- **Backend Infrastructure Migration**: Migrated the central production cloud API from Vercel to high-availability Railway infrastructure (`https://nafid-server-production.up.railway.app`) for faster cloud synchronisation and increased background sync reliability.
- **Drawer Synchronisation Coverage**: Added automated test coverage for open vs. closed drawer sessions during purchase bill mutations.

**Download:** [Nafid-Setup-2.2.90.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.90/Nafid-Setup-2.2.90.exe)

# Nafid POS v2.2.89

## What's New

- **Purchase Bill Payment & Drawer Synchronisation**: Switching a purchase bill payment mode from Cash to Credit or Credit to Cash atomically updates the Cash Register, refunds/adjusts the cash drawer balance, and synchronises the supplier credit ledger.
- **Cash Drawer Reconciliation**: Editing cash purchase amounts or deleting purchase bills automatically restores drawer cash balances and runs session reconciliation.
- **Multi-Window Sync Broadcasting**: Changes to purchase bills broadcast updates immediately across all open POS windows.

**Download:** [Nafid-Setup-2.2.89.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.89/Nafid-Setup-2.2.89.exe)

# Nafid POS v2.2.88

## What's New

- **Purchase Barcode Label Printing**: Print barcode labels directly from purchase bills in the editor, bill list, and detail view modal.
- **Bulk Barcode Printing**: Batch print barcode labels with quantities pre-filled from purchased lines.
- **Label Price Visibility Toggle**: Optionally hide MRP and offer prices on printed barcode labels.
- **Return Dual Metrics**: Accurately preserve both weight and piece counts across return billing, persistence, return inspection, and receipts.
- **Hierarchical Modal Dismissal**: Escape key dismisses purchase and barcode dialogs step-by-step without dropping back to the main view.

**Download:** [Nafid-Setup-2.2.88.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.88/Nafid-Setup-2.2.88.exe)

# Nafid POS v2.2.45

## What's New

- **Inventory Product CSV Export & Header Normalization**: CSV product downloads now include Item Code, HSN Code, Tax Rate %, Discount %, Discount Flat, Billing Type, Low Stock, and GST Applicability with fallbacks to custom domain attributes. Header mapping is aligned on upload to prevent unintentional pricing tier creation.
- **Card Terminal Integration**: Direct hardware/network card terminal payments and platform credentials management for supported card machines.
- **Restaurant Mode Views & Token Tabs**: Tables & Orders, Takeaway & Delivery, and Kitchen Display integrated seamlessly into the main dashboard, supporting multi-order token tabs and unified billing handover.
- **Updater Improvements**: Improved download state handling, worker verification, and seamless update status across settings and app startup.

# Nafid POS v2.2.41

## Update installation and progress

- Restart to Update shows a preparation screen while the installer starts, then a visible installation progress window. Nafid reopens after installation.
- Windows installer launch failures keep Nafid open, preserve a verified download and offer Retry installation instead of repeatedly downloading the same update.
- Repeated clicks cannot launch multiple installers. The downloaded file is checked before it runs.
- Repeated cloud authorization failures show one login prompt; delayed failures from an older login do not interrupt the new session.

Shops stuck on an older updater may need to run this installer once manually. Windows application-control restrictions still apply to unsigned builds; this release does not bypass them. Keep the shop data folder when recovering an installation.

## v2.2.40

- Record historical credit notes with their document number, actual date, original item rates and tax when the old invoice is outside NAFID. Account credit and cash refunds remain separate.

## v2.2.39

- Ledger date filters carry forward customer advances and opening balances in GST/Estimate cards, rows and totals, preserving the correct amount payable or receivable.

## v2.2.38

- Billing uses the named customer when accounts share a phone, keeping balances and loyalty on the selected account.

# Nafid POS v2.2.37

## What's New
- **Staff Hub & Pay Statements**: full staff management, attendance tracking, advances, salary adjustments, and monthly pay statements.
- **Pricing Tiers**: create and assign product pricing tiers inline directly within product forms.
- **WhatsApp PDF Invoice Tax Breakdown**: WhatsApp PDF attachments and text messages now detail separate CGST and SGST taxes and item HSNs matching physical printouts.
- **Shop Closing Gross Sales**: WhatsApp shop closing message accurately calculates gross sales, revenue, and drawer totals.
- **Cash Register Scrap Fix**: duplicate scrap purchase cash entries are purged and drawer balances reconciled without duplicating deductions.
- Includes v2.2.36 part payment on account and v2.2.35 ledger parameter fixes.

**Download:** [Nafid-Setup-2.2.37.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.37/Nafid-Setup-2.2.37.exe)

# Nafid POS v2.2.36

## What's New
- **Part payment with the Cash button**: for a customer with a balance, typing less than the bill total in Received now puts the unpaid part on the customer's account, exactly as the screen shows (New Total Due). Before, the unpaid part was not added to the customer's balance.

**Download:** [Nafid-Setup-2.2.36.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.36/Nafid-Setup-2.2.36.exe)

# Nafid POS v2.2.35

## What's New
- **Fix for v2.2.34**: saving a credit bill, a split bill or a payment that changes a customer balance failed with "Too many parameter values were provided". This is fixed.
- **Editing a bill paid with more than its total keeps the advance**: reopening such a bill and saving it again no longer loses the extra amount.
- Includes v2.2.34: bill and ledger dates follow the shop time zone, and customers are re-uploaded only when their balance changes.

**Download:** [Nafid-Setup-2.2.35.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.35/Nafid-Setup-2.2.35.exe)

# Nafid POS v2.2.34

## What's New
- **Bill and ledger dates follow the shop's time zone**: the bill date picker and the ledger date-and-time box now use the time zone set in Settings, not the computer's clock, so a bill keeps the shop's date and time on any computer.
- **Faster uploads after installing on a new computer**: a customer is uploaded again only when their balance changes, so new bills and payments reach the cloud quickly.

**Download:** [Nafid-Setup-2.2.34.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.34/Nafid-Setup-2.2.34.exe)

# Nafid POS v2.2.33

## What's New
- **No customers missing after installing on a new computer**: when the cloud held an old deleted copy of a customer, a new computer hid the live customer. Deleted copies are now ignored, so every active customer and balance appears.

**Download:** [Nafid-Setup-2.2.33.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.33/Nafid-Setup-2.2.33.exe)

# Nafid POS v2.2.32

## What's New
- **Payments are never blocked by the credit limit**: a customer who is already over their credit limit can still pay for a bill in full, or pay more than it. Only a bill that adds to what the customer owes is checked against the limit and overdue rules.

**Download:** [Nafid-Setup-2.2.32.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.32/Nafid-Setup-2.2.32.exe)

# Nafid POS v2.2.31

## What's New
- **Credit bills for existing customers without a phone**: a credit bill no longer needs a phone number when the customer is an existing account whose name is unique in the shop. A new customer, or a name shared by two accounts, still needs a phone.

**Download:** [Nafid-Setup-2.2.31.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.31/Nafid-Setup-2.2.31.exe)

# Nafid POS v2.2.30

## What's New
- **Editing a bill keeps its prices**: reopening a saved bill for editing no longer recalculates its lines from the customer's price tier (for example WHOLESALE). Each line keeps the rate it was billed at; items added during the edit still get the tier price.

**Download:** [Nafid-Setup-2.2.30.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.30/Nafid-Setup-2.2.30.exe)

# Nafid POS v2.2.29

## What's New
- **Paying more than the bill**: when a customer with a balance (or on a Credit bill) pays more than the bill, the bill amount stays the same, the customer ledger shows the full amount received, and the extra reduces the due or becomes an advance used by the next bill. The cash drawer counts all of it. A walk-in still gets change.

**Download:** [Nafid-Setup-2.2.29.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.29/Nafid-Setup-2.2.29.exe)

# Nafid POS v2.2.28

## What's New
- **XC-80 & Xprinter Specific Thermal Profiling**: Auto-calibrates horizontal margin offset for XC-80 thermal printers (+3.5mm shift-right) preventing left border clipping and balancing wide right margins, while preserving centered layout for Xprinter (-3.5mm) and flush standard models (0mm).
- **Settings Margin Override**: Explicit user margins configured in Settings (including 0mm) are strictly honored without being overridden by driver heuristics.

**Download:** [Nafid-Setup-2.2.28.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.28/Nafid-Setup-2.2.28.exe)

# Nafid POS v2.2.27

## What's New
- **Universal Thermal Receipt Auto-Alignment**: Automatic model-aware margin profiling eliminates left-edge clipping on flush thermal printers (e.g. Epson, TVS, Posiflex, Citizen) while keeping offset printers (e.g. Xprinter, POS-80) centered symmetrically.
- **Zero Configuration**: Requires no manual driver reselection or configuration from shop owners—automatically detects printer characteristics and applies optimal margin calibration.

**Download:** [Nafid-Setup-2.2.27.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.27/Nafid-Setup-2.2.27.exe)

# Nafid POS v2.2.26

Corrected build of v2.2.25, whose package was missing files. It includes all of the v2.2.25 changes.

**Download:** [Nafid-Setup-2.2.26.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.26/Nafid-Setup-2.2.26.exe)

# Nafid POS v2.2.25

## What's New
- **Opening Balances import**: Set existing customers' balances from a file, all rows or none, with a clear list of rows that need attention.
- **Reliable credit balances**: Opening balances now sync to every computer, and payments clear the oldest debt first.
- **Cancelled bills stay cancelled**: A second computer can no longer bring a cancelled bill back onto a customer's balance.
- **Safer customer matching**: The same name with a different phone stays a separate customer.
- **Safer saving**: A bill or return is not saved if its ledger entry cannot be written.

**Download:** [Nafid-Setup-2.2.25.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.25/Nafid-Setup-2.2.25.exe)

# Nafid POS v2.2.24

## What's New
- **UAE Store Trial Onboarding**: Self-service registration flow with 14-day cloud trial provisioning, valid UAE TRN verification, and store profile initialization.
- **GST Phase 2A & VAT 201 Filing**: Statutory tax calculation engines, Form VAT 201 return preparation, FTA Audit File (FAF) generation, and compliance filing records.
- **Stock Operation Stream**: Robust LAN sync streams, monotonic stock timestamps, and vector clock idempotency to prevent rollbacks.

**Download:** [Nafid-Setup-2.2.24.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.24/Nafid-Setup-2.2.24.exe)

# Nafid POS v2.2.23

Thermal receipt typography enhancement:
- Enhances thermal receipt typography darkness, boldness, and stroke density (-webkit-text-stroke: 0.25px #000, font-weight: 800) for deep, rich black printing without faintness or dithering on thermal heads.

**Download:** [Nafid-Setup-2.2.23.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.23/Nafid-Setup-2.2.23.exe)

# Nafid POS v2.2.11

Thermal receipt horizontal centering & zero-top margin fix:
- Reduced left margin gap: shifted the receipt container 5mm to the left on 80mm rolls to compensate for the printer's hardware margin, achieving perfectly centered ~7mm margins on both left and right sides of the paper.
- Removed blank top space: enforced `height: 100% !important; min-height: 100% !important; top: 0 !important;` during print so Chromium aligns receipts flush to the top of the form instead of vertically centering short bills.

All 35 thermal print tests pass.

# Nafid POS v2.2.10

Thermal receipt alignment & zero-margin top feed fix:
- Fixed excessive blank space at top of thermal receipts by setting `@page { size: auto; margin: 0 !important; }`, preventing Chromium from vertically centering short receipts on the driver's default form.
- Fixed right border cutoff by sizing content within 70mm usable print head area (padding: `0 10mm 0 0` on 80mm roll).
- Eliminated extra left gap by aligning content flush with the printer's physical hardware margin (left padding: 0).
- Calibrated font size to 10.0px Consolas to guarantee 42 columns fit cleanly with visible borders on both sides.

All 35 thermal print tests pass.

# Nafid POS v2.2.9

Thermal receipt layout refinement:
- Fixed right border not visible on 80mm rolls (right border was at 77mm, beyond the typical 72–76mm thermal printable area; now at 75mm).
- Reduced left margin gap (body left padding reduced from 3mm to 1mm).
- Removed excess top whitespace (body top padding reduced from 2mm to 0).
- Re-calibrated font-size inner width calculation to match the new padding geometry.

All 35 thermal print tests pass.

# Nafid POS v2.2.8

Thermal receipt column clipping fix:
- Fixed Amount, totals and Authorised Signatory being cut off at the right border on 80mm rolls.
- Receipt HTML renderer now auto-fits font size to the actual character count and roll width instead of a fixed 12px, preventing overflow on Boxed style.
- Unified default roll width to 80mm across all reprint, return, scrap, and cashier print paths (was incorrectly defaulting to 58mm).
- Table rows use overflow:hidden to stay inside the border box.

All existing thermal print tests pass. Snapshot unchanged.

# Nafid POS v2.2.5

Thermal receipt text alignment:
- Keep Amount, totals and signatures inside receipt borders even when canvas measurement is unavailable.
- Refit real rendered text for print-width changes and installed font rendering differences.
- Prepare and validate the receipt again immediately before sending it to the printer, including recovery when the receipt inline script did not run.

Driver roll handling and measured printable bounds remain in place. A4, labels, billing math, WhatsApp/PDF and unrelated trial/login work are unchanged.

Validated in real Chromium and through the Windows thermal driver/emulator. Physical shop confirmation remains necessary.

# Nafid POS v2.2.4

Thermal printing correction:
- Fit receipt borders, Amount, totals and signatures to the selected Windows printer's measured printable area.
- Account for hardware margins and existing receipt padding instead of a fixed inset for every printer.
- Preserve continuous receipt printing without submitting a custom paper length.
- Keep WhatsApp/PDF, A4, labels and unrelated trial/login work unchanged.

Validation covers native Windows thermal driver output for short/long 58 mm and 80 mm jobs, including an intentional app/driver width mismatch. Physical hardware still requires shop confirmation.

# Nafid POS v2.2.3 Release Notes

## Thermal printing fixes
- Fixed excessive leading blank paper caused by custom receipt lengths being substituted by the Windows thermal driver.
- Thermal receipts now use the driver's configured roll form at 100% scale.
- Reserved additional printable-edge space so receipt borders and the Amount column stay inside the thermal print area.
- Retained content-readiness recovery and duplicate-print protection. A4, barcode labels, and PDF paper sizing are unchanged.

Validated through a Windows Epson thermal driver and a local receipt emulator on 58 mm and 80 mm rolls with short and 60-item bills. Physical printer mechanics and other driver configurations remain unverified.

**Download:** [Nafid-Setup-2.2.3.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.3/Nafid-Setup-2.2.3.exe)

# Nafid POS v2.2.2 Release Notes

## Thermal printing fixes
- Physical receipts use native paper dimensions at 100% scale, without competing CSS paper sizes.
- Fixed-width receipt rows fit the available roll width, preserving the Amount column and right border.
- Positive left-margin calibration reduces the available content width instead of moving the right edge off paper.
- Existing measured-height recovery and duplicate-print protection are retained.

Validated with automated print tests and Electron rendering across 58, 76 and 80 mm rolls. Physical printer output remains unverified.

**Download:** [Nafid-Setup-2.2.2.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.2/Nafid-Setup-2.2.2.exe)

# Nafid POS v2.2.1 Release Notes

## What's New
- **Reliable Thermal Receipt Printing**: If a receipt window does not send a valid readiness message, Nafid measures that same window directly and sets matching paper dimensions before printing. If measurement still fails, it reports a retry error instead of feeding a guessed page.
- **Duplicate Print Protection**: A late readiness message cannot print the receipt a second time.

Physical printer validation on shop hardware remains unverified.

**Download:** [Nafid-Setup-2.2.1.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.1/Nafid-Setup-2.2.1.exe)

# Nafid POS v2.2.0 Release Notes

## What's New
- **UAE Store Support**: Country-aware AED amounts, VAT/TRN wording, store timezone defaults and tax invoice numbering across billing, reports and settings.
- **Accurate UAE VAT Pricing**: Inclusive and exclusive pricing with consistent line rounding in checkout, sales details and quotations.
- **Reliable Quotations**: UAE quotation previews and printing use matching VAT totals; reopening and resaving preserves inclusive prices.
- **Correct Receipt Credits**: Scrap and return credits reduce the printed payable amount exactly once, including reprints.
- **Thermal Printing Reliability**: Receipt jobs require measured paper dimensions and report printer failures without feeding a guessed page.

**Verification limitation:** Physical printer checks on shop hardware and the final visual installer smoke test remain unverified.

**Download:** [Nafid-Setup-2.2.0.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.2.0/Nafid-Setup-2.2.0.exe)

# Nafid POS v2.1.6 Release Notes

## What's New
- **Reliable Bill Date Editing**: Editing invoice dates on converted GST bills now permanently synchronizes across both documents and item rows without resetting on restart.
- **Accurate Shop Closing Timings**: Active registers clearly display as Report Time while open and Closing Time once settled, with precise UTC to store timezone conversion.
- **AM/PM Timing Badge & Scheduling Guard**: Added visual 12-hour AM/PM indicator in WhatsApp closing settings to prevent accidentally scheduling night closing reports during morning hours.
- **Streamlined Trial Registration**: New branded preview and shop detail validation for trial registrations.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.5...v2.1.6

**Download:** [Nafid-Setup-2.1.6.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.6/Nafid-Setup-2.1.6.exe)

# Nafid POS v2.1.5 Release Notes

## What's New
- **Dynamic Release Notes & Seamless Updates**: "What's New" highlights in Settings are now discovered dynamically directly from release notes without manual updates, with a streamlined glowing update restart banner in the Owner Dashboard.
- **Accurate Thermal Receipt Totals**: Standardized thermal receipts to show a single clear Net Total after deductions, avoiding confusion from dual grand/net total lines.
- **Precision Weight & Scrap Formatting**: Quantities for scrap and weighed goods now strictly display with 3 decimal places (e.g. 1.000 kg, 0.250 kg) for accurate retail trade billing.
- **Accurate Shop Closing Scrap Accounting**: Corrected daily scrap purchase totals in WhatsApp summaries and shop closing reports by removing duplicate bill-level scrap deductions.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.4...v2.1.5

**Download:** [Nafid-Setup-2.1.5.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.5/Nafid-Setup-2.1.5.exe)

# Nafid POS v2.1.4 Release Notes

## What's New
- **Clean Thermal Tax Receipts**: Printed receipts on 80mm thermal printers now feature a clean, uncluttered GST breakdown with clear Taxable, CGST, SGST, and total amounts tailored for retail billing.
- **Quick Product Units & Pricing**: Choose units (pieces, kg, litres) and tax-inclusive or tax-exclusive pricing directly from the Quick Product Entry table before saving.
- **Streamlined Filing-Only Mode**: Decide whether filing-only bills count towards your daily drawer collection and sales today, keeping tax filing cleanly separated from physical cash.
- **Cash Register & Drawer Controls**: Configure automatic cash drawer opening and cash register preferences directly with intuitive toggles for faster checkout and closing.
- **Accurate Bill Totals & Net Pay**: Clear distinction between Grand Total and Net Total on printouts and screens whenever discounts or roundoffs are applied.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.3...v2.1.4

**Download:** [Nafid-Setup-2.1.4.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.4/Nafid-Setup-2.1.4.exe)

# Nafid POS v2.1.3 Release Notes

## What's New
- **Quick Product Entry**: Add multiple products at once directly from the billing screen using an interactive spreadsheet table with custom columns.
- **Converted Bills Filter**: Quickly isolate and inspect invoices converted from Counter Bills (BOS) to GST in Sales History.
- **Accurate Shop Time**: Store time and closing reports strictly match your local business day and hours.
- **Seamless Customer Points Sync**: Automatic deduplication and points reconciliation across multiple billing terminals.
- **Flexible Tax Filing Settings**: Independent controls for B2B and B2C filing-only bills in your sales views.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.2...v2.1.3

**Download:** [Nafid-Setup-2.1.3.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.3/Nafid-Setup-2.1.3.exe)

# Nafid POS v2.1.2 Release Notes

## What's New
- **Refreshed What's New in Settings**: Updated highlights in bilingual English & Malayalam focusing exclusively on user-facing improvements with old entries cleared.
- **Simpler Settings & Search**: Find any option quickly with the sidebar search bar across newly organized single-topic settings pages.
- **Exact Credit Balances**: Customer and supplier credit balances stay accurate across bill edits, returns and cash settlements with automatic bill settlement.
- **Fast WhatsApp QR**: Immediate display of the WhatsApp QR code without stalling, with live connection status in Settings.
- **Smooth Receipt Printing**: Prevented duplicate printouts and printer hangs during fast consecutive billing.
- **Sequential GST Invoice Numbers**: Avoid skipped tax invoice numbers when converting bills of supply to GST.
- **Safe Customer Contact Edits**: Protection for edited customer phone numbers and contacts during cloud sync.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.1...v2.1.2

**Download:** [Nafid-Setup-2.1.2.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.2/Nafid-Setup-2.1.2.exe)

# Nafid POS v2.1.1 Release Notes

## What's Changed
- **Party Credit Ledger**: Ledger entries are strictly isolated per bill; re-posting or editing bills retires only the bill's own rows, preventing balance drift and double entries.
- **Customer Credit Status**: Accurate allocation of debits and cash payments against credit invoices; FIFO allocation for unallocated payments.
- **Settings Navigation**: Settings split into single-topic pages with sidebar search for faster access.
- **WhatsApp Reliability**: Prevent session stall on version lookup; clean socket cleanup and error reporting.
- **Returns & Backfill**: Stop re-scanning walk-in returns during backfill, exact proportionate discounts preserved.
- **GST Conversion**: Reserve invoice numbers only for convertible bills.
- **Receipt Printing**: Prevent duplicate receipts and slow-driver print hangs.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.1.0...v2.1.1

**Download:** [Nafid-Setup-2.1.1.exe](https://github.com/emirateswebfusion/nafid-releases/releases/download/v2.1.1/Nafid-Setup-2.1.1.exe)

# Nafid POS v2.1.0 Release Notes

## What's New
- **Filing-only Bill**: A new "Filing-only" button on the Billing screen makes GST bills only for tax filing. In Settings you choose whether these bills reduce stock or count as sales. They never change your cash, customer balance or loyalty points.
- **Choose What Counts as Sales**: Leave B2B or B2C bills out of your daily sales totals. Applies to new bills only, so past totals never change.
- **Faster Sales History**: Opens in under a second even with thousands of bills, and shows Sales without GST, GST Amount and Grand Total with GST separately.
- **Safer Returns**: Return quantity starts at 0, return totals with discount and GST are exact, and cash returns are taken out of the cash register (can be changed in Settings).
- **Cash Register Your Way**: Choose which payment methods appear, and whether scrap sales and ledger cash entries are included. Converted GST bills are no longer counted twice in cash.
- **Better WhatsApp Messages**: Choose the bill format (text, A4 PDF or receipt), choose which party types get ledger messages, correct supplier purchase messages, and scrap details in the closing report.
- **Accurate Loyalty Points**: Points stay correct after returns, edits and cancellations; turning points off hides them everywhere.
- **Better Receipt Printing**: Thermal receipts print centred, and long bills print as one receipt instead of two papers. A margin adjustment is available.
- **Fixes**: Purchase bill products reach Inventory correctly, paper stock settings work, the supplier form shows only supplier fields, and payment methods from Cash Settlement appear on the Payment Methods page.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.7...v2.1.0

# Nafid POS v2.0.7 Release Notes

## What's Changed
- **Real Counter Sales (BOS Mode) & Isolated Accounting**: Added dedicated Bill of Supply filtering in Sales History to view and calculate exclusively non-tax counter transactions for accurate internal ledger audits without mixing GST tax bills.
- **GST Tax Rate Filter & Quick Reset**: Filter sales records instantaneously by individual GST tax slabs (0%, 5%, 12%, 18%, 28%) with visual indicator pills and one-click filter clear.
- **Streamlined What's New Interface in Settings**: Redesigned What's New under Appearance to show exclusively relevant, user-focused new features in bilingual English & Malayalam, removing all outdated legacy items.
- **Recycle Bin & Safe Restore**: Recover deleted invoices, items, and contacts with automatic inventory stock reconciliation.
- **Custom Billing Date & Time Picker**: Enter backdated transactions with the interactive calendar and time picker directly from the main billing screen.
- **Zero-Lag Sales History Drawer**: Instant side-drawer invoice inspection powered by predictive hover caching.
- **Advanced WhatsApp Closing Summary**: Customizable shop closing reports with toggles for cashier breakdown, expense details, scrap transactions, and party ledger collections.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-2.0.7.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.6...v2.0.7

# Nafid POS v2.0.6 Release Notes

## What's Changed
- **Recycle Bin & Safe Recovery Added**: Introduced full-featured Recycle Bin allowing users to safely recover deleted sales invoices, inventory items, customer profiles, and ledger parties with one-click restore and automatic stock balance reconciliation.
- **Custom Billing Date & Time Picker**: Integrated a modern calendar and time selector directly on the billing screen with quick Today/Yesterday shortcuts, enabling fast, accurate entry of backdated transactions.
- **Instant Zero-Lag Sales History Bill Inspection**: Past bills open instantly with zero loading lag thanks to background hover prefetching and intelligent in-memory drawer caching.
- **Enhanced WhatsApp Closing Report Customization**: Fine-tune end-of-day business closing summaries with granular section and metric checkboxes for cashier breakdown, expense details, scrap transactions, and party ledger collections.
- **Dedicated GST Prefix Fallback & Counter Isolation**: Ensured GST invoices use dedicated sequence numbers and fallback prefixes (`GST-`, `B2B-`, `B2C-`) without conflicting with regular Bill of Supply counters.
- **Updated What's New in App Appearance**: Added bilingual highlights (Malayalam & English) directly inside Settings under Appearance.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-2.0.6.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.5...v2.0.6

# Nafid POS v2.0.5 Release Notes

## What's Changed
- **Eliminated Database Lock & Freeze in Sales History**: Fixed critical bottleneck where `ensureInvoiceColumnsExist()` was executing on every `getDb()` query invocation, causing concurrent SQLite table scans and synchronous thread blocking when inspecting past sales. Database migrations now run strictly once during startup initialization.
- **Renderer Protection & Query Timeouts**: Hardened renderer IPC communications in `SalesHistory.tsx` with dedicated 2-3s safety timeouts and race-condition guards (`selectedInvoiceIdRef`), guaranteeing the UI never hangs indefinitely if the disk or database is busy.
- **Hardened Data Parsing**: Added recursion depth protection to `parseSplitDetails` and null-safe filtering to combo item parsing and GST tax rate checks.
- **Bill Date Inheritance on BoS-to-GST Conversion**: Preserved original Bill of Supply transaction timestamps (`created_at`) when converting to GST tax invoices, preventing converted bills from jumping to the current date.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-2.0.5.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.4...v2.0.5

# Nafid POS v2.0.4 Release Notes

## What's Changed
- **Fixed Bill View POS Hang in Sales History**: Resolved issue where viewing bills in Sales History caused the POS to freeze or get stuck indefinitely on "Loading items…".
- **Added SQLite Performance Indexes**: Added `idx_returns_invoice_id`, `idx_return_items_return_id`, and `idx_return_items_invoice_item_id` to eliminate full table scans when checking returned quantities.
- **Optimized MRP & Combo Lookup**: Eliminated unconditional correlated subqueries for combo offers on invoice selection, now only querying combos when bills contain combo items.
- **Enhanced UI Error Handling & Null-Safety**: Replaced infinite loading spinner with explicit `itemsLoading` state and empty-state messaging, and hardened `formatCurrency`, date parsers, and unit string coercion against uncaught type errors.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-2.0.4.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.3...v2.0.4

# Nafid POS v2.0.3 Release Notes

## What's Changed
- **What's New in App Appearance Updated**: Refreshed user-facing feature highlights and Malayalam/English translations in Settings under Appearance.
- **Bill of Supply → GST Convert Corrected**: Corrected and streamlined conversion from Non-GST Estimate / Bill of Supply to statutory GST tax invoices with accurate tax-inclusive profit margins, automatic sequential GST invoice numbers, statutory tax copy tagging, and duplicate sales prevention.
- **E-Commerce Storefront Added**: Seamless online catalog and inventory synchronization, incoming web order processing, and multi-channel stock deduction.
- **Digital Advertisements & Customer Promo Screen**: Full promo slideshow playback for secondary customer-facing displays and counter screens.
- **Digital Warranty Certificates & Brand Tracking**: Official A4 warranty certificates with dedicated Bill Number, Brand, and real-time cloud synchronization.
- **Customer Loyalty Points & Unified POS Redemption**: Award reward points (₹X = 1 Pt) on purchases, display points beside customer phone, and redeem via Alt+L shortcut with quick Max button. Includes loyalty points earning rules and toggle to award points on pending bills.
- **Dynamic POS Dashboard Card Reordering**: Interactive card customizer with drag-and-drop or position arrows, user-profile persistence, and restore defaults dialog.
- **Theme, Typography & Admin Surface Studio**: Customize brand colors, curated font stacks, and custom non-bluish base surfaces (Zinc, Warm Sand, Pitch Black OLED).
- **Automated WhatsApp Shop Closing Reports**: Automatic end-of-day business closing summaries sent to WhatsApp.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-2.0.3.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.2...v2.0.3

# Nafid POS v2.0.2 Release Notes

## What's Changed
- **Bill of Supply → GST Convert Corrected**: Corrected and streamlined conversion from Non-GST Estimate / Bill of Supply to statutory GST tax invoices. Features accurate tax-inclusive profit margins, automated sequential GST invoice generation, statutory tax copy tagging (`⚡ GST Filed` / `📄 Tax Copy`), and prevention of revenue double-counting in accounting reports.
- **E-Commerce Storefront Added**: Seamlessly manage an integrated online store with live bi-directional catalog and inventory synchronization, instant online order notifications, fulfillment workflow tracking, and unified multi-channel stock deduction.
- **Digital Advertisements & Customer Promo Screen Added**: Complete Digital Ads Manager enabling high-impact promotional banners, seasonal discounts, and automated slideshow playback on customer-facing screens and checkout counter displays.
- **Digital Warranty Certificates & Brand Tracking**: Issue, track, and print official A4 warranty certificates with dedicated **Bill Number** and **Brand** fields alongside customer and product specifications. Features instant edge-to-cloud sync, search by bill number or brand, and clean warranty card printouts.
- **Customer Loyalty Points & Unified POS Redemption**: Award reward points on purchases with customizable earn & redeem rates. In billing, customer loyalty points balance displays alongside phone number, and points can be redeemed directly via the unified dynamic deduction panel using the **Alt+L** shortcut or tab with direct numeric input and quick `Max` redemption. Complete with points ledger history and manual balance adjustment in the Customers directory.
- **Dynamic POS Dashboard Card Reordering & Customizer**: Store owners and staff can dynamically reorganize POS dashboard module cards (Billing, Cashier Settlement, Inventory, E-Commerce, etc.) using live drag-and-drop or position arrows. Features user-profile persistence, responsive touch & mouse support, and a dedicated Restore Defaults confirmation dialog with live sequence preview.
- **Theme, Typography & Admin Surface Studio**: Complete design studio in Settings. Calibrate primary brand accent colors, curated typography font stacks (Geist, Outfit, Space Grotesk, DM Sans, Plus Jakarta Sans), and UI reading density. Store Administrators can now customize base surface colors for Light and Dark modes (including Zero-Blue Neutral Zinc, Warm Cream/Sand, Pitch Black OLED, or custom HEX) replacing default white and bluish/navy tones.
- **Automated WhatsApp Shop Closing Reports**: End-of-day business closing summaries sent automatically to WhatsApp with cash count reconciliation, multi-biller sales, credit collections, and expense totals.
- **Emergency Reset & Panic Shield**: Covert kill switch panic triggers and selective database purge safeguards with passcode protection to protect sensitive data during urgent audits.
- **Staff Data Masking & Role Privacy**: Granular financial privacy shielding wholesale purchase prices, profit margins, and revenue totals from cashier and non-admin staff across billing, stock, and sales.
- **Digital Advertisements & Promo Manager**: Create, schedule, and showcase store promotional marketing banners, seasonal discount announcements, and customer-facing screen campaigns.
- **Offline AI Assistant & Analytics**: Conversational AI running 100% locally without cloud latency for instant sales audits, customer invoice searches, and stock intelligence.
- **Dynamic Tiered Pricing & Party PDF Ledgers**: Automatically apply wholesale, retail, or custom pricing tiers at billing checkout and generate formatted PDF party ledger statements.
- **Thermal Printer Left Margin Offset & POS80 Alignment**: Added precision left-margin offset calibration and continuous roll layout fixes for 80mm thermal receipt printers (including POSPrinter POS80 and similar models) to eliminate rightward shifts and driver unprintable margin offsets without affecting other printers.
- **What's New in App Settings**: Refreshed user-facing feature highlights directly inside Settings under Appearance.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v2.0.1...v2.0.2

# Vendora v1.7.15 Release Notes

## What's Changed
- **Billing, Settlement & Sync Improvements**: Refined cashier settlement, billing flow, customer and party management, WhatsApp settings, and sync worker stability.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-1.7.15.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.7.14...v1.7.15

# Vendora v1.7.14 Release Notes

## What's Changed
- **Billing, Sales History & Sync Updates**: Updated localDb transaction queries, billing page optimization, party manager enhancements, sales history filters, and sync worker reliability.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-1.7.14.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.7.13...v1.7.14

# Vendora v1.7.5 Release Notes

## What's Changed
- **WhatsApp Integration & UI Enhancements**: Added WhatsApp billing helper, customizable WhatsApp settings, refined date range filters, and updated quotation generation.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-1.7.5.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.7.4...v1.7.5

# Vendora v1.7.4 Release Notes

## What's Changed
- **Quotation & Biller Updates**: Enhanced quotation management, biller PIN modal authentication, weighing scale integration, and sync worker stability.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-1.7.4.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.7.3...v1.7.4

# Vendora v1.7.3 Release Notes

## What's Changed
- **POS & Billing Improvements**: Updated billing page, inventory management, purchase bill manager, and settings preferences.
- **Automated Release Deployment**: Packaged installer `Nafid-Setup-1.7.3.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.7.2...v1.7.3

# Vendora v1.7.0 Release Notes

## What's Changed
- **POS & Cart Updates**: Refactored billing page, cart pane, inventory manager, and party manager components for improved UI responsiveness and stability.
- **Automated Windows Installer Deployment**: Packaged installer `Nafid-Setup-1.7.0.exe` with updated auto-update block map.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.9...v1.7.0

# Vendora v1.6.8 Release Notes

## What's Changed
- **Fix Auto-Update Process Lock**: Added immediate window destruction and clean process exit during auto-update to ensure NSIS installer seamlessly updates the executable without file locking.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.7...v1.6.8

# Vendora v1.6.7 Release Notes

## What's Changed
- **Fix Application Startup Crash**: Rebuilt `better-sqlite3` native bindings explicitly for Electron 42.4.1 (module ABI 146).
- **Fix Missing App Logo / Icon**: Re-enabled Windows executable resource icon embedding (`rcedit`) during packaging.
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.6...v1.6.7

# Vendora v1.6.6 Release Notes

## What's Changed
- General system performance and POS application updates
- Automated release build and installer asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.5...v1.6.6

# Vendora v1.6.5 Release Notes

## What's Changed
- POS stability and application build updates
- Automated release build and installer asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.4...v1.6.5

# Vendora v1.6.4 Release Notes

## What's Changed
- General system updates and installer artifact packaging
- Automated release build and installer asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.3...v1.6.4

# Vendora v1.6.3 Release Notes

## What's Changed
- System stability updates and performance enhancements
- Automated Windows installer and updater asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.2...v1.6.3

# Vendora v1.6.2 Release Notes

## What's Changed
- Cashier settlement and POS transaction stability updates
- Automated release build and installer asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.6.1...v1.6.2

# Vendora v1.5.83 Release Notes

## What's Changed
- Improved cashier settlement and billing workflows, including transaction handling and tab state
- Updated sales history amounts and financial reporting behavior
- Automated Windows installer and updater asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.82...v1.5.83

# Vendora v1.5.82 Release Notes

## What's Changed
- Improved staff permissions and login management
- Enhanced billing, cashier settlement, sales history, tab handling, and Electron synchronization
- Automated Windows installer and updater asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.81...v1.5.82

# Vendora v1.5.81 Release Notes

## What's Changed
- System stability and application build updates
- Automated `latest.yml`, installer executable, and blockmap release asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.80...v1.5.81

# Vendora v1.5.80 Release Notes

## What's Changed
- Dynamic release asset publishing script integration
- Automated `latest.yml`, installer executable, and blockmap release asset deployment
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.79...v1.5.80

# Vendora v1.5.79 Release Notes

## What's Changed
- Fixed auto-updater manifest (`latest.yml`) generation and release publishing flow
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.78...v1.5.79

# Vendora v1.5.78 Release Notes

## What's Changed
- Included `latest.yml` auto-updater manifest and installer `Nafid-Setup-1.5.78.exe` in release assets
- Resolved update download failure by ensuring `latest.yml` artifact publish
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.77...v1.5.78

# Vendora v1.5.77 Release Notes

## What's Changed
- Fixed TypeScript compilation issues in `BillingPage` and `cartStore`
- Updated billing UI state management and return mode invoice search handlers
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.76...v1.5.77

# Vendora v1.5.76 Release Notes

## What's Changed
- Added `BillingUICustomizer`, `LedgerTerminologySettings`, product sorting optimizations, and updated cart store & print formats
- Refactored `BillingPage`, `SettingsPricingTiers`, `StockReport`, and Electron main process IPC routines
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.75...v1.5.76

# Vendora v1.5.75 Release Notes

## What's Changed
- Integrated `SplashScreen` component for application startup and initialization
- Enhanced `timezoneHelper`, `receiptGenerator`, `OwnerDashboard`, `BillingPage`, Electron main process IPC channels, and LAN sync routines
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.74...v1.5.75

# Vendora v1.5.74 Release Notes

## What's Changed
- Added application icons (`icon.ico`, `icon.png`) and UI components (`FloatToast`, `RedCrossButton`)
- Enhanced `PartyManager`, `CustomersPage`, `BillingPage`, `PurchaseBillManager`, `SettingsManager`, `electron-builder.config.js`, and main process IPC bridges
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.73...v1.5.74

# Vendora v1.5.73 Release Notes

## What's Changed
- Integrated `BillerPinModal` component, enhanced `StaffManager`, `PermissionSelector`, `InventoryManager`, `OwnerDashboard`, `PartyManager`, `ActionPane`, and `BillingPage`
- Updated Electron main process IPC handlers, SQLite database tables & migrations in `localDb.ts`, auth and cart state stores, and granular permission enforcement
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.72...v1.5.73

# Vendora v1.5.72 Release Notes

## What's Changed
- Updated local SQLite DB handling, main process IPC handlers, receipt generator formatting, and timezone helper routines
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.71...v1.5.72

# Vendora v1.5.71 Release Notes

## What's Changed
- Maintenance build release with updated installer packaging and release distribution configuration
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.70...v1.5.71

# Vendora v1.5.70 Release Notes

## What's Changed
- Enhanced `CustomersPage`, `QuotationManager`, `SettingsManager`, `PrintA4View`, `invoiceHtmlGenerator`, and `receiptGenerator`
- Updated local SQLite DB queries, Electron main process IPC routines, and background sync worker/server handling
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.69...v1.5.70

# Vendora v1.5.69 Release Notes

## What's Changed
- Integrated DigitalClock component and enhanced POS components (`BillingPage`, `SalesHistory`, `SettingsManager`, `SettingsPricingTiers`, `StaffManager`)
- Updated Electron main process IPC bridges, preload security definitions, tab store state handling, and local DB synchronization
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.68...v1.5.69

# Vendora v1.5.68 Release Notes

## What's Changed
- Enhanced POS components (`BillingPage`, `PartyManager`, `PurchaseBillManager`, `ScrapManager`, `WarrantyManager`, `PaymentMethods`, `ComboManager`, `StaffManager`)
- Updated Electron main process IPC bridges, LAN sync server/worker, and UI management components
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.67...v1.5.68

# Vendora v1.5.67 Release Notes

## What's Changed
- Updated Electron main process IPC handlers and window state management
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.66...v1.5.67

# Vendora v1.5.66 Release Notes

## What's Changed
- Integrated `timezoneHelper` for regional date and timestamp handling
- Updated local database schema handling, main process IPC routines, LAN sync worker/server, and settings manager UI
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.65...v1.5.66

# Vendora v1.5.65 Release Notes

## What's Changed
- Enhanced sales history, cashier settlement, local database handlers, main process IPC bridges, and print generators
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.64...v1.5.65

# Vendora v1.5.64 Release Notes

## What's Changed
- Decoupled default paper format selection from invoice template style
- Enhanced paper preview modal, thermal & receipt printing formatting, printer hardware logic, and settings manager
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.63...v1.5.64

# Vendora v1.5.63 Release Notes

## What's Changed
- Enhanced billing, cashier settlement, paper preview, settings manager, and invoice HTML generator
- Improved printer hardware integration, local database handling, and receipt generation
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.62...v1.5.63

# Vendora v1.5.62 Release Notes

## What's Changed
- Enhanced sync worker reliability, local host server endpoints, and main process IPC handlers
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.61...v1.5.62

# Vendora v1.5.61 Release Notes

## What's Changed
- Enhanced LAN sync local host server, IPC handlers, and SettingsManager sync controls
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.60...v1.5.61

# Vendora v1.5.60 Release Notes

## What's Changed
- Updated Electron main process IPC handlers and performance improvements
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.59...v1.5.60

# Vendora v1.5.59 Release Notes

## What's Changed
- Enhanced App routing, BillingPage, and OwnerDashboard components
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.58...v1.5.59

# Vendora v1.5.58 Release Notes

## What's Changed
- Maintenance release with stability improvements and bug fixes
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.57...v1.5.58

# Vendora v1.5.57 Release Notes

## What's Changed
- Enhanced `StaffManager`, `SuperDashboard`, `SettingsManager`, and reusable `Modal` UI components
- Implemented cashier settlement module with split payment and cash management support
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.56...v1.5.57

# Vendora v1.5.56 Release Notes

## What's Changed
- Enhanced `CashierSettlement` component for daily drawer reconciliation and cashier settlements
- Improved Electron main process IPC handlers for cash register transaction audits
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.55...v1.5.56

# Vendora v1.5.55 Release Notes

## What's Changed
- Added cashier management module with transaction, settlement, and printer integration support
- Enhanced daily settlement tracking, cashier audit logs, and hardware device status checks
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.54...v1.5.55

# Vendora v1.5.54 Release Notes

## What's Changed
- Enhanced printer hardware integration and thermal print paper formatting in `printer.ts`
- Optimized `localDb` SQLite query helpers and Electron main process IPC channels
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.53...v1.5.54

# Vendora v1.5.53 Release Notes

## What's Changed
- Implemented session expiry modal, sync worker architecture, and related data management utilities
- Enhanced application security, token validation, and multi-user session lifecycle handling
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.52...v1.5.53

# Vendora v1.5.52 Release Notes

## What's Changed
- Implemented local LAN sync server with automated SQLite row upserting and return management integration
- Enhanced synchronization worker routines and modular management components for POS operations
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.51...v1.5.52

# Vendora v1.5.51 Release Notes

## What's Changed
- Integrated persist-enabled Zustand cart store for tab and session state management
- Enhanced `BillingPage`, `QuotationManager`, multi-tab layout navigation, and dashboard components
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.50...v1.5.51

# Vendora v1.5.50 Release Notes

## What's Changed
- Enhanced SQLite database transaction safety in `localDb`
- Improved main process IPC event handling and background sync worker stability
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.49...v1.5.50

# Vendora v1.5.49 Release Notes

## What's Changed
- Fixed cashier cash-out handling for purchase bills, returns, scrap purchases, and checkout refunds
- Enhanced `CashRegisterPanel`, local HTTP server worker, sync worker, and Electron main process IPC handlers
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.48...v1.5.49

# Vendora v1.5.48 Release Notes

## What's Changed
- Enhanced sync worker resilience, local HTTP server connection management, and main process IPC handlers
- Updated `SettingsManager` UI components for printer & hardware settings
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.47...v1.5.48

# Vendora v1.5.47 Release Notes

## What's Changed
- Integrated A4/A5 print preview system with local sync server and HTML invoice generation
- Implemented customer management UI, receipt/invoice generation utilities, and settings manager updates
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.46...v1.5.47

# Vendora v1.5.46 Release Notes

## What's Changed
- Enhanced local HTTP sync server worker and connection handling in `syncWorker`
- Improved network resilience, local DB synchronization, and IPC error handling
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.45...v1.5.46

# Vendora v1.5.45 Release Notes

## What's Changed
- Maintenance release with performance improvements, bug fixes, and updated build configurations
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.44...v1.5.45

# Vendora v1.5.44 Release Notes

## What's Changed
- Implemented user authentication flow with login, password recovery, and state management
- Refactored Electron main process with hardware integration, local DB, and IPC communication handlers
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.43...v1.5.44

# Vendora v1.5.43 Release Notes

## What's Changed
- General system stability improvements, performance optimizations, and dependency updates
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.42...v1.5.43

# Vendora v1.5.42 Release Notes

## What's Changed
- Implemented background data sync worker with LAN/cloud fallback and configuration management dashboard components
- Enhanced owner dashboard, multi-user management, SettingsManager, and SettingsPricingTiers UI
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.41...v1.5.42

# Vendora v1.5.41 Release Notes

## What's Changed
- Enhanced thermal & ESC/POS printer hardware integration and return management workflows
- Added local sync server worker and updated UI components for quotation and sales history
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.40...v1.5.41

# Vendora v1.5.40 Release Notes

## What's Changed
- Optimized `localDb` queries, SQLite connection safety, and Electron main process IPC handlers
- Enhanced `InventoryManager`, `QuotationManager`, `BillingPage`, and A4 invoice HTML templates
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.39...v1.5.40

# Vendora v1.5.39 Release Notes

## What's Changed
- Refactored paper preview modal, invoice HTML generator, and ESC/POS print format helpers
- Enhanced Select dropdown UI component, owner dashboard stats, and background sync worker logic
- Updated Vite configuration to `.mts` extension
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.38...v1.5.39

# Vendora v1.5.38 Release Notes

## What's Changed
- Implemented quotation management system with CRUD support, invoice conversion, and A4 printing functionality
- Enhanced `BillingPage` scanner-burst protection and integrated cart and weighing scale management
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.37...v1.5.38

# Vendora v1.5.37 Release Notes

## What's Changed
- Integrated UPI account badges, UPI source details display, and GST/BOS conversion indicators in `SalesHistory`
- Improved payment collection dialog with selected UPI source account tracking
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.36...v1.5.37

# Vendora v1.5.36 Release Notes

## What's Changed
- Enhanced hardware printer ESC/POS command formatting, UPI configuration settings, and print format helpers
- Improved tab state store management and billing action pane UI integrations
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.35...v1.5.36

# Vendora v1.5.35 Release Notes

## What's Changed
- Added customizable bill settings toggles for credit balance, customer GSTIN, shop address, and instructions in receipts and A4/Half-A4 invoices
- Enhanced ESC/POS hardware print formatting and billing preview options
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.34...v1.5.35

# Vendora v1.5.34 Release Notes

## What's Changed
- Initialized Electron main process improvements and added updated application icons
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.33...v1.5.34

# Vendora v1.5.33 Release Notes

## What's Changed
- Implemented background sync worker for multi-table data synchronization and priority invoice/cash updates
- Enhanced POS operations across `BillingPage`, `QuotationManager`, and Electron main process IPC bridges
- **Full Changelog**: https://github.com/emirateswebfusion/nafid-pos/compare/v1.5.32...v1.5.33

# Vendora v1.5.32 Release Notes

## What's Changed
- Implemented background data sync worker and added comprehensive management UI components
- Enhanced local database synchronization and updated staff manager, inventory, and stock report components
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.31...v1.5.32

# Vendora v1.5.31 Release Notes

## What's Changed
- Added new `FinancialReport` module to visualize business key performance indicators, sales reports, and charts
- Enhanced and refactored staff creation, roles, and granular authorization rules in `StaffManager`
- Implemented quotation manager template revisions and versions tracking in `QuotationManager`
- Updated brand visual identities, application logs, and synchronization mechanisms
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.30...v1.5.31

# Vendora v1.5.30 Release Notes

## What's Changed
- Implemented Combo Offers push and pull synchronization workers in `syncWorker`
- Fixed and optimized cash drawer local change-tracking comparisons
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.29...v1.5.30

# Vendora v1.5.29 Release Notes

## What's Changed
- Implemented Trash2 icon instead of Recycle icon in ScrapManager skeleton loading state
- Integrated POS scrap, warranty, stock reporting, and customer management interfaces
- Refactored billing, invoice generation, cashier daily settlements, and transaction tracking modules
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.28...v1.5.29

# Vendora v1.5.28 Release Notes

## What's Changed
- Added optional Pcs input field for weight-billing items in `PurchaseBillManager`
- Implemented automatic calculation and storage of `pcs_per_kg` under product `domain_attributes` during purchase bills creation/updates
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.27...v1.5.28

# Vendora v1.5.27 Release Notes

## What's Changed
- Added Support for Credit/Ledger payment method split under SPLIT payments console
- Integrated multi-tab billing systems, SQLite db schemas, cashier audit logs, and deep linking IPC bridges
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.26...v1.5.27

# Vendora v1.5.26 Release Notes

## What's Changed
- Integrated real-time cash drawer adjustments for deleted and modified invoices in CashierSettlement
- Allowed change-payment action for non-pending bills from SalesHistory for administrator roles
- Fixed discount total fallback parsing on invoice loads and removed duplicate Settings cards
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.25...v1.5.26

# Vendora v1.5.25 Release Notes

## What's Changed
- Optimized CashierSettlement daily totals and cash drawer reports
- Refactored invoice and receipt generator utilities with proper typography support
- Enhanced grade configuration settings, sorting filters, and preview modals
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.24...v1.5.25

# Vendora v1.5.24 Release Notes

## What's Changed
- Implemented a custom confirmation delete modal in `InventoryManager` instead of the browser native dialog
- Enhanced loading skeletons and background fetch stability in `SettingsPricingTiers`
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.23...v1.5.24

# Vendora v1.5.23 Release Notes

## What's Changed
- Implemented party and ledger management UI with pricing tier integration
- Added party and ledger CRUD capabilities and transaction tracking modules
- Preloaded categories and grades in BillingPage for instant form options and optimized SettingsPricingTiers loading overlays
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.22...v1.5.23

# Vendora v1.5.22 Release Notes

## What's Changed
- Implemented BillingPage scanner-burst protection and real-time scale integration
- Added checkout invoice number auto-refresh and panel layout optimizations
- Integrated cashier settlement daily cash reconciliation modules
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.21...v1.5.22

# Vendora v1.5.21 Release Notes

## What's Changed
- Implemented automatic background downloading on application startup
- Configured GitHub authorization headers to autoUpdater for private repository downloads
- Fixed soft-delete string parsing and real-time sales history synchronization
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.17...v1.5.21

# Vendora v1.5.17 Release Notes

## What's Changed
- Implemented Electron main process entry point, database schema migrations, and sync worker enhancements
- Added cashier settlement event handlers and invoice reconciliation updates
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.16...v1.5.17

# Vendora v1.5.16 Release Notes

## What's Changed
- Implemented CashierSettlement, PartyManager, SettingsPricingTiers components, and POS main modules
- Added support for SQLite background sync worker and transaction reconciliation
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.15...v1.5.16

# Vendora v1.5.15 Release Notes

## What's Changed
- Implemented CashierSettlement updates for managing pending invoices and daily cash reconciliation
- Improved main process IPC handlers and barcode management modules
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.14...v1.5.15

# Vendora v1.5.14 Release Notes

## What's Changed
- Implemented product and inventory tracking (InventoryManager), bulk barcode label configuration, and POS cart checkout features
- Configured local Electron database synchronization, cashier reconciliation, and SQLite database migration schema
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.13...v1.5.14

# Vendora v1.5.13 Release Notes

## What's Changed
- Implemented PrintReceiptView component for rendering dynamic POS receipt layout with QR and barcode support
- Integrated print receipt template, inventory administration, purchase tracking, and stock report enhancements
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.12...v1.5.13

# Vendora v1.5.12 Release Notes

## What's Changed
- Implemented multi-tab billing system, inventory management, and purchase billing modules
- Configured local SQLite database schemas, preload security validation, and Electron sync worker architecture
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.11...v1.5.12

# Vendora v1.5.11 Release Notes

## What's Changed
- Implemented real-time scale integration and cart/billing updates
- Improved printer hardware integration, SQLite local database persistence, and sales history updates
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.10...v1.5.11

# Vendora v1.5.10 Release Notes

## What's Changed
- Implemented barcode/label printing, pricing tiers (SettingsPricingTiers), tenant management dashboard, and database synchronization enhancements
- Added support for QR and Code128 barcode generation
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.9...v1.5.10

# Vendora v1.5.9 Release Notes

## What's Changed
- Implemented POS billing, inventory management, return manager, and stock reporting features
- Fixed icon missing import compile errors and configured tsconfig for development parameter flexibility
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.8...v1.5.9

# Vendora v1.5.8 Release Notes

## What's Changed
- Implemented POS billing system components, receipt rendering, and print template updates
- Added PurchaseBillManager round-off calculations and tax rate adjustments
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.7...v1.5.8

# Vendora v1.5.7 Release Notes

## What's Changed
- Implemented receipt generation, printing service, and sales history updates
- Corrected cash register settlement logic
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.6...v1.5.7

# Vendora v1.5.6 Release Notes

## What's Changed
- Implemented PurchaseBillManager component for viewing and managing purchase bills
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.5...v1.5.6

# Vendora v1.5.5 Release Notes

## What's Changed
- Release build and packaging updates
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.4...v1.5.5

# Vendora v1.5.4 Release Notes

## What's Changed
- [Release notes to be filled with this release's changes]
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.3...v1.5.4

# Vendora v1.5.3 Release Notes

## What's Changed
- Release build and packaging updates
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.2...v1.5.3

# Vendora v1.5.2 Release Notes

## What's Changed
- Implemented core billing interface with cart management, payment processing, and multi-series invoicing
- Added PurchaseBillManager and BillingPage components with electron main process integration
- Implemented ScrapManager component for scrap inventory management
- Added background cloud synchronization worker and core POS utilities
- Implemented inventory management, staff management, and system settings components
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.5.1...v1.5.2

# Vendora v1.4.3 Release Notes

## What's Changed
- Added customer phone and address fields to scrap transactions
- Enhanced button styles and accessibility across components
- Added invoice type filtering and display in sales history
- Implemented Bill of Supply → GST conversion with profit % configuration
- Added loyalty program features with customer management
- Enabled auto-update checks on startup and hourly
- **Full Changelog**: https://github.com/emirateswebfusion/vendora-pos/compare/v1.4.2...v1.4.3

# Vendora v1.4.2 Release Notes

## What's Changed
- Full commit log: https://github.com/emirateswebfusion/vendora-pos/compare/v1.4.1...v1.4.2

# Vendora v1.3.1 Release Notes

## New Features & Enhancements
- **Inventory Management**:
  - Implemented auto-increment logic for new product barcodes to skip alphabetic prefixes, generating purely numeric barcodes.
- **Settings**:
  - Added "Purchase Price Coding" feature for Owners to map price digits to specific alphabets.

## Bug Fixes
- Fixed TypeScript declaration errors and unused imports in SettingsManager.tsx.

# Vendora v1.3.0 Release Notes

## New Features & Enhancements
- **Barcode & Label Printing**: 
  - Added multi-column barcode label printing with dimension settings.
  - New option to print labels without prices while retaining the product name.
  - Distinguish between "SP" (Special Price) and "OFF" label prefixes based on discount type.
  - Auto-generate barcode logic with the new `item_code` field.
  - Added an inline print modal for easier label printing from the inventory view.
- **Inventory Management**: 
  - Migrated discount and offer attributes to native database columns for better querying and sync.
  - Implemented `db:adjustStock` IPC handler for robust stock adjustments.
  - UI refinements including cleaner labels and streamlined layouts.
- **Data Sync & Security**: 
  - Enforced strict `tenant_id` filtering across server and edge apps to prevent cross-tenant data leaks.
- **User Interface**: 
  - Introduced Skeleton loading states (`Skeleton.tsx`) for smoother data fetching experiences.
  - Added a restart button in settings for easier app reloading.
  - Show biller names directly in the sales history view.
  - Overall polish on Owner Dashboard, Sales History, Staff Manager, and Modal UI.

## Bug Fixes
- Fixed a bug with product soft deletion not syncing properly.
- Resolved backspace and scroll wheel issues in numeric input fields.
- Fixed Typescript errors related to new database columns and label dimensions.
