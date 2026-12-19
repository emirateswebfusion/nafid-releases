import { returnsApi } from '../../../data/returns';
import { BAHRAIN_SIMPLIFIED_INVOICE_LIMIT } from '../../../utils/print/uaeLabels';
import { moneyMinorUnit, roundMoney } from '../../../utils/pricing/moneyRounding';
import { getCurrencyDecimals } from '../../../utils/localization/storeProfile';
import { storeDate } from '../../../utils/time/dateDisplay';
import { getStoreLocale } from '../../../utils/localization/storeProfile';
import { getCurrencyPrefix } from '../../../utils/localization/storeProfile';
import { isUaeStore, isVatStore, isValidTaxRegistration, getStoreCountry } from '../../../utils/localization/storeProfile';
import type * as B from '../billingTypes';
import type { PaymentMethod } from '../BillingConstants';
import type { SplitDetails } from '../../../store/tabStore';
import { runScrapCheckout } from './scrapCheckout';
import { cashShortOnAccount, onAccountExcess } from './overpayment';
import { useCartStore } from '../../../store/cartStore';
import { useAuthStore } from '../../../store/authStore';
import { v4 as uuidv4 } from 'uuid';
import { generateReceiptText, DEFAULT_BILL_SETTINGS, formatBillDateTime, type ReceiptData } from '../../../utils/print/receiptGenerator';
import { generateInvoiceHtml } from '../../../utils/print/invoiceHtmlGenerator';
import { printDotMatrixBill } from '../../../utils/print/dotMatrix/printDotMatrixBill';
import { formatWhatsAppBillMessage } from '../../../utils/print/whatsappBillHelper';
import { parsePrintFormat, formatPrinterError } from '../../../utils/print/printFormatHelper';
import { useTabStore } from '../../../store/tabStore';
import { useFeatureFlagsStore } from '../../../config/featureFlags';
import { buildCheckoutLines, buildReceiptLines, resolveSupplyType, splitTaxAmount } from '../../../utils/pricing/checkoutLines';
import { cashierApi } from '../../../data/cashier';
import { hasBridge, isDesktopRuntime } from '../../../data/client';
import { invoicesApi } from '../../../data/invoices';
import { printingApi } from '../../../data/printing';
import { quotationsApi } from '../../../data/quotations';
import { sendConfiguredBill } from '../../../data/whatsappSharing';
import { calculateLoyaltyPoints } from '../../../utils/pricing/loyalty';
import { getSetting, type ReceiptPrinterConfig, type PrintFormatSettings } from '../../../data/settings';
import { listParties } from '../../../data/parties';
import { cardAmountOf, runCardTerminalStep, settleCardTerminalStep } from '../../app/cardTerminalStep';

export type { CheckoutContext } from './checkoutTypes';
import type { CheckoutContext } from './checkoutTypes';
import { completeScanGoCart } from '../../scanGo/scanGoBillHandover';

