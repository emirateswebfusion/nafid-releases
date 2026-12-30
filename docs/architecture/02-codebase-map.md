# 2. Codebase map

Native `electron/sync/syncTransport.ts` owns legacy page validation, completion markers, transactional cursor completion
and tenant-scoped notification hashes. Entity row failures propagate to that boundary. Financial download channels own
ledger identity/version state; invoice downloads cannot infer ledger deletion/restoration from text. See
[sync integrity](sync-integrity.md#download-completion-and-independent-financial-ownership).

`electron/sync/pendingIdentity.ts` owns the shared unsent-identity guard used by legacy customer and pricing-tier pulls.
See [sync integrity](sync-integrity.md); download transport does not own acknowledgement SQL inferred from timestamps.

## Top level

| Path | Purpose |
|---|---|
| `src/` | Renderer (React UI + pure rules + data layer) |
| `electron/` | Main process + preload (compiled by `tsconfig.electron.json`, strict TypeScript) |
| `tests/unit/` | Vitest unit tests (the `npm test` suite) |
| `tests/characterization/` | Main-process harnesses run under plain Node: IPC equivalence, statement check, sync golden (see its README) |
| `scripts/` | `check-architecture.mjs` (guard), `lint-ratchet.mjs`, `fix-sqlite.js` (native rebuild), `upload-release.js` (GitHub release upload) |
| `docs/architecture/` | This documentation |
| `docs/ai-knowledge/` | Knowledge files used by the offline AI assistant |
| `docs/product/features.md` | Product feature list (what the POS does, for onboarding) |
| `arch-baseline.json`, `lint-baseline.json` | Ratchet baselines (may shrink, never grow) |
| `build/`, `release/`, `dist*/` | Packaging resources and build output (never edit by hand) |

## Renderer (`src/`)

```text
src/
  main.tsx               entry: renders PrintRouter for print windows (#/print-*), App otherwise
  App.tsx                shell: which screen is open; the screen-opening events and sync status live in
                         components/app/hooks (useScreenEvents, useSyncStatus); screens load lazily (components/app/lazyScreens.ts)
  index.css, global.d.ts global styles; the typed bridge contract (`IElectronAPI`)
  components/             one folder per feature; no loose files here (guard R14)
    <feature>/<Screen>.tsx   the screen (orchestration) next to its views/, modals/, hooks/ (e.g. billing/BillingPage.tsx,
                             sales/SalesHistory.tsx, cashier/CashierSettlement.tsx, inventory/InventoryManager.tsx)
    billing/              + checkout/, customerDirectory.ts, productSearch.ts, numberReservation.ts, BillingConstants.ts
    restaurant/           RestaurantPage + views/, modals/, settings/, hooks/: tables, orders, KOT, kitchen display;
                          restaurantRules (India/UAE charges and channels), restaurantBillHandover (order → checkout)
    inventory/            InventoryManager + hooks/views; variantProducts (child/tier persistence), variantDrafts (shared defaults)
    variants/             VariantsManager + hooks/useVariantCatalog (cancelled reads), hooks/useVariantEditor (draft/save),
                          views/VariantEditor (Modal), VariantProductPicker, VariantsHeader, VariantPriceTable
    settings/             SettingsManager + tabs/, the settings panels (emergency purge, data masking, terminology)
    app/                  app shell: ErrorBoundary, PermissionGuard, SplashScreen, UpdateBanner, prompts, PrintRouter, lazyScreens, hooks/
                          and app-wide flows used by several screens: CardTerminalDialog + cardTerminalStep (card machine)
    auth/ print/          login + trial sign-up (AuthBrandPanel, TrialRegistration, trialShopDetails validation)
                         and the trial access guard App mounts (useTrialSession renews the 24 h lease online,
                         TrialAccessScreen blocks expired trials, also offline); receipt / A4 / barcode print views
    ui/                   design primitives (Button, Input, Modal, Select, Card, Badge, ScrollText, …)
    taskbridge/           customer feedback widget: TaskBridgeFeedbackModal (report a problem, community board with votes,
                          Feedback button on the owner dashboard), TaskBridgeReportDetail (my reports and their status)
  lib/                    clients for outside services that are not nafid-server: taskbridge.ts (TaskBridge public intake,
                          status and board over HTTPS via data/cloud/client; board shows customer text only, finished items
                          for the window TaskBridge sends, the Feedback badge counts open items only)
  data/                   THE data-access layer (one module per domain; see 03-data-access.md)
  store/                  Zustand stores shared across screens (auth, cart, tabs, theme, flags, sync connection, …)
  hooks/                  reusable React hooks (keyboard shortcuts, escape-to-close, …)
  utils/                  pure rules and generators, grouped (folders only, guard R15):
    pricing/              productDiscounts (product/variant drafts and MRP recalculation), money, line pricing, checkout lines, pricing tiers, invoice numbering, sales-history amounts/tax
    print/                receipt / invoice / quotation / ledger generators (receipt/, invoiceHtml/ split by style), UPI, WhatsApp bill;
                          UAE documents: uaeInvoice (A4 + thermal), uaeLabels (English/Arabic labels, titles, Arabic setting)
    time/                 store time zone, date display, shop closing (business day), financial year lifecycle and rollover
    security/             permissions, staff data masking, emergency purge
    notifications/        notification centre rules: which events become notifications, stable ids, read state, filtering
  services/               long-running renderer services (offline AI engine, FusionCart client)
    offlineAi/            offline AI engine: intentParser + intentRules* (question → intent), handlers/<domain>
                          (intent → answer from local data); offlineAiService.ts is the entry point
  config/                 static configuration: featureFlags.ts, labelCodeTypes.ts
```

### Responsibilities and allowed imports

| Layer | Owns | May import | Must not import |
|---|---|---|---|
| `components/**` | Rendering, user interaction, screen-local state | `components/ui`, `hooks`, `store`, `data`, `utils`, `lib`, `services` | `electron`, `window.electronAPI` |
| `store/**` | Cross-screen state + actions | `data`, `utils`, other stores | `components` *(enforced)* |
| `hooks/**` | Reusable behaviour | `store`, `data`, `utils` | `components` (except `ui`) |
| `data/**` | Bridge access, DTO types, mapping | `data/client` only | React, stores, UI, `any` *(enforced)* |
| `utils/**` | Pure functions (no IO, no React) | other `utils` | `data`, `store`, `components`, `window` |
| `services/**` | Long-running/background logic in the renderer | `data`, `utils`, `lib` | `components` |
| `data/cloud/*` | HTTP to `nafid-server` (`client.ts` is the only `fetch` caller) | nothing above `data/` (the auth store registers the token / 401 handlers) | UI, stores |

Dependency direction: `components → hooks / store → services → data / lib → utils`. Never the reverse.

### Feature folder shape

Big screens are being split into feature folders. Use this shape (do not create empty folders):

```text
components/<feature>/
  views/     presentational sections of the screen (props in, callbacks out)
  modals/    dialogs owned by the feature
  ui/        small feature-specific widgets
  <feature>Helpers.tsx / <rule>.ts   feature-local helpers (pure or data-calling use-cases)
```

Billing checkout lives in `components/billing/checkout/`: `createCheckoutHandler(ctx)` (sales checkout: validation,
payload, persistence, printing, WhatsApp, tab reset) and `runScrapCheckout(ctx, run)` (scrap purchase flow). The screen
passes its state and setters as a typed `CheckoutContext` each render.

Purchase management lives in `components/purchase/`: `PurchaseBillManager.tsx` (orchestration, active overlay stack and unified `handleEscape`), `PurchaseBillFormSection.tsx` (dual GST/Estimate bill item editing and bulk item sharing), `views/` (`BulkBarcodePrintModal.tsx`, `PurchaseBillViewDialog.tsx`, `PurchaseBillList.tsx`, `PurchaseBillFormHeaderCard.tsx`, `PurchaseBillDeleteModal.tsx`, `PurchaseBillItemsTable.tsx`, `SupplierCreateDialog.tsx`), and `hooks/` (`usePurchaseBarcodePrint.ts`, `usePurchaseBillEditLoad.ts`, `usePurchaseBillSave.ts`, `usePurchaseBillPrint.ts`, `usePurchaseQuickProduct.ts`, etc.).

The screen file (`components/<feature>/<Screen>.tsx`) keeps orchestration only. Shared pure rules go to `src/utils/`.

## Main process (`electron/`)

```text
electron/
  main.ts            composition root: windows, lifecycle, deep links, registers IPC (no business logic)
  preload.ts         contextBridge → window.electronAPI (one function per channel, no logic)
  ipc/               REGISTRATION ONLY — no SQL, no rules (enforced)
    index.ts         registerAllIpcHandlers() — the single registration point
    common.ts        handle(channel, fn, { safe }) + safeHandler + validators (re-exported from utils)
    <domain>Handlers.ts   handle('db:getQuotations', quotationsService.getQuotations); …
  services/          use-cases, one module per domain; function name = preload method minus the `db` prefix
    invoicesService.ts      public entry for invoices; re-exports the use-case modules below
      invoiceCheckoutService.ts · heldBillsService.ts · invoiceQueryService.ts
      invoiceEditService.ts · bosConversionService.ts
    productsService · gradesService · pricingTiersService · combosService
    customersService · partiesService · partyLedgerService · partyTransferService · ledgerPaymentAccounts
    customerCreditService (credit limits/overdue) · quotationsService · returnsService · warrantiesService
    scrapService · purchasesService · cashierService · cashDrawerService · cashRegisterLedgerService (shared live/history cash projection) · paymentSourcesService
    staffService (staff, biller PIN, staff ledger, attendance) · localAuthService (offline login)
    emergencyPurgeService · settingsService · recycleBinService · syncService · ecommerceService · cardTerminalService
    restaurantOrderService · restaurantKitchenService · restaurantSetupService · restaurantKot · restaurantClaim
    invoiceNumberService · storeTime · authStorage · windowRegistry · updater · fusionCartBridge …
  db/
    localDb.ts       SQLite connection (getDb/getOpenDb) and initDb, which runs in order:
                     schemaCoreTables / schemaExtendedTables (CREATE IF NOT EXISTS), schemaColumns (missing
                     columns), migrationsRepairs (legacy data fixes), migrationsColumns (later column migrations)
    customerIdentity.ts   customer/party identity resolution and upsert
    customerDedupe.ts     startup backfill from invoices + customer / party de-duplication (data repair)
    statements/      SQL text, one module per service: `export const findX = (db: Db) => db.prepare(SQL)`;
                     dynamic filters: `export function getXStatement(db, args) → { statement, params }`
      productSearch.ts    shared product search WHERE-fragment builder
      types.ts       `Db = Pick<Database, 'prepare'>`
  sync/              highest data risk; change only behind the sync / LAN characterization harnesses
    syncWorker.ts    public API + scheduler: init, fast bill pull, urgent triggers, page context, initial sync
    syncCycle.ts     one cycle: cloud status, lightweight / delta pulls, the push → pull sequence
    syncTransport.ts endpoints + connectivity, fetch with LAN→cloud fallback, pushBatch + outbox, cursors, pullPaginated
    einvoiceSync.ts  cloud-only UAE e-invoicing step (process request + status mirror pull), every 5 min or after an upload
    requestBudget.ts cloud request budget: idle terminals sync every 5 / 15 min, emergency + e-invoice checks every 5 min
    syncConfig.ts / cloudAccess.ts / syncProgress.ts / syncState.ts   limits + stored login / access rules / progress / shared state
    invoiceItemOrder.ts  pure legacy invoice-pull rule: retain surviving local line order; append new incoming lines
    entities/        per-table push + pull: catalog, salesDocs, parties, cash, stockDocs, settings
    localHostServer.ts (LAN server) + lanUpsert.ts (LAN row merge)
  hardware/          printer (ESC/POS, A4/PDF), receiptWindowPool (lazy-created reusable receipt window),
                     weighingScale (serial), barcodeScanner (keyboard wedge),
                     cardTerminal/ (bank card machine: PaymentTerminal interface, registry, link check, adapters/)
  whatsapp/          Baileys session, invoice sending, shop-closing report (service + IPC; shopClosingSummary = data,
                     shopClosingMessage = WhatsApp text, shopClosingTypes)
  utils/             pure helpers for the main process (ids, gst, validation, timestamps, cashier settlement math)
                     upiQr / receiptPaymentPanel: shared thermal QR geometry and escaped payment-panel HTML;
                     renderer consumers use the matching src/utils/print re-exports (no Electron/runtime imports)
```

Dependency direction: `main → ipc → services → db/statements`, `sync → services/db`; `hardware`/`whatsapp` are adapters.
*Enforced:* `services`, `db`, `sync` never import `ipc`; `ipc` contains no `.prepare(` and never imports
`db/statements`; services, sync and `main.ts` contain no `.prepare(` at all: every statement, including the dynamic query
builders (`getProductsStatement`, `getInvoicesStatement`, `deltaRowsQuery`, …, returning `{ statement, params }`), lives in
`db/statements`, `db/statements/sync/*` or `db/statements/main.ts`. Services resolve inputs such as store-day UTC ranges first.

### Cloud recovery ownership

Desktop email/password transport uses `data/cloud/authCloud.ts` → `authApi.loginCloud` → `cloudLoginService.ts`;
main chooses the configured endpoint and preserves HTTP errors. `authStorage.ts` is also the sync auth-file reader.
`AuthErrorToast` adapts auth-store failures to the shared notification component. See
[authentication lifecycle](auth-session-lifecycle.md) for PIN/password/logout states and verified incident findings.


`store/authStore.ts` owns POS entry and startup identity restore; `store/cloudSyncRecovery.ts` owns cloud-only
reconnection without changing the local user/cart. `components/app/SessionExpiredModal.tsx` provides the closable
form. `utils/security/authToken.ts` owns renderer JWT parsing/expiry and is re-exported by the auth store for existing
callers. The typed `auth:resumeCloudSession` path is `data/auth.ts` → preload → IPC registration in `authHandlers.ts`
→ `services/cloudSessionRecoveryService.ts` → `authSessionService` / `authStorage`. Cloud credential persistence and
local identity persistence remain separate; the reconnect use-case validates tenant and expected local user first.
See [cloud session recovery](03-data-access.md#cloud-session-recovery).

## Size budgets

- Components: **800 lines**, 20 `useState`, 20 props. Oversized legacy files are listed in `arch-baseline.json`
  (`sizeCaps`) and may only shrink. The largest are `BillingPage.tsx`, `SalesHistory.tsx`, `PurchaseBillManager.tsx`,
  `CashierSettlement.tsx`, `CustomersPage.tsx`.
- Main process: every `electron/**` file shares the 800-line budget; all services are under it. Capped legacy files:
  none — every file is under the budget; sync files change only behind the sync characterization harness.


### Settings save ownership

`components/settings/SettingsManager.tsx` owns the main form, feature draft and visited sections. `settingsSaveSession.ts` aggregates section persistence; `hooks/useSettingsSectionSave.ts` registers dirty state and awaited callbacks. `restaurant/settings/useRestaurantSettingsDraft.ts` stages restaurant rows and printer configuration through existing data APIs. `design-settings/useDesignDraft.ts` stages appearance choices; canonical theme, terminology and dashboard stores own persistence and runtime application. These modules were introduced by Settings PR #64; local branches without that merge must integrate it before relying on this ownership map.

### Transient notification ownership

`components/ui/FloatToast.tsx` owns toast markup, severity icons, accessibility roles, dismissal and optional actions (using the shared Button). Feature state stays in its existing hook/store; view adapters only map messages to this primitive. Positioned stack containers use `stackItem` so concurrent messages do not overlap. No notification code belongs in `src/data`.

### Loyalty and customer identity rule modules

- `electron/utils/loyalty.ts`: pure earning basis/rate calculation; renderer re-export `src/utils/pricing/loyalty.ts`.
- `electron/utils/customerIdentityKey.ts`: directory name/phone normalization; candidate SQL remains in `db/statements/customers.ts`.
- `electron/services/loyaltyService.ts`: invoice contribution reconciliation and recorded-ledger zero-counter recovery. See business rules > Loyalty points for recovery limits.

### Payment Accounts & Transaction Log ownership

The **Payment Accounts** page (formerly labeled "Payment Methods"; `components/payment-methods/PaymentMethods.tsx`, module/route key `payments`) manages bank accounts, cards, and UPI IDs and each account's separate **Transaction Log** (formerly labeled "Ledger" inside each account). Do not confuse it with the main **Ledger** page (`components/party/PartyManager.tsx` / `party_ledger`).

- `hooks/usePaymentMethodsState.ts` owns screen-local state, shared date range, transaction edit state, and party list for optional main Ledger sync.
- `hooks/usePaymentTransactionActions.ts` owns opening the Transaction Log, continuous bill-style entry (`addTransaction`), editing (`updateTransaction`), and deleting (`deleteTransaction`), updating live balances immediately.
- `electron/services/paymentSourcesService.ts` owns `recalcPaymentSourceBalances` (chronological `running_balance` + `current_balance` recalculation) and optional linked `party_ledger` sync (`sync_to_ledger`, `party_id`, `party_name`, `linked_ledger_id` added via migration `029-payment-tx-ledger-link.ts`). All SQL lives in `electron/db/statements/paymentSources.ts`.
- `paymentDateFilter.ts` matches inclusive store-calendar dates using `utils/time/timezoneHelper.ts`. Both filter toolbars reuse `components/ui/DateRangeFilter.tsx`. Regression coverage: `tests/unit/paymentDateFilter.test.ts`, `tests/unit/paymentTransactionLedgerLink.test.ts`, `tests/unit/paymentMethodBalance.ui.test.tsx`. See the Payment Accounts section in `06-change-guide.md`.

### Notification centre ownership

`utils/notifications/notifications.ts` owns the pure rules: out-of-stock / low-stock (at or below the reorder level), update-available and cloud-sync-paused notifications, their stable ids (the stock id carries the stock level, so a restocked product that runs low again notifies afresh), read-state application (unread first, then by severity), search/status filtering and the bounded read-id list (`MAX_STORED_READ_IDS`). `store/notificationStore.ts` loads stock alerts through `data/products` (`listProducts` by stock status) and persists read ids per user through `data/settings` (key `notifications_read_<userId>`); it never touches the bridge directly. `components/notifications/hooks/useNotifications.ts` combines the store with the auth and update stores; stock alerts are loaded and shown only when the user has `products.view` (same permission as Inventory), other notifications are visible to everyone. `components/notifications/NotificationsPage.tsx` renders the list and opens the related screen through the existing `open-*` screen events (`open-inventory-manager`, `open-settings-manager`, `open-session-expired-modal`). The dashboard card `notifications` dispatches `open-notifications`, handled in `components/app/hooks/useScreenEvents.ts`. Tests: `tests/unit/notifications.test.ts`, `tests/unit/notificationsPage.ui.test.tsx`.

## Multi-terminal account sync owners

`electron/sync/accountMetadata.ts` owns account baselines, receipts and review markers; its SQL is in `electron/db/statements/sync/accountMetadata.ts`. `electron/sync/accountPull.ts` owns negotiated sequence downloads. `entities/partiesSync.ts` integrates these with legacy cloud/LAN operations; `outboxSync.ts` integrates captured revisions into the opt-in engine. See [the shared contract](multi-terminal-account-sync.md). `src/utils/sync/syncOutcome.ts` classifies incomplete outcomes; `components/owner-dashboard/views/SyncStatusFooter.tsx` shows simple progress without diagnostics or false completion. Platform support reports are uploaded by `electron/sync/supportReport.ts` and read exclusively through the Central Web Portal `src/components/admin/SyncSupportPage.tsx` / `src/lib/syncSupport.ts`. Shop ADMIN/STAFF have no support diagnostics page or warning toast.

## Scoped account recovery

`electron/sync/accountRecovery.ts` validates/queues source-bound directives, durably captures selected rows/history in sync_meta, executes only inside the serialized CLOUD cycle, and acknowledges through accountPushResult. SQL factories live in `electron/db/statements/sync/accountRecovery.ts`. No renderer page, IPC channel or customer toast is added. Platform lifecycle is owned by the web portal/server. See [recovery contract](account-recovery.md).

### Shop feature bootstrap ownership

`electron/services/initialShopFeatures.ts` is called by authSessionService before sync activation. It validates only bounded feature/category metadata, then uses `db/statements/settings.ts` missing-only inserts under the sync apply guard. The renderer shared selector remains components/settings/tabs/FeaturesTab; config/featureFlags owns normalization and updateFeatureFlag parent dependencies, and config/businessProfiles owns category recommendations.

## Manual sync ownership

`electron/services/manualSyncService.ts` owns the explicit native sync use-case; `db/statements/sync/manualSync.ts` owns inspection/retry SQL and `legacyAcknowledgement.ts` guards captured upload revisions. `ManualSyncPanel` calls only `syncApi`. See [Manual cloud sync](manual-sync.md).

## Shop-confirmed background recovery

`sync/sourceRecoveryRequest.ts` owns durable intent and serialized cycle processing; `services/sourceDatabaseBackup.ts` owns the yielding online SQLite file backup. Existing account recovery owns financial snapshots/receipts. The UI calls the existing typed manualCloudSync bridge with explicit confirmation. See [source-confirmed-recovery.md](source-confirmed-recovery.md).
