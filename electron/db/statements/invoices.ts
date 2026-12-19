import { stockTimestampSql } from './stockTimestamp.js';
import type { Db } from './types.js';
import { counterSalePredicate, countsInRevenue } from './revenue.js';
import { invoiceCreatedInRange, holdExpiryInstant } from './invoiceDates.js';

/** SQL statements used by services/invoicesService.ts. Each factory prepares its statement on the given connection. */

export const findInvoicesByInvoiceId = (db: Db) => db.prepare('SELECT invoice_id, invoice_number FROM invoices WHERE invoice_id = ?');

export const findSettingsByKey = (db: Db) => db.prepare('SELECT value FROM settings WHERE tenant_id = ? AND key = ?');

export const findOneInvoiceByInvoiceNumber = (db: Db) => db.prepare('SELECT invoice_id FROM invoices WHERE tenant_id = ? AND invoice_number = ? LIMIT 1');

export const findOnePartyByPhone = (db: Db) => db.prepare(`
            SELECT * FROM parties 
            WHERE tenant_id = ? AND (is_deleted IS NULL OR is_deleted = 0)
              AND (phone = ? OR REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', '') LIKE ?)
            LIMIT 1
          `);

export const findPartiesByPhone = (db: Db) => db.prepare('SELECT * FROM parties WHERE tenant_id = ? AND phone = ? AND (is_deleted IS NULL OR is_deleted = 0)');

export const findPartiesByName = (db: Db) => db.prepare('SELECT * FROM parties WHERE tenant_id = ? AND name = ? COLLATE NOCASE AND (is_deleted IS NULL OR is_deleted = 0)');

export const findCustomersByCustomerId = (db: Db) => db.prepare('SELECT customer_id, total_points_earned, total_points_redeemed, current_points_balance FROM customers WHERE customer_id = ?');