export function createCheckoutHandler(ctx: CheckoutContext) {
  const { items, setHardwareError, isCheckingOutRef, activeTabId, setIsCheckingOut, isScrapMode, customerName, customerPhone, tenantId, customerAddress, userId, shopNameState, shopName, shopGstin, shopAddress, shopPhone, authRole, discount, customerState, setCheckoutSuccess, closeTab, clearCart, updateActiveTab, isCashSettlementEnabled, reserveInvoiceNumberForTab, getActiveTab, syncActiveSnapshot, pendingCheckoutSaveOnlyRef, setIsBillerPinModalOpen, pcsRefs, qtyRefs, localPcsStr, invoiceType, isB2B, isQuotationMode, isReturnMode, customerGstin, paymentMethod: tabPaymentMethod, splitDetails: tabSplitDetails, splitTotal, displayGrandTotal, loyaltyEnabled, pointsRedeemedCalc: pointsRedeemed, pointsRedeemedDiscountCalc: pointsRedeemedDiscount, loyaltyCustomerData, receivedAmount, refundAmount, balanceAmount, enableThreeInvoiceSeries, terminalCodeState, bosTaxRatePercent, bosTaxInclusive, loyaltyAwardOnPending, loyaltyEarningRate, isGrandTotalOverridden, activeTab, storeScrapDeduction, storeReturnDeduction, grandTotal, findMatchingParty, shopEmail, shopWebsite, bankNameState, bankAccountState, bankIfscState, bankBranchState, upiId, showUpiQr, subtotal, totalTax, cgst, sgst, igst, storeScrapInvoiceNumber, storeReturnInvoiceNumber, currentSelectedUpi, actualRefundPaid, returnConsumed, editingQuotationId, setPartiesForTier, setInvoiceType, clearScrapDeduction, clearReturnDeduction, setLoyaltyCustomerData, setShowLoyaltyRedemption, setPointsToRedeem } = ctx;
  // Credit mode with amounts in the Cash / Card / UPI / Cheque tiles is a split payment: save it as SPLIT with each
  // part kept and the rest on credit. (Saved as CREDIT, the parts collapsed into one "received" amount that every
  // report and the ledger count as cash.)
  const creditModeParts = tabPaymentMethod === 'CREDIT' ? splitTotal : 0;
  const paymentMethod: PaymentMethod = creditModeParts > 0 ? 'SPLIT' : tabPaymentMethod;
  const splitDetails: SplitDetails = creditModeParts > 0
    ? { ...tabSplitDetails, credit: Math.max(0, roundMoney((displayGrandTotal - creditModeParts))) }
    : tabSplitDetails;
  return async (saveOnly = false) => {
    if (items.length === 0) {
      setHardwareError('Cart is empty. Add items to checkout.');
      setTimeout(() => setHardwareError(null), 4000);
      return;
    }
    if (!isDesktopRuntime()) return;
    if (isCheckingOutRef.current) return;
    isCheckingOutRef.current = true;

    const checkoutTabId = activeTabId;
    let printSuccess: boolean;

    const cartStore = useCartStore.getState();
    const editingInvoiceId = cartStore.editingInvoiceId;
    const editingInvoiceNumber = cartStore.editingInvoiceNumber;
    const editingInvoiceRole = cartStore.editingInvoiceRole;

    setIsCheckingOut(true);
    setHardwareError(null);

    try {
      if (isScrapMode) {
        await runScrapCheckout(ctx, { saveOnly, checkoutTabId, editingInvoiceNumber });
        return;
      }

      // ── Normal Mode Checkout ──
      const flags = useFeatureFlagsStore.getState().flags;
      if (flags?.biller_pin && !useCartStore.getState().billerStaffId) {
        pendingCheckoutSaveOnlyRef.current = saveOnly;
        setIsBillerPinModalOpen(true);
        return;
      }
      // Read PCS directly from DOM input elements (100% reliable — avoids ALL React state closure/batching issues)
      const pcsSnapshot: Record<string, number> = {};
      const weightUoms = ['Kgs', 'Grams', 'Mtrs', 'Ltrs', 'kg', 'kgs', 'gram', 'grams', 'mtr', 'mtrs', 'ltr', 'ltrs'];
      items.forEach(item => {
        const isPiecesWeight = item.billing_type === 'WEIGHT' || weightUoms.includes((item.uom || '').toLowerCase());
        const domInput = isPiecesWeight ? pcsRefs.current[item.product_id] : qtyRefs.current[item.product_id];
        if (domInput) {
          const domVal = domInput.value.replace(/[^\d]/g, '');
          const parsed = parseInt(domVal, 10);
          if (!isNaN(parsed) && parsed >= 0) {
            pcsSnapshot[item.product_id] = parsed;
            return;
          }
        }
        const strVal = localPcsStr[item.product_id];
        if (strVal !== undefined && strVal !== '') {
          const parsed = parseInt(strVal, 10);
          if (!isNaN(parsed) && parsed >= 0) {
            pcsSnapshot[item.product_id] = parsed;
            return;
          }
        }
        pcsSnapshot[item.product_id] = item.pieces_override ?? 1;
      });

      if (isUaeStore() && invoiceType === 'GST' && !isQuotationMode && !isReturnMode && !isScrapMode) {
        if (!shopNameState?.trim() && !shopName?.trim() || !shopAddress?.trim() || !shopGstin?.trim() || !isValidTaxRegistration(shopGstin, 'AE')) {
          setHardwareError('Set the shop name, address and valid 15-digit TRN before issuing a UAE tax invoice.'); return;
        }
        if (!isValidTaxRegistration(customerGstin || '', 'AE') || ((isB2B || displayGrandTotal > 10000) && (!(customerName || '').trim() || !(customerAddress || '').trim()))) {
          setHardwareError('Enter a valid customer TRN when registered, and customer name and address for a full tax invoice.'); return;
        }
      }
      if (getStoreCountry() === 'BH' && invoiceType === 'GST' && !isQuotationMode && !isReturnMode && !isScrapMode) {
        if (!shopNameState?.trim() && !shopName?.trim() || !shopAddress?.trim() || !shopGstin?.trim() || !isValidTaxRegistration(shopGstin, 'BH')) {
          setHardwareError('Set the shop name, address and valid 15-digit VAT Account Number before issuing a Bahrain tax invoice.'); return;
        }
        if (!isValidTaxRegistration(customerGstin || '', 'BH') || ((isB2B || (customerGstin || '').trim()) && displayGrandTotal > BAHRAIN_SIMPLIFIED_INVOICE_LIMIT && (!(customerName || '').trim() || !(customerAddress || '').trim()))) {
          setHardwareError('Enter a valid customer VAT Account Number when registered. A registered customer above BHD 500 needs a full tax invoice with name and address.'); return;
        }
      }
      if (!isVatStore() && invoiceType === 'GST' && isB2B && !isQuotationMode && !isReturnMode && !isScrapMode) {
        if (!(customerGstin || '').trim()) {
          setHardwareError('Customer GSTIN is required for B2B GST Tax Invoices under GST rules.');
          return;
        }
        if (!(customerName || '').trim() || !(customerPhone || '').trim() || !(customerAddress || '').trim()) {
          setHardwareError('Customer Name, Mobile Phone, and Address are required for GST Tax Invoices under GST rules.');
          return;
        }
      }

      if (paymentMethod === 'CREDIT' || (paymentMethod === 'SPLIT' && (Number(splitDetails?.credit) || 0) > 0)) {
        // An existing account with a unique name is the customer even without a phone (many shops' ledgers have none).
        const knownAccount = !(customerPhone || '').trim() && Boolean(findMatchingParty((customerName || '').trim(), '')?.only_account_with_name);
        if (!(customerName || '').trim() || (!(customerPhone || '').trim() && !knownAccount)) {
          setHardwareError('Please enter Customer Name and Phone Number for Credit');
          return;
        }
      }

      if (paymentMethod === 'SPLIT') {
        const totalSplitEntered = splitTotal + (Number(splitDetails?.credit) || 0);
        if (totalSplitEntered <= 0) {
          setHardwareError('Please enter split payment breakdown amounts for Cash, Card, UPI, or Credit');
          return;
        }
        if (displayGrandTotal > 0 && totalSplitEntered < displayGrandTotal && Math.abs(displayGrandTotal - totalSplitEntered) > moneyMinorUnit()) {
          const shortfall = (displayGrandTotal - totalSplitEntered).toFixed(getCurrencyDecimals());
          setHardwareError(`Split payment total (${getCurrencyPrefix()}${totalSplitEntered.toFixed(getCurrencyDecimals())}) is less than Grand Total (${getCurrencyPrefix()}${displayGrandTotal.toFixed(getCurrencyDecimals())}). Remaining shortfall: ${getCurrencyPrefix()}${shortfall}`);
          return;
        }
        // With a credit part the amounts must add up exactly: more would leave the customer's due ambiguous.
        if ((Number(splitDetails?.credit) || 0) > 0 && totalSplitEntered - displayGrandTotal > moneyMinorUnit()) {
          setHardwareError(`Split payment total (${getCurrencyPrefix()}${totalSplitEntered.toFixed(getCurrencyDecimals())}) is more than Grand Total (${getCurrencyPrefix()}${displayGrandTotal.toFixed(getCurrencyDecimals())}). Reduce the credit or payment amounts by ${getCurrencyPrefix()}${(totalSplitEntered - displayGrandTotal).toFixed(getCurrencyDecimals())}`);
          return;
        }
      }

      const isEditing = !!editingInvoiceId;

      const effectiveGrandTotal = displayGrandTotal;

      let effectiveFinalPaymentMethod = paymentMethod === 'SPLIT' ? 'SPLIT' : paymentMethod;
      const isPaymentPending = effectiveFinalPaymentMethod === 'PENDING';
      const defaultFullPaid = ['CASH', 'UPI', 'CARD', 'CHEQUE'].includes(effectiveFinalPaymentMethod) ? effectiveGrandTotal : 0;
      const effectiveReceivedAmount = isPaymentPending ? 0 : (effectiveFinalPaymentMethod === 'SPLIT' ? splitTotal : ((receivedAmount && receivedAmount > 0) ? receivedAmount : defaultFullPaid));
      const effectiveBalanceAmount = isPaymentPending || refundAmount > 0 ? 0 : roundMoney((balanceAmount + effectiveReceivedAmount - receivedAmount));

      const invoice_id = isEditing ? editingInvoiceId : uuidv4();
      const series = enableThreeInvoiceSeries ? (invoiceType === 'GST' ? (isB2B ? 'gst_b2b' : 'gst_b2c') : 'normal') : (invoiceType === 'GST' ? 'gst' : undefined);
      let invoice_number: string;
      if (isEditing && editingInvoiceNumber) {
        invoice_number = editingInvoiceNumber;
      } else {
        const localPeek = await invoicesApi.peekNextInvoiceNumber({ tenant_id: tenantId || 'global', series });
        const serverResult = await invoicesApi.getNextServerInvoiceNumber({ tenant_id: tenantId || 'global', series, start: localPeek?.counter });
        if (serverResult.success && serverResult.invoiceNumber) {
          invoice_number = serverResult.invoiceNumber;
        } else {
          const localResult = await invoicesApi.getNextInvoiceNumber({ tenant_id: tenantId || 'global', series, offlineFallback: true });
          invoice_number = localResult.success && localResult.invoiceNumber
            ? localResult.invoiceNumber
            : `${terminalCodeState || 'POS1'}-${Date.now()}-${invoice_id.substring(0, 4).toUpperCase()}`;
        }
      }

      // Build line items for the invoice (regular items only — scrap items not in cart in normal mode)
      const regularCartItems = items.filter(item => !item.isScrap);
      // Determine supply type (intra vs inter-state) once for the whole invoice
      const _shopStateCart = useCartStore.getState().shopState || '';
      const _customerStateCart = customerState || '';
      const _supplyType = resolveSupplyType(invoiceType, _shopStateCart, _customerStateCart);

      const checkoutItems = buildCheckoutLines(regularCartItems, {
        invoiceType, supplyType: _supplyType, bosTaxRatePercent, bosTaxInclusive, pcsSnapshot,
      });

      // Build receipt display items
      const receiptItems = buildReceiptLines(regularCartItems, pcsSnapshot, invoiceType === 'GST');

      const cfg = await getSetting<ReceiptPrinterConfig>({ tenant_id: tenantId || 'global', key: 'receipt_printer_config' });
      const width = cfg?.receiptWidthCm ? Number(cfg.receiptWidthCm) : 8.0;

      const printFmtRaw = await getSetting<PrintFormatSettings>({ tenant_id: tenantId || 'global', key: 'print_format' });
      const printFmt = parsePrintFormat(printFmtRaw);
      const openCashDrawerOnPending = printFmt.openCashDrawerOnPending === true;
      const isHalfA4 = printFmt.format === 'half-a4';
      const isA4 = printFmt.format === 'a4';
      const isDotMatrix = printFmt.format === 'dot-matrix';
      const isGstOrB2B = invoiceType === 'GST' || isB2B;
      const useA4 = !isDotMatrix && (isGstOrB2B || isA4 || isHalfA4);
      const billSettings = { ...DEFAULT_BILL_SETTINGS, ...(printFmt.billSettings || {}) };

      const state = useCartStore.getState();
      // Calculate loyalty points
      const previousPointsBalance = loyaltyEnabled ? Number(loyaltyCustomerData.pointsBalance) || 0 : 0;
      const hasCustomerForPoints = Boolean(loyaltyCustomerData.customerId || (customerPhone && customerPhone.trim()));
      const shouldAwardPointsNow = paymentMethod !== 'PENDING' || loyaltyAwardOnPending;
      const earningConfig = await getSetting<{ includeTax?: boolean }>({ tenant_id: tenantId || 'global', key: 'loyalty_config' });
      const pointsEarned = loyaltyEnabled && hasCustomerForPoints && shouldAwardPointsNow
        ? calculateLoyaltyPoints(displayGrandTotal, totalTax, { earningRate: loyaltyEarningRate, includeTax: earningConfig?.includeTax })
        : 0;
      const remainingPointsBalance = previousPointsBalance + pointsEarned - pointsRedeemed;
      // Adjust grand total for points redemption discount (already calculated above as effectiveGrandTotal)

      // Pass grand total BEFORE scrap deduction so the receipt can properly show
      // the scrap deduction line and compute the correct final grand total.
      // Without this fix, scrap deduction was subtracted twice (here and in receiptGenerator).
      const grandTotalBeforeScrap = Math.max(0, (isGrandTotalOverridden ? (activeTab!.manualTotalOverride! + (storeScrapDeduction || 0) + (storeReturnDeduction || 0)) : grandTotal) - pointsRedeemedDiscount);

      const cleanCustName = (customerName || '').trim();
      const cleanCustPhone = (customerPhone || '').trim();
      const matchedParty = findMatchingParty(cleanCustName, cleanCustPhone);
      const currentPartyKey = `${cleanCustName.toLowerCase()}|${cleanCustPhone}`;
      const isStaffParty = String(matchedParty?.party_type || '').toUpperCase() === 'STAFF';
      const editingContribution = isEditing && !isStaffParty && activeTab?.editingInvoicePartyKey === currentPartyKey
        ? (Number(activeTab?.editingInvoiceContribution) || 0)
        : 0;
      const partyOldBalance = matchedParty ? (Number(matchedParty.balance) || 0) - editingContribution : 0;
      // Paid more than the bill and kept on account: a Credit bill, so the customer's ledger shows the sale and all the money.
      const onAccount = onAccountExcess({ paymentMethod: effectiveFinalPaymentMethod, grandTotal: effectiveGrandTotal, received: effectiveReceivedAmount, hasParty: Boolean(matchedParty), isStaff: isStaffParty, partyOldBalance });
      if (onAccount > 0) effectiveFinalPaymentMethod = 'CREDIT';
      // Paid less than the bill on the Cash button: the screen shows the new due, so the rest goes on account.
      if (cashShortOnAccount({ paymentMethod: effectiveFinalPaymentMethod, grandTotal: effectiveGrandTotal, received: effectiveReceivedAmount, hasParty: Boolean(matchedParty), isStaff: isStaffParty, partyOldBalance }) > 0) effectiveFinalPaymentMethod = 'CREDIT';
      const splitCreditAmount = Number(splitDetails?.credit) || 0;
      const isSplitCreditBill = effectiveFinalPaymentMethod === 'SPLIT' && splitCreditAmount > 0;
      const splitNonCreditPaid = (Number(splitDetails?.cash) || 0)
        + (Number(splitDetails?.card) || 0)
        + (Number(splitDetails?.upi) || 0)
        + (Number(splitDetails?.cheque) || 0)
        + (Number(splitDetails?.bank_transfer) || 0);
      const newPartyContribution = onAccount > 0
        ? -onAccount
        : effectiveFinalPaymentMethod === 'CREDIT'
        ? Math.max(0, effectiveGrandTotal - (effectiveReceivedAmount || 0))
        : isSplitCreditBill
        ? Math.max(0, effectiveGrandTotal - splitNonCreditPaid)
        : 0;
      // An "Adjust Bill" return of this customer used on this bill: its credit is already in the old balance (as an
      // advance) and the ledger cancels it now, so the new balance must too, or the bill and receipt show it twice.
      let returnCreditUsedForParty = 0;
      if (!isEditing && matchedParty && storeReturnDeduction > 0 && storeReturnInvoiceNumber && isDesktopRuntime()) {
        try {
          const ret = await returnsApi.getReturnInvoiceByNumber({ tenant_id: tenantId || 'global', return_number: storeReturnInvoiceNumber });
          const digits = (v: unknown) => String(v || '').replace(/\D/g, '').slice(-10);
          const retPhone = digits(ret?.customer_phone), retName = String(ret?.customer_name || '').trim().toLowerCase();
          const samePhone = Boolean(retPhone) && retPhone === digits(cleanCustPhone);
          const sameName = !retPhone && Boolean(retName) && retName === cleanCustName.toLowerCase();
          if (samePhone || sameName) returnCreditUsedForParty = Math.min(storeReturnDeduction, returnConsumed > 0 ? returnConsumed : grandTotal);
        } catch { /* the balance is then shown as before; the ledger itself is still correct */ }
      }
      const partyNewBalance = partyOldBalance + newPartyContribution + returnCreditUsedForParty;
      const tracksPartyBalance = partyOldBalance !== 0 || effectiveFinalPaymentMethod === 'CREDIT' || isSplitCreditBill;
      const splitDetailsForSave: SplitDetails = { ...(splitDetails || {}) };
      if (effectiveFinalPaymentMethod !== 'SPLIT') {
        splitDetailsForSave.cash = 0;
        splitDetailsForSave.card = 0;
        splitDetailsForSave.upi = 0;
        splitDetailsForSave.cheque = 0;
        splitDetailsForSave.bank_transfer = 0;
        if (effectiveFinalPaymentMethod !== 'CREDIT') splitDetailsForSave.credit = 0;
      }
      delete splitDetailsForSave.on_account;
      if (onAccount > 0) splitDetailsForSave.on_account = onAccount;

      // ── Credit Limit & Credit Period Enforcement ──────────────────────────────
      // Determine how much of THIS bill is on credit
      let billCreditAmount = 0;
      if (effectiveFinalPaymentMethod === 'CREDIT' && onAccount <= 0) {
        billCreditAmount = Math.max(0, effectiveGrandTotal);
      } else if (effectiveFinalPaymentMethod === 'SPLIT') {
        billCreditAmount = Math.max(0, Number(splitDetails.credit) || 0);
      }

      // Check credit period expiry restriction (Cash purchases remain 100% available)
      if (billCreditAmount > 0 && matchedParty) {
        const creditPeriodEnabled = Boolean((matchedParty as B.DirectoryRecord).credit_period_enabled);
        const restrictOnExpiry = (matchedParty as B.DirectoryRecord).restrict_on_credit_expiry !== false && (matchedParty as B.DirectoryRecord).restrict_on_credit_expiry !== 0;
        const hasOverdue = Boolean((matchedParty as B.DirectoryRecord).has_overdue);

        if (creditPeriodEnabled && restrictOnExpiry && hasOverdue) {
          const overdueCount = (matchedParty as B.DirectoryRecord).overdue_bills_count || 1;
          const overdueAmt = (matchedParty as B.DirectoryRecord).overdue_amount ? ` (${getCurrencyPrefix()}${Number((matchedParty as B.DirectoryRecord).overdue_amount).toFixed(getCurrencyDecimals())})` : '';
          setHardwareError(
            `Credit purchases restricted for ${matchedParty.name}! Customer has ${overdueCount} overdue bill${overdueCount !== 1 ? 's' : ''}${overdueAmt} exceeding credit period. Please collect outstanding dues or switch to Cash/Card/UPI.`
          );
          return;
        }
      }

      // Block checkout if the party's credit balance would exceed their limit.
      if (matchedParty && Number(matchedParty.credit_limit) > 0 && newPartyContribution > 0) {
        const creditLimit = Number(matchedParty.credit_limit);
        const projectedBalance = partyOldBalance + newPartyContribution;
        if (projectedBalance > creditLimit) {
          const excess = projectedBalance - creditLimit;
          const fmtNum = (n: number) => n.toLocaleString(getStoreLocale(), { minimumFractionDigits: getCurrencyDecimals(), maximumFractionDigits: getCurrencyDecimals() });
          setHardwareError(
            `Credit Limit Exceeded for ${matchedParty.name}! Limit: ${getCurrencyPrefix()}${fmtNum(creditLimit)}, Current Due: ${getCurrencyPrefix()}${fmtNum(partyOldBalance)}, Bill Credit: ${getCurrencyPrefix()}${fmtNum(newPartyContribution)}. Exceeds limit by ${getCurrencyPrefix()}${fmtNum(excess)} — Cannot complete bill.`
          );
          return;
        }
      }
      // ─────────────────────────────────────────────────────────────────────────

      const resolvedShopPhone = (shopPhone && shopPhone.trim())
        ? shopPhone.trim()
        : String((await getSetting({ tenant_id: tenantId || 'global', key: 'shop_phone' })) || '').trim();

      const receiptData: ReceiptData = {
        shopName: (invoiceType === 'GST' || billSettings.showShopName !== false) ? (shopNameState || shopName || 'My Shop') : '',
        shopGstin: (invoiceType === 'GST' || billSettings.showShopGstin !== false) ? (shopGstin || undefined) : undefined,
        shopState: (invoiceType === 'GST' || billSettings.showShopState !== false) ? (state.shopState || undefined) : undefined,
        shopAddress: (invoiceType === 'GST' || billSettings.showShopAddress !== false) ? (shopAddress || undefined) : undefined,
        shopPhone: (isGstOrB2B || billSettings.showPhone !== false) ? (resolvedShopPhone || undefined) : undefined,
        shopEmail: shopEmail || undefined,
        shopWebsite: shopWebsite || undefined,
        bankName: bankNameState || undefined,
        bankAccount: bankAccountState || undefined,
        bankIfsc: bankIfscState || undefined,
        bankBranch: bankBranchState || undefined,
        upiId: upiId || undefined,
        showUpiQr: showUpiQr,
        showProductOffers: printFmt?.showProductOffers !== undefined ? Boolean(printFmt.showProductOffers) : true,
        showPriceOverrideMrp: printFmt?.showPriceOverrideMrp !== undefined ? Boolean(printFmt.showPriceOverrideMrp) : true,
        invoiceNumber: invoice_number, date: formatBillDateTime(new Date()),
        billerName: useAuthStore.getState().userName || useAuthStore.getState().role || undefined,
        salesmanName: useCartStore.getState().salesStaffName || undefined,
        salesmanPhone: useCartStore.getState().salesStaffPhone || undefined,
        items: receiptItems,
        subtotal, tax: totalTax,
        cgst: totalTax > 0 ? (cgst > 0 ? cgst : (_supplyType !== 'INTER' ? splitTaxAmount(totalTax).cgst : 0)) : 0,
        sgst: totalTax > 0 ? (sgst > 0 ? sgst : (_supplyType !== 'INTER' ? splitTaxAmount(totalTax).sgst : 0)) : 0,
        igst: totalTax > 0 ? (igst > 0 ? igst : (_supplyType === 'INTER' ? totalTax : 0)) : 0,
        discount, discountType: state.discountType,
        discountValue: state.discountValue, grandTotal: grandTotalBeforeScrap,
        pointsEarned: pointsEarned > 0 ? pointsEarned : undefined,
        previousPointsBalance: previousPointsBalance > 0 ? previousPointsBalance : undefined,
        pointsRedeemed: pointsRedeemed > 0 ? pointsRedeemed : undefined,
        pointsRedeemedDiscount: pointsRedeemedDiscount > 0 ? pointsRedeemedDiscount : undefined,
        remainingPointsBalance: loyaltyEnabled && hasCustomerForPoints ? remainingPointsBalance : undefined,
        scrapDeduction: storeScrapDeduction || undefined, scrapInvoiceNumber: storeScrapInvoiceNumber || undefined,
        returnDeduction: storeReturnDeduction || undefined, returnInvoiceNumber: storeReturnInvoiceNumber || undefined,
        ...(effectiveFinalPaymentMethod === 'CREDIT'
          ? {
              oldBalance: partyOldBalance !== 0 ? partyOldBalance : undefined,
              receivedAmount: effectiveReceivedAmount,
              balanceAmount: partyNewBalance,
              customerBalance: partyNewBalance,
              paymentMethod: 'CREDIT',
            }
          : (effectiveFinalPaymentMethod === 'CASH' && !isPaymentPending)
          ? {
              oldBalance: partyOldBalance !== 0 ? partyOldBalance : undefined,
              receivedAmount: effectiveReceivedAmount,
              balanceAmount: partyOldBalance !== 0 ? partyNewBalance : effectiveBalanceAmount,
              customerBalance: partyOldBalance !== 0 ? partyNewBalance : undefined,
              paymentMethod: 'CASH',
            }
          : isSplitCreditBill
          ? {
              oldBalance: partyOldBalance !== 0 ? partyOldBalance : undefined,
              receivedAmount: effectiveGrandTotal - splitCreditAmount,
              balanceAmount: partyNewBalance,
              customerBalance: partyNewBalance,
              paymentMethod: 'SPLIT',
            }
          : {
              oldBalance: partyOldBalance !== 0 ? partyOldBalance : undefined,
              customerBalance: partyOldBalance !== 0 ? partyNewBalance : undefined,
              ...(effectiveFinalPaymentMethod === 'SPLIT' ? { receivedAmount: effectiveReceivedAmount } : {}),
              paymentMethod: effectiveFinalPaymentMethod,
            }
        ),
        invoiceType,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        customerAddress: customerAddress || undefined,
        customerGstin: customerGstin?.trim() || undefined,
        transporterName: activeTab?.transporterName || undefined,
        vehicleNumber: activeTab?.vehicleNumber || undefined,
        transporterDocNo: activeTab?.transporterDocNo || undefined,
        transporterDocDate: activeTab?.transporterDocDate || undefined,
        ewayBillNo: activeTab?.ewayBillNo || undefined,
        ewayBillDate: activeTab?.ewayBillDate || undefined,
        shippingName: activeTab?.shippingName || undefined,
        shippingAddress: activeTab?.shippingAddress || undefined,
        shippingGstin: activeTab?.shippingGstin || undefined,
        customerState: customerState || undefined,
        description: activeTab?.description || undefined,
        notes: activeTab?.description || undefined,
        billSettings,
        isB2B,
        a5Orientation: printFmt.a5Orientation || 'horizontal',
        ...(billCreditAmount > 0 && matchedParty && (matchedParty as B.DirectoryRecord).credit_period_enabled ? {
          dueDate: (() => {
            const days = Number((matchedParty as B.DirectoryRecord).credit_period_days) || 30;
            const d = new Date();
            d.setDate(d.getDate() + days);
            return storeDate(d, getStoreLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
          })(),
          creditPeriodDays: Number((matchedParty as B.DirectoryRecord).credit_period_days) || 30,
        } : {}),
      };

      const cardStep = await runCardTerminalStep({ tenantId: tenantId || 'global', invoiceId: invoice_id, isEditing, skip: isQuotationMode || isReturnMode || useCartStore.getState().isFilingOnly,
        paymentMethod: effectiveFinalPaymentMethod, cardAmount: cardAmountOf(effectiveFinalPaymentMethod, effectiveGrandTotal, splitDetailsForSave.card) });
      if (!cardStep.ok) { setHardwareError(cardStep.message); return; }
      if (cardStep.details) Object.assign(splitDetailsForSave, { card_terminal: cardStep.details });
      let result: B.CheckoutResult;
      const wantsLoyalty = loyaltyEnabled && !!(customerName || '').trim() && (!!(customerPhone || '').trim() || !!(customerAddress || '').trim() || loyaltyCustomerData.customerId);
      if (isEditing) {
        result = await invoicesApi.updateInvoice({
          invoice_id, tenant_id: tenantId || 'global', role: editingInvoiceRole || authRole,
          permissions: useAuthStore.getState().permissions || [],
          user_id: userId || undefined,
          created_at: activeTab?.billDate || undefined,
          subtotal, tax_total: totalTax, discount_total: discount,
          discount_type: useCartStore.getState().discountType, discount_value: useCartStore.getState().discountValue,
          grand_total: roundMoney(effectiveGrandTotal), payment_method: effectiveFinalPaymentMethod,
          received_amount: roundMoney(effectiveReceivedAmount),
          balance_amount: roundMoney(effectiveFinalPaymentMethod === 'CREDIT'
            ? partyNewBalance
            : isSplitCreditBill
            ? partyNewBalance
            : (partyOldBalance !== 0 ? partyNewBalance : effectiveBalanceAmount)),
          split_details: {
            ...splitDetailsForSave,
            ...(currentSelectedUpi ? { upi_id: currentSelectedUpi.upi_id, upi_name: currentSelectedUpi.name, upi_source_id: currentSelectedUpi.source_id } : {}),
            ...(partyOldBalance !== 0 ? { old_due: partyOldBalance, old_balance: partyOldBalance } : {}),
            ...(tracksPartyBalance ? { new_due: roundMoney(partyNewBalance) } : {})
          },
          customer_id: activeTab?.customerId || loyaltyCustomerData.customerId || null,
          customer_name: customerName || null, customer_phone: customerPhone || null,
          is_staff: Boolean(activeTab?.isStaffCustomer),
          staff_id: activeTab?.staffId || (activeTab?.isStaffCustomer ? activeTab.customerId : null),
          customer_gstin: (invoiceType === 'GST' || billSettings.showCustomerGstin !== false) ? (customerGstin || null) : null,
          customer_state: getStoreCountry() !== 'BH' && (invoiceType === 'GST' || billSettings.showCustomerState !== false) ? (customerState || null) : null,
          customer_address: customerAddress || null,
          description: activeTab?.description || null,
          notes: activeTab?.description || null,
          scrap_deduction: storeScrapDeduction || 0, scrap_invoice_number: storeScrapInvoiceNumber || null,
          return_deduction: storeReturnDeduction || 0, return_invoice_number: storeReturnInvoiceNumber || null,
          actual_refund_paid: refundAmount > 0 && paymentMethod !== 'PENDING'
            ? (actualRefundPaid > 0 ? actualRefundPaid : refundAmount)
            : 0,
          // GST totals for edited invoice
          cgst_total: cgst, sgst_total: sgst, igst_total: igst, supply_type: _supplyType,
          items: checkoutItems,
          loyalty_enabled: wantsLoyalty,
          loyalty_customer_id: activeTab?.customerId || loyaltyCustomerData.customerId || null,
          points_earned: pointsEarned,
          points_redeemed: pointsRedeemed,
          points_redeemed_discount: pointsRedeemedDiscount,
          previous_points_balance: previousPointsBalance,
          remaining_points_balance: remainingPointsBalance,
        });
      } else {
        result = await invoicesApi.checkout({
          bill_purpose: useCartStore.getState().isFilingOnly ? 'FILING_ONLY' : 'SALE',
          restaurant_order_id: activeTab?.restaurantOrderId || null,
          invoice_id, tenant_id: tenantId || 'unset', user_id: userId || 'unset',
          biller_staff_id: useCartStore.getState().billerStaffId || null,
          sales_staff_id: useCartStore.getState().salesStaffId || null,
          created_at: activeTab?.billDate || undefined,
          invoice_number,
          invoice_type: invoiceType, subtotal, tax_total: totalTax, discount_total: discount,
          discount_type: useCartStore.getState().discountType, discount_value: useCartStore.getState().discountValue,
          grand_total: roundMoney(effectiveGrandTotal), payment_method: effectiveFinalPaymentMethod,
          split_details: {
            ...splitDetailsForSave,
            ...(currentSelectedUpi ? { upi_id: currentSelectedUpi.upi_id, upi_name: currentSelectedUpi.name, upi_source_id: currentSelectedUpi.source_id } : {}),
            ...(partyOldBalance !== 0 ? { old_due: partyOldBalance, old_balance: partyOldBalance } : {}),
            ...(tracksPartyBalance ? { new_due: roundMoney(partyNewBalance) } : {})
          },
          received_amount: roundMoney(effectiveReceivedAmount),
          balance_amount: roundMoney(effectiveFinalPaymentMethod === 'CREDIT'
            ? partyNewBalance
            : isSplitCreditBill
            ? partyNewBalance
            : (partyOldBalance !== 0 ? partyNewBalance : effectiveBalanceAmount)),
          customer_id: activeTab?.customerId || loyaltyCustomerData.customerId || null,
          customer_name: customerName || null, customer_phone: customerPhone || null,
          is_staff: Boolean(activeTab?.isStaffCustomer),
          staff_id: activeTab?.staffId || (activeTab?.isStaffCustomer ? activeTab.customerId : null),
          customer_gstin: (invoiceType === 'GST' || billSettings.showCustomerGstin !== false) ? (customerGstin || null) : null,
          customer_state: getStoreCountry() !== 'BH' && (invoiceType === 'GST' || billSettings.showCustomerState !== false) ? (customerState || null) : null,
          customer_address: customerAddress || null,
          description: activeTab?.description || null,
          notes: activeTab?.description || null,
          scrap_deduction: storeScrapDeduction || 0, scrap_invoice_number: storeScrapInvoiceNumber || null,
          return_deduction: storeReturnDeduction || 0, return_invoice_number: storeReturnInvoiceNumber || null, return_consumed: storeReturnDeduction > 0 ? Math.min(storeReturnDeduction, returnConsumed > 0 ? returnConsumed : grandTotal) : 0,
          actual_refund_paid: refundAmount > 0 && paymentMethod !== 'PENDING'
            ? (actualRefundPaid > 0 ? actualRefundPaid : refundAmount)
            : 0,
          // GST invoice-level totals (Indian GST Act compliance)
          cgst_total: cgst, sgst_total: sgst, igst_total: igst, supply_type: _supplyType,
          items: checkoutItems,
          scrap_items: [],
          loyalty_enabled: wantsLoyalty,
          loyalty_customer_id: loyaltyCustomerData.customerId,
          points_earned: pointsEarned,
          points_redeemed: pointsRedeemed,
          points_redeemed_discount: pointsRedeemedDiscount,
          previous_points_balance: previousPointsBalance,
          remaining_points_balance: remainingPointsBalance,
        });
      }
      await settleCardTerminalStep(result.success);
      if (!result.success) {
        setHardwareError(isEditing ? `Update failed: ${result.error || 'Unknown error'}` : `Checkout failed: ${result.error || 'Unknown error'}`);
        return;
      }

      if (activeTab?.restaurantOrderId) useTabStore.getState().updateActiveTab({ restaurantOrderId: undefined }); // order closed
      // Ensure receipt printing and activeTab title use the exact confirmed invoice_number returned by DB/checkout
      const confirmedInvoiceNumber = (result && result.invoice_number) ? result.invoice_number : invoice_number;
      invoice_number = confirmedInvoiceNumber;
      receiptData.invoiceNumber = confirmedInvoiceNumber;
      // Scan & Go: the sale is saved; mark the customer's cloud cart billed (retried later if the cloud is unreachable).
      if (activeTab?.scanGoCartId && tenantId && !isEditing) {
        const scanGoCartId = activeTab.scanGoCartId;
        useTabStore.getState().updateActiveTab({ scanGoCartId: undefined });
        void completeScanGoCart(scanGoCartId, invoice_id, confirmedInvoiceNumber || null, tenantId).then(confirmed => {
          if (!confirmed) setHardwareError('Sale saved. Customer cart confirmation is pending and will retry.');
        });
      }
      if (result.editedLoyalty && (loyaltyEnabled || pointsRedeemed > 0)) {
        receiptData.pointsEarned = result.editedLoyalty.earned ?? undefined;
        receiptData.previousPointsBalance = result.editedLoyalty.previous ?? undefined;
        receiptData.remainingPointsBalance = result.editedLoyalty.remaining ?? undefined;
      }
      if (result && result.created_at) {
        receiptData.date = formatBillDateTime(result.created_at);
      }

      // The ADJUST_BILL return credit was consumed inside the checkout transaction (invoiceCheckoutService).

      // Auto-record cash out if there was a leftover refund amount and payment method is CASH.
      // refundAmount only covers SCRAP credit excess — ADJUST_BILL leftover stays as credit.
      if (refundAmount > 0 && paymentMethod === 'CASH' && isDesktopRuntime()) {
        try {
          await cashierApi.addTransaction({
            tenant_id: tenantId || 'global',
            type: 'CASH_OUT',
            amount: refundAmount,
            category: 'CREDIT_REFUND',
            notes: `Refund leftover credits for invoice ${invoice_number}`,
            user_id: userId,
            user_name: useAuthStore.getState().userName || undefined
          });
        } catch (e) {
          console.error('Failed to log auto cash-out for scrap refund:', e);
        }
      }

      // Update tab title to reflect the completed invoice number
      updateActiveTab({ title: invoice_number });

      // If this was a quotation being billed, mark it as CONVERTED
      if (editingQuotationId) {
        try {
          await quotationsApi.updateQuotationStatus({
            quotation_id: editingQuotationId,
            status: 'CONVERTED',
            converted_to_invoice: 1,
            invoice_id,
          });
        } catch (e) {
          console.error('Failed to update quotation status', e);
        }
      }

      // ── Print receipt AFTER successful save (non-fatal) ──
      printSuccess = true;
      if (!saveOnly) {
        try {
          if (isDotMatrix) {
            const printResult = await printDotMatrixBill(tenantId || 'global', receiptData, printFmt);
            if (!printResult.success) {
              printSuccess = false;
              console.warn('[Checkout] Dot matrix print failed (invoice saved):', printResult.error);
              setHardwareError(formatPrinterError(printResult.error));
              setTimeout(() => setHardwareError(null), 5000);
            } else if (printResult.skipped) {
              printSuccess = false;
              setHardwareError(formatPrinterError('No printer configured'));
              setTimeout(() => setHardwareError(null), 5000);
            }
          } else if (useA4) {
            const invoiceStyle = (!isGstOrB2B && isHalfA4) ? 'half-a4' : (printFmt.a4Style || (printFmt.format === 'a4' ? printFmt.style : undefined) || 'boxed');
            const invoiceHtml = generateInvoiceHtml(receiptData, invoiceStyle as B.InvoiceStyle);
            const printResult = await printingApi.printA4Html(tenantId || 'global', invoiceHtml);
            if (!printResult.success) {
              printSuccess = false;
              if ((printResult as { useDefaultDialog?: boolean }).useDefaultDialog) {
                const pw = window.open('', '_blank');
                if (pw) { pw.document.write(invoiceHtml); pw.document.close(); setTimeout(() => pw.print(), 500); }
              } else {
                setHardwareError(formatPrinterError(printResult.error));
                setTimeout(() => setHardwareError(null), 5000);
              }
            }
          } else {
            const thermalWidth = printFmt.width ? Number(printFmt.width) / 10 : width;
            const thermalStyle = printFmt.thermalStyle || (printFmt.format === 'thermal' ? printFmt.style : undefined) || 'boxed';
            const receiptText = generateReceiptText(receiptData, thermalWidth, undefined, thermalStyle);
            const printResult = await printingApi.printReceipt(tenantId || 'global', receiptText);
            if (!printResult.success) {
              printSuccess = false;
              console.warn('[Checkout] Print failed (invoice saved):', printResult.error);
              setHardwareError(formatPrinterError(printResult.error));
              setTimeout(() => setHardwareError(null), 5000);
            } else if (printResult.skipped) {
              printSuccess = false;
              setHardwareError(formatPrinterError('No printer configured'));
              setTimeout(() => setHardwareError(null), 5000);
            }
          }
          if (!isPaymentPending || openCashDrawerOnPending) {
            printingApi.openCashDrawer(tenantId || 'global').catch(() => {});
          }
        } catch (printErr) {
          printSuccess = false;
          console.warn('[Checkout] Print error (invoice already saved):', printErr);
          setHardwareError(formatPrinterError((printErr as Error).message));
          setTimeout(() => setHardwareError(null), 5000);
        }
      }

      setCheckoutSuccess(saveOnly || !printSuccess ? 'saved' : 'printed');

      // ── Send Bill via WhatsApp (Automatic if enabled & phone present) ──
      let isAutoWhatsApp = localStorage.getItem('auto_whatsapp_send') === 'true';
      if (!isAutoWhatsApp) {
        try {
          const dbAuto = await getSetting<string | boolean>({ tenant_id: tenantId || 'global', key: 'auto_whatsapp_send' });
          if (dbAuto === 'true' || dbAuto === true) {
            isAutoWhatsApp = true;
            localStorage.setItem('auto_whatsapp_send', 'true');
          }
        } catch { /* ignore */ }
      }
      const custPhone = (customerPhone || activeTab?.customerPhone || '').trim();
      if (isAutoWhatsApp && custPhone && hasBridge('whatsappSendInvoice')) {
        try {
          const invStyle = (!isGstOrB2B && isHalfA4) ? 'half-a4' : (printFmt.a4Style || (printFmt.format === 'a4' ? printFmt.style : undefined) || 'boxed');
          const fullHtml = generateInvoiceHtml(receiptData, invStyle as B.InvoiceStyle);
          const waMessage = formatWhatsAppBillMessage({
            shopName: receiptData.shopName || shopName || 'Store',
            invoiceNumber: confirmedInvoiceNumber,
            date: receiptData.date || storeDate(new Date(), getStoreLocale()),
            customerName: customerName || undefined,
            customerPhone: custPhone,
            items: (receiptItems || []).map((i) => ({
              name: i.name,
              quantity: i.quantity,
              unit_price: Number(i.unit_price) || 0,
              hsn_sac_code: i.hsn_sac_code,
          tax_rate_percent: i.tax_rate_percent,
          total: Number(i.total) || 0
            })),
            subtotal: receiptData.subtotal,
            tax: receiptData.tax,
            cgst: receiptData.cgst,
            sgst: receiptData.sgst,
            igst: receiptData.igst,
            discount: receiptData.discount,
            grandTotal: effectiveGrandTotal,
            receivedAmount: effectiveReceivedAmount,
            balanceAmount: tracksPartyBalance ? partyNewBalance : effectiveBalanceAmount,
            paymentMethod: effectiveFinalPaymentMethod,
            dueDate: (receiptData as typeof receiptData & { dueDate?: string; creditPeriodDays?: number }).dueDate,
            creditPeriodDays: (receiptData as typeof receiptData & { dueDate?: string; creditPeriodDays?: number }).creditPeriodDays,
            customerBalance: partyOldBalance !== 0 ? partyNewBalance : undefined,
            invoiceType: receiptData.invoiceType, isB2B: receiptData.isB2B, shopTrn: receiptData.shopGstin,
          });

          sendConfiguredBill(tenantId || 'global', {
            phone: custPhone, message: waMessage, legacyHtml: fullHtml,
            a4Html: generateInvoiceHtml(receiptData, (printFmt.a4Style || 'boxed') as B.InvoiceStyle),
            receiptText: generateReceiptText(receiptData, printFmt.width ? Number(printFmt.width) / 10 : width, undefined, printFmt.thermalStyle || 'boxed'),
            invoiceNumber: confirmedInvoiceNumber, receiptWidthMm: Number(printFmt.width) || 80,
          }).then(result => { if (!result.success) console.warn('[WhatsApp Auto Send Error]:', result.error); }).catch((err) => console.warn('[WhatsApp Auto Send Error]:', err));
        } catch (e) {
          console.warn('[WhatsApp Build Error]:', e);
        }
      }

      // Notify the cashier settlement page (if open) to refresh instantly
      try {
        window.dispatchEvent(new CustomEvent('checkout:completed', { detail: { invoice_id: invoice_id || '', invoice_number: invoice_number || '' } }));
      } catch { /* ignore */ }
      // Refresh parties list so party balances update immediately
      listParties(tenantId || 'global')
        .then((res) => {
          if (Array.isArray(res)) setPartiesForTier(res);
        })
        .catch(console.error);
      setTimeout(async () => {
        const tabsCount = useTabStore.getState().tabs.length;
        const targetTabId = checkoutTabId;
        if (invoiceType === 'GST') {
          setInvoiceType('BILL_OF_SUPPLY');
        }
        if (tabsCount > 1) {
          closeTab(targetTabId);
        } else {
          clearCart();
          clearScrapDeduction();
          clearReturnDeduction();
          setLoyaltyCustomerData({ customerId: '', pointsBalance: 0 });
          setShowLoyaltyRedemption(false);
          setPointsToRedeem(0);
          updateActiveTab({ customerName: '', customerPhone: '', customerGstin: '', customerAddress: '', customerId: '', manualTotalOverride: null, editingInvoiceContribution: 0, editingInvoicePartyKey: '', billDate: null, paymentMethod: isCashSettlementEnabled ? 'PENDING' : 'CASH', receivedAmount: 0, actualRefundPaid: 0, reservedInvoiceNumber: '', reservedScrapInvoiceNumber: '', reservedQuotationNumber: '', reservedReturnNumber: '' });
          syncActiveSnapshot();
          await reserveInvoiceNumberForTab();
          const tab = getActiveTab();
          if (tab?.reservedInvoiceNumber) {
            updateActiveTab({ title: tab.reservedInvoiceNumber });
          }
        }
        setCheckoutSuccess(false); // normal mode reset
      }, 1800);
    } catch (err) {
      console.error('[Checkout Error]', err);
      await settleCardTerminalStep(false);
      setHardwareError(`Checkout failed: ${(err as Error)?.message || 'Unexpected error'}`);
    } finally {
      isCheckingOutRef.current = false;
      setIsCheckingOut(false);
    }
  };
}
