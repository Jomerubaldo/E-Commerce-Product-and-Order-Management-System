import { analyticsPool } from "../config/analyticsDb.js";

const toNumber = (value) => Number(value ?? 0);

const normalizeSummary = (row = {}) => ({
  totalOrders: toNumber(row.totalOrders),
  grossSales: toNumber(row.grossSales),
  deliveredOrders: toNumber(row.deliveredOrders),
  deliveredRevenue: toNumber(row.deliveredRevenue),
  uniqueCustomers: toNumber(row.uniqueCustomers),
});

/**
 * Advanced SQL demo data.
 *
 * Every query below uses a real database object from the migration:
 * - views (vw_*)
 * - a stored procedure (sp_sales_summary)
 * - a function (fn_shipping_fee)
 * - subqueries (top customers and products never ordered)
 * - the order_status_logs audit table written by triggers
 */
export const getDatabaseInsights = async ({ days = 30 } = {}) => {
  const safeDays = Math.min(Math.max(Number(days) || 30, 1), 365);
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const connection = await analyticsPool.getConnection();

  try {
    // Stored procedure: single result set.
    const [summaryRows] = await connection.query(
      "CALL sp_sales_summary(?)",
      [safeDays],
    );
    const summary = normalizeSummary(summaryRows?.[0]);

    // View: product revenue ranking.
    const topProducts = (
      await connection.query(
        `SELECT variantId, sku, productName, unitsSold, revenue
         FROM vw_product_sales
         ORDER BY revenue DESC, unitsSold DESC
         LIMIT 5`,
      )
    ).map((row) => ({
      ...row,
      unitsSold: toNumber(row.unitsSold),
      revenue: toNumber(row.revenue),
    }));

    // Subquery: customers whose delivered spend is above the average.
    const topCustomers = (
      await connection.query(
        `SELECT userId, name, email, totalOrders, deliveredOrders, deliveredSpend
         FROM vw_customer_order_stats
         WHERE deliveredSpend > (
           SELECT AVG(deliveredSpend) FROM vw_customer_order_stats
         )
         ORDER BY deliveredSpend DESC
         LIMIT 5`,
      )
    ).map((row) => ({
      ...row,
      totalOrders: toNumber(row.totalOrders),
      deliveredOrders: toNumber(row.deliveredOrders),
      deliveredSpend: toNumber(row.deliveredSpend),
    }));

    // Subquery inside a view: active products never ordered.
    const inactiveProducts = (
      await connection.query(
        `SELECT id, name, slug, status
         FROM vw_inactive_products
         ORDER BY name ASC
         LIMIT 5`,
      )
    ).map((row) => ({ ...row, id: toNumber(row.id) }));

    // View: low-stock variants.
    const lowStock = (
      await connection.query(
        `SELECT variantId, sku, size, color, stock, productName
         FROM vw_low_stock
         LIMIT 5`,
      )
    ).map((row) => ({ ...row, variantId: toNumber(row.variantId), stock: toNumber(row.stock) }));

    // View: daily sales, newest first.
    const dailySales = (
      await connection.query(
        `SELECT saleDate, orderCount, grossSales
         FROM vw_sales_daily
         WHERE saleDate >= ?
         ORDER BY saleDate DESC
         LIMIT 14`,
        [since],
      )
    ).map((row) => ({
      saleDate: row.saleDate,
      orderCount: toNumber(row.orderCount),
      grossSales: toNumber(row.grossSales),
    }));

    // Trigger evidence: audit rows written automatically by the database.
    const statusHistory = (
      await connection.query(
        `SELECT id, orderId, orderNumber, fromStatus, toStatus,
                changedAt, changedByName
         FROM vw_status_history
         ORDER BY changedAt DESC
         LIMIT 10`,
      )
    ).map((row) => ({ ...row, id: toNumber(row.id), orderId: toNumber(row.orderId) }));

    // View + function: check that stored totals match the database rule.
    const [financialRow] = await connection.query(
      `SELECT COUNT(*) AS totalOrders,
              COALESCE(SUM(isConsistent), 0) AS consistentOrders
       FROM vw_order_financials`,
    );
    const financialCheck = {
      totalOrders: toNumber(financialRow?.totalOrders),
      consistentOrders: toNumber(financialRow?.consistentOrders),
      inconsistentOrders:
        toNumber(financialRow?.totalOrders) -
        toNumber(financialRow?.consistentOrders),
    };

    // Function: show the threshold rule directly.
    const [functionRow] = await connection.query(
      `SELECT fn_shipping_fee(1000) AS underThreshold,
              fn_shipping_fee(1500) AS atThreshold,
              fn_shipping_fee(2000) AS aboveThreshold`,
    );
    const functionDemo = {
      underThreshold: toNumber(functionRow?.underThreshold),
      atThreshold: toNumber(functionRow?.atThreshold),
      aboveThreshold: toNumber(functionRow?.aboveThreshold),
    };

    return {
      periodDays: safeDays,
      summary,
      topProducts,
      topCustomers,
      inactiveProducts,
      lowStock,
      dailySales,
      statusHistory,
      financialCheck,
      functionDemo,
    };
  } finally {
    connection.release();
  }
};