export const insertInvoice = (db: Db) => db.prepare(`
      INSERT INTO invoices (
        invoice_id, tenant_id, user_id, invoice_number, invoice_type, 
        subtotal, tax_total, discount_total, discount_type, discount_value, grand_total, 
        payment_method, split_details, received_amount, balance_amount, customer_name, customer_phone, customer_gstin, customer_state, customer_address, sync_status,
        scrap_deduction, scrap_invoice_number, return_deduction, return_invoice_number, customer_id,
        cgst_total, sgst_total, igst_total, supply_type, actual_refund_paid, notes, description, settled_at, due_date,
        points_earned, points_redeemed, points_redeemed_discount, previous_points_balance, remaining_points_balance,
        created_at, updated_at, counts_in_revenue, bill_purpose, stock_applied
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

export const insertLoyaltyTransaction = (db: Db) => db.prepare(`
          INSERT INTO loyalty_transactions (
            transaction_id, tenant_id, customer_id, invoice_id,
            transaction_type, points, points_balance_before, points_balance_after,
            reference_number, description, created_by, sync_status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'REDEEMED', ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
        `);

export const insertLoyaltyTransaction2 = (db: Db) => db.prepare(`
          INSERT INTO loyalty_transactions (
            transaction_id, tenant_id, customer_id, invoice_id,
            transaction_type, points, points_balance_before, points_balance_after,
            reference_number, description, created_by, sync_status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'EARNED', ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
        `);

export const updateCustomerByCustomerId = (db: Db) => db.prepare(`
        UPDATE customers SET
          total_points_earned = COALESCE(total_points_earned, 0) + ?,
          total_points_redeemed = COALESCE(total_points_redeemed, 0) + ?,
          current_points_balance = ?,
          last_purchase_date = ?,
          sync_status = 'PENDING',
          updated_at = CURRENT_TIMESTAMP
        WHERE customer_id = ?
      `);

export const insertInvoiceItem = (db: Db) => db.prepare(`
      INSERT INTO invoice_items (item_id, invoice_id, tenant_id, product_id, name, quantity, unit_price, tax_amount, total, pieces_sold, is_service_item, combo_id, combo_details, billing_type, uom,
        cgst_rate, sgst_rate, igst_rate, cgst_amount, sgst_amount, igst_amount, hsn_sac_code, supply_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

export const updateProductCurrentStock = (db: Db) => db.prepare(`UPDATE products SET current_stock = current_stock - ?, sync_status = 'PENDING', updated_at = ${stockTimestampSql} WHERE product_id = ?`);

export const findProductsByProductId = (db: Db) => db.prepare('SELECT domain_attributes FROM products WHERE product_id = ?');

export const updateProductDomainAttributes = (db: Db) => db.prepare(`UPDATE products SET domain_attributes = ?, sync_status = 'PENDING', updated_at = ${stockTimestampSql} WHERE product_id = ?`);

export const findOneScrapTransactionByScrapInvoiceNumber = (db: Db) => db.prepare(`
        SELECT payment_status FROM scrap_transactions
        WHERE tenant_id = ? AND scrap_invoice_number = ? AND (is_deleted IS NULL OR is_deleted = 0)
        LIMIT 1
      `);

export const updateScrapTransactionPaymentStatus = (db: Db) => db.prepare(`
        UPDATE scrap_transactions
        SET payment_status = 'SETTLED', sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP
        WHERE tenant_id = ? AND scrap_invoice_number = ?
      `);

export const insertScrapTransaction = (db: Db) => db.prepare(`
        INSERT INTO scrap_transactions (transaction_id, tenant_id, type, scrap_category_id, quantity, rate, total_amount, party_name, customer_phone, customer_address, notes, scrap_invoice_number, payment_status, sync_status, updated_at)
        VALUES (?, ?, 'PURCHASE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', CURRENT_TIMESTAMP)
      `);

export const updateScrapCategoryCurrentStock = (db: Db) => db.prepare(`UPDATE scrap_categories SET current_stock = current_stock + ?, sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP WHERE scrap_category_id = ?`);

export const insertCashTransaction = (db: Db) => db.prepare(`
            INSERT INTO cash_transactions (transaction_id, tenant_id, drawer_id, type, amount, category, notes, entered_by, sync_status)
            VALUES (?, ?, ?, 'CASH_OUT', ?, 'CREDIT_REFUND', ?, ?, 'PENDING')
          `);

export const updateCashDrawerByDrawerId = (db: Db) => db.prepare(`
            UPDATE cash_drawer SET cash_out = ?, current_cash = ?, expected_closing = ?, sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP WHERE drawer_id = ?
          `);

export const insertInvoice2 = (db: Db) => db.prepare(`
      INSERT INTO invoices (
        invoice_id, tenant_id, user_id, invoice_number, invoice_type, 
        subtotal, tax_total, discount_total, discount_type, discount_value, grand_total, 
        payment_method, split_details, received_amount, balance_amount, customer_name, customer_phone, 
        customer_gstin, customer_state, customer_address, sync_status,
        scrap_deduction, scrap_invoice_number, return_deduction, return_invoice_number,
        held_until, is_held, hold_note
      )
      VALUES (?, ?, ?, ?, 'HOLD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+24 hours'), 1, ?)
    `);

export const insertInvoiceItem2 = (db: Db) => db.prepare(`
      INSERT INTO invoice_items (item_id, invoice_id, tenant_id, product_id, name, quantity, unit_price, tax_amount, total, pieces_sold, is_service_item, combo_id, combo_details, billing_type, uom)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

export const updateProductCurrentStockAlt = (db: Db) => db.prepare('UPDATE products SET current_stock = current_stock - ?, sync_status = \'PENDING\', updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND (is_service_item IS NULL OR is_service_item = 0)');

export const findInvoicesByInvoiceTypeAndIsHeld = (db: Db) => db.prepare(`
      SELECT * FROM invoices 
      WHERE tenant_id = ? 
        AND invoice_type = 'HOLD' 
        AND is_held = 1 
        AND ${holdExpiryInstant()} > julianday('now')
      ORDER BY created_at DESC
    `);

export const findInvoicesByInvoiceIdAndInvoiceType = (db: Db) => db.prepare(`SELECT * FROM invoices WHERE invoice_id = ? AND (invoice_type = 'HOLD' OR is_held = 1)`);

export const findInvoiceItemsByInvoiceId = (db: Db) => db.prepare(`SELECT ii.*, p.sku_barcode, p.brand_manufacturer, p.grade_id, p.pricing_mode, pg.rate as grade_rate, pg.purchase_price as grade_purchase_price, 
                p.discount_percent, p.discount_flat, p.offer_price, p.purchase_price, p.base_price,
                p.tax_rate_percent as gst_percent, p.uom, p.hsn_sac_code as hsn, p.billing_type
         FROM invoice_items ii
         LEFT JOIN products p ON ii.product_id = p.product_id
         LEFT JOIN product_grades pg ON p.grade_id = pg.grade_id
         WHERE ii.invoice_id = ?`);

export const updateProductCurrentStockCurrentStock2 = (db: Db) => db.prepare('UPDATE products SET current_stock = current_stock + ?, sync_status = \'PENDING\', updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND (is_service_item IS NULL OR is_service_item = 0)');

export const updateInvoiceByInvoiceId = (db: Db) => db.prepare(`
        UPDATE invoices 
        SET is_held = 0, 
            invoice_type = 'RECALLED_HOLD',
            is_deleted = 1,
            sync_status = 'SYNCED', 
            updated_at = CURRENT_TIMESTAMP 
        WHERE invoice_id = ?
      `);

export const findInvoicesByInvoiceIdAndInvoiceTypeHold = (db: Db) => db.prepare(`SELECT * FROM invoices WHERE invoice_id = ? AND invoice_type = 'HOLD' AND is_held = 1`);

export const findInvoiceItemsByInvoiceIdProductIdAndQuantity = (db: Db) => db.prepare('SELECT product_id, quantity, is_service_item, combo_details FROM invoice_items WHERE invoice_id = ?');

export const updateInvoiceByInvoiceIdExpiredHold = (db: Db) => db.prepare(`
        UPDATE invoices 
        SET is_held = 0, 
            invoice_type = 'EXPIRED_HOLD', 
            is_deleted = 1,
            sync_status = 'SYNCED', 
            updated_at = CURRENT_TIMESTAMP 
        WHERE invoice_id = ?
      `);

export const findInvoicesByInvoiceType = (db: Db) => db.prepare(`
        SELECT invoice_id FROM invoices 
        WHERE tenant_id = ? 
          AND (invoice_type = 'HOLD' OR is_held = 1)
          AND ${holdExpiryInstant()} <= julianday('now')
      `);

export const updateInvoiceIsDeletedAndIsHeld = (db: Db) => db.prepare(`UPDATE invoices SET is_deleted = 1, is_held = 0 WHERE tenant_id = ? AND invoice_type IN ('EXPIRED_HOLD', 'RECALLED_HOLD') AND (is_deleted IS NULL OR is_deleted = 0)`);

export const findInvoicesByInvoiceIdSubtotalAndTaxTotal = (db: Db) => db.prepare('SELECT subtotal, tax_total, scrap_deduction, return_deduction, points_redeemed_discount FROM invoices WHERE invoice_id = ?');

export const updateInvoiceByInvoiceId2 = (db: Db) => db.prepare(`
      UPDATE invoices 
      SET discount_total = ?, discount_type = ?, discount_value = ?, grand_total = ?, sync_status = 'PENDING'
      WHERE invoice_id = ?
    `);

export const findOneInvoiceItemByInvoiceId = (db: Db) => db.prepare(`
        SELECT i.*, u.name as biller_name,
          st_biller.name as biller_staff_name,
          st_sales.name as sales_staff_name,
        st_sales.phone as sales_staff_phone,
          COALESCE((SELECT COUNT(*) FROM invoice_items ii WHERE ii.invoice_id = i.invoice_id), 0) as item_count
        FROM invoices i 
        LEFT JOIN users u ON i.user_id = u.user_id 
        LEFT JOIN staff st_biller ON i.biller_staff_id = st_biller.staff_id
        LEFT JOIN staff st_sales ON i.sales_staff_id = st_sales.staff_id
        WHERE (i.invoice_id = ? OR i.invoice_number = ?)
          AND (i.is_deleted IS NULL OR i.is_deleted = 0 OR i.is_deleted = '0' OR i.is_deleted = '0.0' OR i.is_deleted = 0.0)
        LIMIT 1
      `);

export const findInvoicesByConvertedFrom_ = (db: Db) => db.prepare(`
      SELECT COALESCE(SUM(MAX(0, COALESCE(grand_total, COALESCE(subtotal, 0) + COALESCE(tax_total, 0) - COALESCE(discount_total, 0) - COALESCE(points_redeemed_discount, 0) - COALESCE(scrap_deduction, 0) - COALESCE(return_deduction, 0)))), 0) as totalSales,
             COALESCE(SUM(MAX(0, COALESCE(subtotal, 0) + COALESCE(tax_total, 0) - COALESCE(discount_total, 0) - COALESCE(points_redeemed_discount, 0))), 0) as totalSalesBeforeDeductions,
             COUNT(*) as invoiceCount
      FROM invoices
      WHERE (tenant_id = ? OR tenant_id = 'global' OR tenant_id = 'unset' OR tenant_id IS NULL) 
        AND ${invoiceCreatedInRange()}
        AND ${counterSalePredicate()} AND ${countsInRevenue()}
        AND (is_deleted IS NULL OR is_deleted = 0 OR is_deleted = '0' OR is_deleted = '0.0' OR is_deleted = 0.0)
        AND (invoice_type NOT IN ('HOLD', 'EXPIRED_HOLD', 'RECALLED_HOLD'))
        AND (is_held IS NULL OR is_held = 0)
    `);

export const findInvoiceItemsByInvoiceId2 = (db: Db) => db.prepare(`
      SELECT ii.*,
             COALESCE(NULLIF(TRIM(ii.hsn_sac_code), ''), p.hsn_sac_code, '') AS hsn_sac_code,
             COALESCE(NULLIF(TRIM(ii.uom), ''), p.uom, 'PCS') AS uom,
             p.tax_rate_percent AS product_tax_rate_percent
      FROM invoice_items ii
      LEFT JOIN products p ON ii.product_id = p.product_id
      WHERE ii.invoice_id = ? ORDER BY ii.rowid ASC
    `);

export const findUsersByUserId = (db: Db) => db.prepare('SELECT role, permissions FROM users WHERE user_id = ?');

export const findInvoicesByInvoiceId2 = (db: Db) => db.prepare(`SELECT * FROM invoices WHERE invoice_id = ?`);

export const findInvoiceItemsByInvoiceIdProductIdAndQuantity2 = (db: Db) => db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?');

export const updateInvoiceByInvoiceId3 = (db: Db) => db.prepare(`
      UPDATE invoices SET
        subtotal = ?, tax_total = ?, discount_total = ?, discount_type = ?,
        discount_value = ?, grand_total = ?, payment_method = ?,
        received_amount = ?, actual_refund_paid = ?, balance_amount = ?, split_details = ?,
        customer_name = ?, customer_phone = ?, customer_gstin = ?, customer_state = ?, customer_address = ?,
        scrap_deduction = ?, scrap_invoice_number = ?, return_deduction = ?, return_invoice_number = ?,
        customer_id = ?, cgst_total = ?, sgst_total = ?, igst_total = ?, supply_type = ?,
        notes = ?, description = ?,
        points_earned = COALESCE(?, points_earned),
        points_redeemed = COALESCE(?, points_redeemed),
        points_redeemed_discount = COALESCE(?, points_redeemed_discount),
        previous_points_balance = COALESCE(?, previous_points_balance),
        remaining_points_balance = COALESCE(?, remaining_points_balance),
        created_at = COALESCE(?, created_at),
        sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP
      WHERE invoice_id = ?
    `);

export const deleteInvoiceItemByInvoiceId = (db: Db) => db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?');

export const insertInvoiceItem3 = (db: Db) => db.prepare(`
      INSERT INTO invoice_items (item_id, invoice_id, tenant_id, product_id, name, quantity, unit_price, tax_amount, total, pieces_sold, is_service_item, billing_type, uom,
        cgst_rate, sgst_rate, igst_rate, cgst_amount, sgst_amount, igst_amount, hsn_sac_code, supply_type, combo_id, combo_details)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

export const findProductsByProductIdIsServiceItem = (db: Db) => db.prepare('SELECT is_service_item FROM products WHERE product_id = ?');

export const updateProductCurrentStockCurrentStock3 = (db: Db) => db.prepare('UPDATE products SET current_stock = current_stock + ?, sync_status = \'PENDING\', updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND tenant_id=? AND COALESCE(is_service_item,0)=0');

export const updateInvoiceByInvoiceId4 = (db: Db) => db.prepare(`
      UPDATE invoices SET
        payment_method = ?,
        received_amount = ?,
        balance_amount = ?,
        split_details = ?,
        sync_status = 'PENDING',
        updated_at = CURRENT_TIMESTAMP
      WHERE invoice_id = ?
    `);

export const findInvoiceItemsByInvoiceId3 = (db: Db) => db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?');

export const findOneProductByProductId = (db: Db) => db.prepare(`
          SELECT * FROM products 
          WHERE tenant_id = ? 
            AND (product_id = ? OR name = ? OR name = ?) 
            AND is_deleted = 0
          ORDER BY (CASE WHEN product_id = ? THEN 1 WHEN name LIKE '%(GST)' THEN 2 ELSE 3 END) ASC
          LIMIT 1
        `);

export const findPurchaseBillItemsByProductIdAndBillType = (db: Db) => db.prepare(`
          SELECT pbi.item_id, pbi.quantity, pbi.purchase_price, pbi.selling_price, pbi.offer_price, pbi.tax_rate_percent
          FROM purchase_bill_items pbi
          JOIN purchase_bills pb ON pbi.purchase_bill_id = pb.purchase_bill_id
          WHERE pbi.product_id = ? 
            AND pb.bill_type = 'GST' 
            AND pb.tenant_id = ?
          ORDER BY pbi.created_at ASC
        `);

export const findInvoiceItemsByProductIdAndInvoiceType = (db: Db) => db.prepare(`
          SELECT COALESCE(SUM(ii.quantity), 0) as total_gst_sold
          FROM invoice_items ii
          JOIN invoices i ON ii.invoice_id = i.invoice_id
          WHERE ii.product_id = ? AND i.invoice_type = 'GST' AND ii.tenant_id = ? AND i.invoice_id != ?
        `);

export const findInvoicesByInvoiceIdInvoiceNumberAndInvoiceType = (db: Db) => db.prepare('SELECT invoice_number, invoice_type FROM invoices WHERE invoice_id = ?');

export const insertInvoice3 = (db: Db) => db.prepare(`
            INSERT INTO invoices (
              invoice_id, tenant_id, user_id, invoice_number, invoice_type,
              subtotal, tax_total, discount_total, discount_type, discount_value, grand_total,
              payment_method, split_details, received_amount, balance_amount,
              customer_id, customer_name, customer_phone, customer_gstin, customer_state, customer_address,
              biller_staff_id, sales_staff_id, notes, description,
              sync_status,
              converted_from_invoice_id, converted_from_invoice_number,
              cgst_total, sgst_total, igst_total, supply_type,
              points_redeemed, points_redeemed_discount,
              scrap_deduction, scrap_invoice_number, return_deduction, return_invoice_number,
              counts_in_revenue, bill_purpose, stock_applied, created_at
            )
            VALUES (?, ?, ?, ?, 'GST', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
          `);

export const insertInvoiceItem4 = (db: Db) => db.prepare(`
            INSERT INTO invoice_items (
              item_id, invoice_id, tenant_id, product_id, name, quantity, unit_price, tax_amount, total, is_service_item,
              source_item_id, bos_unit_price, bos_tax_amount, bos_total, qty_from_paper_stock,
              cgst_rate, sgst_rate, igst_rate,
              cgst_amount, sgst_amount, igst_amount, supply_type,
              hsn_sac_code, uom, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);

export const updateInvoiceConvertedToInvoiceIdAndConvertedToInvoiceNumber = (db: Db) => db.prepare(`
            UPDATE invoices SET
              converted_to_invoice_id = ?,
              converted_to_invoice_number = ?,
              sync_status = 'PENDING',
              updated_at = CURRENT_TIMESTAMP
            WHERE invoice_id = ?
          `);

export const findInvoiceItemsByInvoiceIdAndIsGstApplicable = (db: Db, invoiceIds?: readonly string[]) => db.prepare(`
      SELECT i.invoice_id,
             EXISTS(
               SELECT 1 FROM invoice_items ii
               LEFT JOIN products p ON ii.product_id = p.product_id
               WHERE ii.invoice_id = i.invoice_id
                 AND (
                   (p.product_id IS NOT NULL AND p.is_gst_applicable = 1)
                   OR EXISTS(
                     SELECT 1 FROM products pgst
                     WHERE pgst.tenant_id = i.tenant_id
                       AND pgst.is_deleted = 0
                       AND pgst.is_gst_applicable = 1
                       AND (
                         pgst.product_id = ii.product_id
                         OR pgst.name = REPLACE(REPLACE(REPLACE(COALESCE(p.name, ii.name), ' (GST)', ''), ' (EST)', ''), ' (Estimate)', '') || ' (GST)'
                         OR pgst.name = REPLACE(REPLACE(REPLACE(COALESCE(p.name, ii.name), ' (GST)', ''), ' (EST)', ''), ' (Estimate)', '')
                       )
                   )
                   OR EXISTS(
                     SELECT 1 FROM purchase_bill_items pbi
                     JOIN purchase_bills pb ON pbi.purchase_bill_id = pb.purchase_bill_id
                     WHERE (pbi.product_id = ii.product_id OR (p.product_id IS NOT NULL AND pbi.product_id = p.product_id))
                       AND pb.bill_type = 'GST'
                       AND pb.tenant_id = i.tenant_id
                   )
                   OR p.domain_attributes LIKE '%"gst_type":"PAPER"%'
                   OR p.domain_attributes LIKE '%"paper_mrp"%'
                   OR p.domain_attributes LIKE '%"paper_purchase_price"%'
                   OR p.domain_attributes LIKE '%"gst_purchase_price"%'
                   OR p.domain_attributes LIKE '%"paper_stock"%'
                   OR EXISTS(
                     SELECT 1 FROM combo_items ci
                     JOIN products cp ON ci.product_id = cp.product_id
                     WHERE (ci.combo_id = ii.combo_id OR ci.combo_id = ii.product_id)
                       AND cp.is_deleted = 0
                       AND (
                         cp.is_gst_applicable = 1
                         OR EXISTS(
                           SELECT 1 FROM products cpgst
                           WHERE cpgst.tenant_id = i.tenant_id
                             AND cpgst.is_deleted = 0
                             AND cpgst.is_gst_applicable = 1
                             AND (
                               cpgst.product_id = ci.product_id
                               OR cpgst.name = REPLACE(REPLACE(REPLACE(cp.name, ' (GST)', ''), ' (EST)', ''), ' (Estimate)', '') || ' (GST)'
                               OR cpgst.name = REPLACE(REPLACE(REPLACE(cp.name, ' (GST)', ''), ' (EST)', ''), ' (Estimate)', '')
                             )
                         )
                         OR EXISTS(
                           SELECT 1 FROM purchase_bill_items cpbi
                           JOIN purchase_bills cpb ON cpbi.purchase_bill_id = cpb.purchase_bill_id
                           WHERE cpbi.product_id = ci.product_id
                             AND cpb.bill_type = 'GST'
                             AND cpb.tenant_id = i.tenant_id
                         )
                         OR cp.domain_attributes LIKE '%"gst_type":"PAPER"%'
                         OR cp.domain_attributes LIKE '%"paper_mrp"%'
                         OR cp.domain_attributes LIKE '%"paper_purchase_price"%'
                         OR cp.domain_attributes LIKE '%"gst_purchase_price"%'
                         OR cp.domain_attributes LIKE '%"paper_stock"%'
                       )
                   )
                 )
             ) AS convertible
      FROM invoices i
      WHERE (i.tenant_id = ? OR i.tenant_id = 'global' OR ? = 'global') AND i.invoice_type = 'BILL_OF_SUPPLY' AND i.converted_to_invoice_id IS NULL AND (i.is_deleted IS NULL OR i.is_deleted = 0)
    ` + (invoiceIds === undefined ? '' : ' AND i.invoice_id IN (' + invoiceIds.map(() => '?').join(',') + ')'));

export const findInvoicesByInvoiceId3 = (db: Db) => db.prepare('SELECT * FROM invoices WHERE invoice_id = ?');

export const findInvoiceItemsByInvoiceIdProductIdAndQuantity3 = (db: Db) => db.prepare('SELECT product_id, quantity, qty_from_paper_stock FROM invoice_items WHERE invoice_id = ?');

export const updateProductCurrentStockCurrentStock4 = (db: Db) => db.prepare(`UPDATE products SET current_stock = current_stock + ?, sync_status = 'PENDING', updated_at = ${stockTimestampSql} WHERE product_id = ? AND tenant_id = ? AND COALESCE(is_service_item,0)=0`);

export const updateInvoiceItemIsDeleted = (db: Db) => db.prepare("UPDATE invoice_items SET is_deleted = 1, sync_status = 'PENDING' WHERE invoice_id = ?");

export const updateInvoiceConvertedToInvoiceIdAndConvertedToInvoiceNumber2 = (db: Db) => db.prepare(`
          UPDATE invoices SET
            converted_to_invoice_id = NULL,
            converted_to_invoice_number = NULL,
            sync_status = 'PENDING',
            updated_at = CURRENT_TIMESTAMP
          WHERE invoice_id = ?
        `);

export const updateInvoiceConvertedFromInvoiceIdAndConvertedFromInvoiceNumber = (db: Db) => db.prepare(`
          UPDATE invoices SET
            converted_from_invoice_id = NULL,
            converted_from_invoice_number = NULL,
            sync_status = 'PENDING',
            updated_at = CURRENT_TIMESTAMP
          WHERE invoice_id = ?
        `);

export const updateInvoiceIsDeletedAndDeletedAt = (db: Db) => db.prepare("UPDATE invoices SET is_deleted = 1, deleted_at = CURRENT_TIMESTAMP, sync_status = 'PENDING', updated_at = CURRENT_TIMESTAMP WHERE invoice_id = ?");


/** Filters of the invoice list / summary queries. */
export interface InvoiceListQuery {
  revenue_only?: boolean;
  showFilingB2b?: boolean;
  showFilingB2c?: boolean;
  activeTenantId: string;
  onlyUserInvoices: boolean;
  user_id?: string;
  search?: string;
  payment_method?: string;
  invoice_type?: string;
  tax_rate_percent?: string;
  accounting_view?: string;
  invoice_id?: string;
  limit?: number;
  offset?: number;
  dateRange: { startUtc: string; endUtc: string } | null;
}

/** Invoice list query (sales history). `dateRange` is the store-day range in UTC, already resolved. */
export function getInvoicesStatement(db: Db, args: InvoiceListQuery) {
    const { activeTenantId, onlyUserInvoices, user_id, search, payment_method, invoice_type, tax_rate_percent, accounting_view, invoice_id, limit, offset, dateRange } = args;
    let query = `
      SELECT i.*, u.name as biller_name,
        st_biller.name as biller_staff_name,
        st_sales.name as sales_staff_name,
        st_sales.phone as sales_staff_phone,
        COALESCE((SELECT COUNT(*) FROM invoice_items ii WHERE ii.invoice_id = i.invoice_id), 0) as item_count
      FROM invoices i 
      LEFT JOIN users u ON i.user_id = u.user_id 
      LEFT JOIN staff st_biller ON i.biller_staff_id = st_biller.staff_id
      LEFT JOIN staff st_sales ON i.sales_staff_id = st_sales.staff_id
      WHERE (i.tenant_id = ? OR i.tenant_id = 'global' OR i.tenant_id = 'unset' OR i.tenant_id IS NULL) 
        AND (i.is_deleted IS NULL OR i.is_deleted = 0 OR i.is_deleted = '0' OR i.is_deleted = '0.0' OR i.is_deleted = 0.0)
        AND (i.invoice_type NOT IN ('HOLD', 'EXPIRED_HOLD', 'RECALLED_HOLD'))
        AND (i.is_held IS NULL OR i.is_held = 0)
    `;
    const params: unknown[] = [activeTenantId];

    // Only filter by user_id if explicitly requested (e.g. only_user_invoices flag)
    if (onlyUserInvoices && user_id) {
      query += ' AND i.user_id = ?';
      params.push(user_id);
    }

    // Accounting View filter:
    // - TAX_FILING: Official GST invoices meant for government/tax filing (both direct GST and BoS-converted GST copies)
    // - ALL: Complete unfiltered ledger (both original counter sales and GST filing copies)
    // - REAL_SALES: Bill of Supply (BOS) counter sales only. Strictly excludes GST (B2C and B2B) bills!
    if (invoice_id) {
      // If directly looking up an invoice by ID, do not restrict by accounting view
    } else if (accounting_view === 'TAX_FILING') {
      query += " AND i.invoice_type = 'GST'";
    } else if (accounting_view === 'REAL_SALES') {
      query += " AND i.invoice_type = 'BILL_OF_SUPPLY'";
    } else if (accounting_view === 'ALL') {
      // Do not filter out conversion copies for the full ledger. When a product-level
      // tax rate filter is active, the synthetic GST copies are excluded so the list
      // matches the de-duplicated summary and product totals.
      if (tax_rate_percent !== undefined && tax_rate_percent !== '' && tax_rate_percent !== 'all') {
        query += ` AND ${counterSalePredicate('i')}`;
      }
    } else {
      // Default to REAL_SALES: Show genuine counter transactions
      query += ` AND ${counterSalePredicate('i')}`;
    }

    if (search) {
      query += ' AND (i.invoice_id = ? OR i.invoice_number LIKE ? OR i.customer_name LIKE ? OR i.customer_phone LIKE ? OR i.description LIKE ? OR i.notes LIKE ?)';
      params.push(search, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (payment_method) {
      const pmUpper = payment_method.toUpperCase();
      if (['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'BANK', 'CHEQUE', 'CREDIT'].includes(pmUpper)) {
        const jsonKey = (pmUpper === 'BANK_TRANSFER' || pmUpper === 'BANK') ? 'bank_transfer' : pmUpper.toLowerCase();
        if (jsonKey === 'bank_transfer') {
          query += ` AND (UPPER(i.payment_method) IN ('BANK_TRANSFER', 'BANK') OR (UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND (CAST(json_extract(i.split_details, '$.bank_transfer') AS REAL) > 0 OR CAST(json_extract(i.split_details, '$.bank') AS REAL) > 0)))`;
        } else {
          query += ` AND (UPPER(i.payment_method) = ? OR (UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND CAST(json_extract(i.split_details, '$.${jsonKey}') AS REAL) > 0))`;
          params.push(pmUpper);
        }
      } else {
        query += ' AND UPPER(i.payment_method) = ?';
        params.push(pmUpper);
      }
    }

    if (args.revenue_only) query += ` AND ${countsInRevenue('i')} AND ${counterSalePredicate('i')}`;
    if (invoice_type === 'FILING_ONLY') {
      query += " AND i.bill_purpose = 'FILING_ONLY'";
    } else if (invoice_type === 'GST_B2B') {
      query += " AND i.invoice_type = 'GST' AND i.customer_gstin IS NOT NULL AND i.customer_gstin != ''";
      if (args.showFilingB2b === false) query += " AND i.bill_purpose != 'FILING_ONLY'";
    } else if (invoice_type === 'CONVERTED_GST') {
      query += " AND i.invoice_type = 'GST' AND i.converted_from_invoice_id IS NOT NULL AND i.converted_from_invoice_id != ''";
    } else if (invoice_type === 'GST_B2C') {
      query += " AND i.invoice_type = 'GST' AND (i.customer_gstin IS NULL OR i.customer_gstin = '')";
      if (args.showFilingB2c === false) query += " AND i.bill_purpose != 'FILING_ONLY'";
    } else if (invoice_type === 'BILL_OF_SUPPLY') {
      query += " AND i.invoice_type = 'BILL_OF_SUPPLY'";
    } else if (invoice_type === 'GST') {
      query += " AND i.invoice_type = 'GST'";
    }

    if (tax_rate_percent !== undefined && tax_rate_percent !== '') {
      const targetRate = parseFloat(tax_rate_percent);
      if (!isNaN(targetRate)) {
        query += ` AND EXISTS (
          SELECT 1 FROM invoice_items ii
          WHERE ii.invoice_id = i.invoice_id
            AND (
              ROUND(COALESCE(ii.cgst_rate, 0) + COALESCE(ii.sgst_rate, 0) + COALESCE(ii.igst_rate, 0)) = ?
              OR (ii.total > 0 AND ROUND((ii.tax_amount / ii.total) * 100.0) = ?)
              OR (
                (ii.combo_id IS NOT NULL OR ii.combo_details IS NOT NULL)
                AND EXISTS (
                  SELECT 1 FROM combo_items ci
                  JOIN products cp ON ci.product_id = cp.product_id
                  WHERE (ci.combo_id = ii.combo_id OR ci.combo_id = ii.product_id)
                    AND ROUND(COALESCE(cp.tax_rate_percent, 0)) = ?
                )
              )
            )
        )`;
        params.push(targetRate, targetRate, targetRate);
      }
    }

    if (dateRange) {
      const { startUtc, endUtc } = dateRange;

      // Compare UTC instants, including legacy space-separated timestamps.
      query += ` AND ${invoiceCreatedInRange('i')}`;
      params.push(startUtc, endUtc);
    }

    query += ' ORDER BY julianday(i.created_at) DESC, i.invoice_id ASC';

    if (limit) {
      query += ' LIMIT ?';
      params.push(limit);
    }
    if (offset) {
      query += ' OFFSET ?';
      params.push(offset);
    }

    return { statement: db.prepare(query), params };
}

/** Invoice summary totals with the list's filters. `dateRange` is the store-day range in UTC, already resolved. */
export function getInvoicesSummaryStatement(db: Db, args: InvoiceListQuery) {
    const { activeTenantId, onlyUserInvoices, user_id, search, payment_method, invoice_type, tax_rate_percent, accounting_view, dateRange } = args;
    // Determine the split_details JSON key for the active payment method filter
    const pmUpper = payment_method?.toUpperCase();
    const splitJsonKey = pmUpper && ['CASH','UPI','CARD','BANK_TRANSFER','BANK','CHEQUE','CREDIT'].includes(pmUpper)
      ? ((pmUpper === 'BANK_TRANSFER' || pmUpper === 'BANK') ? 'bank_transfer' : pmUpper.toLowerCase())
      : null;
    const splitKeyExpr = splitJsonKey === 'bank_transfer'
      ? `COALESCE(CAST(json_extract(i.split_details, '$.bank_transfer') AS REAL), CAST(json_extract(i.split_details, '$.bank') AS REAL), 0)`
      : `COALESCE(CAST(json_extract(i.split_details, '$.${splitJsonKey || 'cash'}') AS REAL), 0)`;

    const isTaxFiling = accounting_view === 'TAX_FILING' || invoice_type === 'CONVERTED_GST';
    const isBosOnly = accounting_view === 'REAL_SALES';

    let query = isTaxFiling ? `
      SELECT 
        COALESCE(SUM(
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.grand_total, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0) - COALESCE(i.scrap_deduction, 0) - COALESCE(i.return_deduction, 0)))
          END
        ), 0) as totalSales,
        COALESCE(SUM(
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0))
          END
        ), 0) as totalSalesBeforeDeductions,
        COUNT(1) as totalInvoices,
        COALESCE(SUM(i.tax_total), 0) as totalTax,
        COALESCE(SUM(i.discount_total), 0) as totalDiscount,
        COALESCE(SUM(i.scrap_deduction), 0) as totalScrap,
        COALESCE(SUM(i.return_deduction), 0) as totalReturn
      FROM invoices i 
      WHERE (i.tenant_id = ? OR i.tenant_id = 'global' OR i.tenant_id = 'unset' OR i.tenant_id IS NULL) 
        AND (i.is_deleted IS NULL OR i.is_deleted = 0 OR i.is_deleted = '0' OR i.is_deleted = '0.0' OR i.is_deleted = 0.0)
        AND (i.invoice_type = 'GST')
        AND (i.is_held IS NULL OR i.is_held = 0)
    ` : isBosOnly ? `
      SELECT 
        COALESCE(SUM(
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.grand_total, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0) - COALESCE(i.scrap_deduction, 0) - COALESCE(i.return_deduction, 0)))
          END
        ), 0) as totalSales,
        COALESCE(SUM(
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0))
          END
        ), 0) as totalSalesBeforeDeductions,
        COUNT(1) as totalInvoices,
        COALESCE(SUM(i.tax_total), 0) as totalTax,
        COALESCE(SUM(i.discount_total), 0) as totalDiscount,
        COALESCE(SUM(i.scrap_deduction), 0) as totalScrap,
        COALESCE(SUM(i.return_deduction), 0) as totalReturn
      FROM invoices i 
      WHERE (i.tenant_id = ? OR i.tenant_id = 'global' OR i.tenant_id = 'unset' OR i.tenant_id IS NULL) 
        AND (i.is_deleted IS NULL OR i.is_deleted = 0 OR i.is_deleted = '0' OR i.is_deleted = '0.0' OR i.is_deleted = 0.0)
        AND (i.invoice_type = 'BILL_OF_SUPPLY')
        AND (i.is_held IS NULL OR i.is_held = 0)
    ` : `
      SELECT 
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.grand_total, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0) - COALESCE(i.scrap_deduction, 0) - COALESCE(i.return_deduction, 0)))
          END
        ELSE 0 END), 0) as totalSales,
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN
          CASE
            WHEN UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND i.split_details IS NOT NULL AND ${splitJsonKey ? `'${splitJsonKey}' IS NOT NULL` : `1=0`}
              THEN ${splitKeyExpr}
            ELSE MAX(0, COALESCE(i.subtotal, 0) + COALESCE(i.tax_total, 0) - COALESCE(i.discount_total, 0) - COALESCE(i.points_redeemed_discount, 0))
          END
        ELSE 0 END), 0) as totalSalesBeforeDeductions,
        COUNT(CASE WHEN ${counterSalePredicate('i')} THEN 1 END) as totalInvoices,
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN i.tax_total ELSE 0 END), 0) as totalTax,
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN i.discount_total ELSE 0 END), 0) as totalDiscount,
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN i.scrap_deduction ELSE 0 END), 0) as totalScrap,
        COALESCE(SUM(CASE WHEN ${counterSalePredicate('i')} THEN i.return_deduction ELSE 0 END), 0) as totalReturn
      FROM invoices i 
      WHERE (i.tenant_id = ? OR i.tenant_id = 'global' OR i.tenant_id = 'unset' OR i.tenant_id IS NULL) 
        AND (i.is_deleted IS NULL OR i.is_deleted = 0 OR i.is_deleted = '0' OR i.is_deleted = '0.0' OR i.is_deleted = 0.0)
        AND (i.invoice_type NOT IN ('HOLD', 'EXPIRED_HOLD', 'RECALLED_HOLD'))
        AND (i.is_held IS NULL OR i.is_held = 0)
    `;
    const params: unknown[] = [activeTenantId];

    if (onlyUserInvoices && user_id) {
      query += ' AND i.user_id = ?';
      params.push(user_id);
    }

    if (search) {
      query += ' AND (i.invoice_number LIKE ? OR i.customer_name LIKE ? OR i.customer_phone LIKE ? OR i.description LIKE ? OR i.notes LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (payment_method) {
      const pmUpper = payment_method.toUpperCase();
      if (['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'BANK', 'CHEQUE', 'CREDIT'].includes(pmUpper)) {
        const jsonKey = (pmUpper === 'BANK_TRANSFER' || pmUpper === 'BANK') ? 'bank_transfer' : pmUpper.toLowerCase();
        if (jsonKey === 'bank_transfer') {
          query += ` AND (UPPER(i.payment_method) IN ('BANK_TRANSFER', 'BANK') OR (UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND (CAST(json_extract(i.split_details, '$.bank_transfer') AS REAL) > 0 OR CAST(json_extract(i.split_details, '$.bank') AS REAL) > 0)))`;
        } else {
          query += ` AND (UPPER(i.payment_method) = ? OR (UPPER(i.payment_method) IN ('SPLIT', 'CREDIT') AND CAST(json_extract(i.split_details, '$.${jsonKey}') AS REAL) > 0))`;
          params.push(pmUpper);
        }
      } else {
        query += ' AND UPPER(i.payment_method) = ?';
        params.push(pmUpper);
      }
    }

    if (args.revenue_only) query += ` AND ${countsInRevenue('i')} AND ${counterSalePredicate('i')}`;
    if (invoice_type === 'FILING_ONLY') {
      query += " AND i.bill_purpose = 'FILING_ONLY'";
    } else if (invoice_type === 'GST_B2B') {
      query += " AND i.invoice_type = 'GST' AND i.customer_gstin IS NOT NULL AND i.customer_gstin != ''";
      if (args.showFilingB2b === false) query += " AND i.bill_purpose != 'FILING_ONLY'";
    } else if (invoice_type === 'CONVERTED_GST') {
      query += " AND i.invoice_type = 'GST' AND i.converted_from_invoice_id IS NOT NULL AND i.converted_from_invoice_id != ''";
    } else if (invoice_type === 'GST_B2C') {
      query += " AND i.invoice_type = 'GST' AND (i.customer_gstin IS NULL OR i.customer_gstin = '')";
      if (args.showFilingB2c === false) query += " AND i.bill_purpose != 'FILING_ONLY'";
    } else if (invoice_type === 'BILL_OF_SUPPLY') {
      query += " AND i.invoice_type = 'BILL_OF_SUPPLY'";
    } else if (invoice_type === 'GST') {
      query += " AND i.invoice_type = 'GST'";
    }

    if (tax_rate_percent !== undefined && tax_rate_percent !== '') {
      const targetRate = parseFloat(tax_rate_percent);
      if (!isNaN(targetRate)) {
        query += ` AND EXISTS (
          SELECT 1 FROM invoice_items ii
          WHERE ii.invoice_id = i.invoice_id
            AND (
              ROUND(COALESCE(ii.cgst_rate, 0) + COALESCE(ii.sgst_rate, 0) + COALESCE(ii.igst_rate, 0)) = ?
              OR (ii.total > 0 AND ROUND((ii.tax_amount / ii.total) * 100.0) = ?)
              OR (
                (ii.combo_id IS NOT NULL OR ii.combo_details IS NOT NULL)
                AND EXISTS (
                  SELECT 1 FROM combo_items ci
                  JOIN products cp ON ci.product_id = cp.product_id
                  WHERE (ci.combo_id = ii.combo_id OR ci.combo_id = ii.product_id)
                    AND ROUND(COALESCE(cp.tax_rate_percent, 0)) = ?
                )
              )
            )
        )`;
        params.push(targetRate, targetRate, targetRate);
      }
    }

    if (dateRange) {
      const { startUtc, endUtc } = dateRange;

      // Compare UTC instants, including legacy space-separated timestamps.
      query += ` AND ${invoiceCreatedInRange('i')}`;
      params.push(startUtc, endUtc);
    }

    // Revenue figures count only revenue bills; `listedStatement` counts every bill the list shows (filing-only too).
    const statement = (invoice_type === 'FILING_ONLY' || invoice_type === 'CONVERTED_GST') ? db.prepare(query) : db.prepare(`${query} AND ${countsInRevenue('i')}`);
    return { statement, listedStatement: db.prepare(query), params };
}

export const updateInvoiceCreatedAt = (db: Db) => db.prepare(`
  UPDATE invoices
  SET created_at = ?,
      sync_status = 'PENDING',
      updated_at = CURRENT_TIMESTAMP
  WHERE invoice_id = ?
`);

export const updateInvoiceItemsCreatedAt = (db: Db) => db.prepare(`
  UPDATE invoice_items
  SET created_at = ?,
      sync_status = 'PENDING'
  WHERE invoice_id = ?
`);
