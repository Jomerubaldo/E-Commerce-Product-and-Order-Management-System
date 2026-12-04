# Advanced SQL Features

This document lists every advanced SQL object added to the JCM Store database,
what it does, where the application uses it, and how to demonstrate it.

The objects live in the Prisma migrations:

- [`20261204052132_advanced_sql_features`](../server/prisma/migrations/20261204052132_advanced_sql_features/migration.sql)
- [`20261204052439_report_views`](../server/prisma/migrations/20261204052439_report_views/migration.sql)

---

## 1. Object inventory

| Object | Type | Used by |
| --- | --- | --- |
| `fn_shipping_fee` | Deterministic function | Checkout, `vw_order_financials`, Database Insights |
| `vw_sales_daily` | View | Database Insights |
| `vw_product_sales` | View | Database Insights |
| `vw_customer_order_stats` | View | Database Insights |
| `vw_low_stock` | View | Database Insights |
| `vw_order_financials` | View | Database Insights financial check |
| `vw_status_history` | View | Database Insights audit trail |
| `vw_inactive_products` | View with `NOT EXISTS` | Database Insights |
| `sp_sales_summary` | Stored procedure | Database Insights summary cards |
| `trg_orders_status_insert` | Trigger | Every new order |
| `trg_orders_status_update` | Trigger | Every order status change |
| `order_status_logs` | Audit table | Trigger target and admin order dialog |

---

## 2. Database function: `fn_shipping_fee`

### Definition

```sql
CREATE FUNCTION `fn_shipping_fee`(p_subtotal DECIMAL(10, 2))
RETURNS DECIMAL(10, 2)
DETERMINISTIC
RETURN IF(p_subtotal >= 1500.00, 0.00, 100.00);
```

### What it does

It owns the shipping rule in one place:

- Subtotal **below ₱1,500** → ₱100 shipping fee.
- Subtotal **at or above ₱1,500** → free shipping.

### Where it is used

Checkout calls it inside the same transaction that creates the order:

```js
// server/src/services/orderService.js
const [feeRow] = await tx.$queryRaw`SELECT fn_shipping_fee(${subtotal}) AS fee`;
const fee = Number(feeRow.fee);
const totalAmount = subtotal + fee;
```

The `vw_order_financials` view also calls it to check that every stored order
matches the rule. This gives the application and the database a single source of
truth for shipping.

### Demo

```sql
SELECT fn_shipping_fee(1000) AS below_threshold,
       fn_shipping_fee(1500) AS at_threshold,
       fn_shipping_fee(2000) AS above_threshold;
```

Expected:

| below_threshold | at_threshold | above_threshold |
| --- | --- | --- |
| 100.00 | 0.00 | 0.00 |

---

## 3. Views

Views are used for two reasons:

1. **Reusable reporting logic** — the same joins and filters are written once.
2. **Least privilege** — the `jcm_report` account gets `SELECT` on the views but
   no access to the underlying base tables.

### 3.1 `vw_sales_daily`

```sql
SELECT DATE(createdAt) AS saleDate,
       COUNT(*) AS orderCount,
       SUM(totalAmount) AS grossSales
FROM orders
WHERE status <> 'CANCELLED'
GROUP BY DATE(createdAt);
```

Daily order count and gross sales, excluding cancelled orders.

### 3.2 `vw_product_sales`

```sql
SELECT oi.variantId, oi.sku, oi.productName,
       SUM(oi.quantity) AS unitsSold,
       SUM(oi.lineTotal) AS revenue
FROM order_items oi
INNER JOIN orders o ON o.id = oi.orderId
WHERE o.status <> 'CANCELLED'
GROUP BY oi.variantId, oi.sku, oi.productName;
```

Units sold and revenue per variant. The admin page ranks the top five.

### 3.3 `vw_customer_order_stats`

```sql
SELECT u.id AS userId, u.name, u.email,
       COUNT(o.id) AS totalOrders,
       COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
       COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN o.totalAmount ELSE 0 END), 0) AS deliveredSpend
FROM users u
LEFT JOIN orders o ON o.userId = u.id
WHERE u.role = 'CUSTOMER'
GROUP BY u.id, u.name, u.email;
```

Order count and delivered spend per customer. A `LEFT JOIN` keeps customers with
zero orders.

### 3.4 `vw_low_stock`

```sql
SELECT pv.id AS variantId, pv.sku, pv.size, pv.color, pv.stock, p.name AS productName
FROM product_variants pv
INNER JOIN products p ON p.id = pv.productId
WHERE pv.stock <= 5
ORDER BY pv.stock ASC;
```

Low-stock variants for the admin insight cards.

### 3.5 `vw_order_financials`

```sql
SELECT o.id AS orderId, o.orderNumber, o.status,
       o.subtotal, o.shippingFee,
       fn_shipping_fee(o.subtotal) AS expectedShippingFee,
       o.totalAmount,
       (o.subtotal + o.shippingFee) AS expectedTotal,
       CASE
         WHEN o.shippingFee = fn_shipping_fee(o.subtotal)
          AND o.totalAmount = (o.subtotal + o.shippingFee)
         THEN 1 ELSE 0
       END AS isConsistent
FROM orders o;
```

A self-checking view: it compares stored order totals against the function rule.
The admin page shows `consistentOrders / totalOrders`.

### 3.6 `vw_status_history`

```sql
SELECT osl.id, osl.orderId, o.orderNumber,
       osl.fromStatus, osl.toStatus, osl.changedAt,
       u.name AS changedByName
FROM order_status_logs osl
INNER JOIN orders o ON o.id = osl.orderId
LEFT JOIN users u ON u.id = osl.changedBy;
```

Resolves the audit actor name for the audit trail table.

### 3.7 `vw_inactive_products`

```sql
SELECT p.id, p.name, p.slug, p.status
FROM products p
WHERE p.status = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1
    FROM product_variants pv
    INNER JOIN order_items oi ON oi.variantId = pv.id
    WHERE pv.productId = p.id
  );
```

Active products that have never been ordered. This is a **correlated `NOT EXISTS`
subquery** inside a view.

### Demo

```sql
SELECT * FROM vw_sales_daily ORDER BY saleDate DESC LIMIT 5;
SELECT * FROM vw_product_sales ORDER BY revenue DESC LIMIT 5;
SELECT * FROM vw_customer_order_stats ORDER BY deliveredSpend DESC LIMIT 5;
SELECT * FROM vw_low_stock LIMIT 5;
SELECT COUNT(*) AS total, SUM(isConsistent) AS consistent FROM vw_order_financials;
SELECT * FROM vw_status_history ORDER BY changedAt DESC LIMIT 5;
SELECT * FROM vw_inactive_products LIMIT 5;
```

---

## 4. Subqueries

Two subquery patterns are part of the production reporting path.

### 4.1 Scalar subquery with `AVG`

The Database Insights endpoint finds customers whose delivered spend is above
the average delivered spend:

```sql
SELECT userId, name, email, totalOrders, deliveredOrders, deliveredSpend
FROM vw_customer_order_stats
WHERE deliveredSpend > (
  SELECT AVG(deliveredSpend) FROM vw_customer_order_stats
)
ORDER BY deliveredSpend DESC
LIMIT 5;
```

The inner query returns one value, so it can be used directly in the `WHERE`
comparison.

### 4.2 Correlated `NOT EXISTS`

The `vw_inactive_products` view uses `NOT EXISTS` to find products with no order
lines:

```sql
SELECT p.id, p.name
FROM products p
WHERE NOT EXISTS (
  SELECT 1
  FROM product_variants pv
  INNER JOIN order_items oi ON oi.variantId = pv.id
  WHERE pv.productId = p.id
);
```

`NOT EXISTS` is safer than `NOT IN` when the subquery could contain `NULL`
values.

---

## 5. Stored procedure: `sp_sales_summary`

### Definition

```sql
CREATE PROCEDURE `sp_sales_summary`(IN p_days INT)
SELECT
  COUNT(*) AS totalOrders,
  COALESCE(SUM(CASE WHEN status <> 'CANCELLED' THEN totalAmount ELSE 0 END), 0) AS grossSales,
  COALESCE(SUM(CASE WHEN status = 'DELIVERED' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
  COALESCE(SUM(CASE WHEN status = 'DELIVERED' THEN totalAmount ELSE 0 END), 0) AS deliveredRevenue,
  COUNT(DISTINCT userId) AS uniqueCustomers
FROM orders
WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL p_days DAY);
```

### What it does

Returns one summary row for the selected period: total orders, gross sales,
delivered orders, delivered revenue, and unique customers. The parameter is the
number of days, so the caller does not build SQL strings.

### Why a separate MariaDB pool?

Prisma's prepared-statement protocol does not support MySQL `CALL` statements.
`server/src/config/analyticsDb.js` therefore opens a small dedicated pool using
the `mariadb` driver, which supports the text protocol. Prisma remains the main
data-access layer; this pool is only for the analytics procedure.

### Demo

```sql
CALL sp_sales_summary(30);
CALL sp_sales_summary(90);
```

---

## 6. Triggers and audit trail

### 6.1 Insert trigger

```sql
CREATE TRIGGER `trg_orders_status_insert`
AFTER INSERT ON `orders`
FOR EACH ROW
INSERT INTO `order_status_logs` (`orderId`, `fromStatus`, `toStatus`, `changedBy`, `changedAt`)
VALUES (NEW.`id`, NULL, NEW.`status`, NEW.`userId`, NOW(3));
```

Every new order gets its first audit row automatically. `fromStatus` is `NULL`
because there was no previous state.

### 6.2 Update trigger

```sql
CREATE TRIGGER `trg_orders_status_update`
AFTER UPDATE ON `orders`
FOR EACH ROW
INSERT INTO `order_status_logs` (`orderId`, `fromStatus`, `toStatus`, `changedBy`, `changedAt`)
SELECT NEW.`id`, OLD.`status`, NEW.`status`, @app_actor_id, NOW(3)
FROM DUAL
WHERE OLD.`status` <> NEW.`status`;
```

The trigger fires only when the status actually changes. The application sets
`@app_actor_id` inside the same transaction:

```js
// server/src/services/orderService.js
await tx.$executeRaw`SET @app_actor_id = ${Number(actorId)}`;
const updatedOrder = await tx.order.update({ where: { id }, data: { status }, include: orderInclude });
await tx.$executeRaw`SET @app_actor_id = NULL`;
```

This is why the audit row can say **who** changed the status, not just when.

### 6.3 Audit table

`order_status_logs` stores `fromStatus`, `toStatus`, `changedBy`, and
`changedAt`. The runtime account `jcm_app` has `SELECT, INSERT` on this table
and **no `UPDATE` or `DELETE`**, so the application cannot rewrite history. The
`REVOKE` demo in `setupDatabaseSecurity.js` enforces that.

### Demo

1. Open an order in **Admin → Orders**.
2. Change the status, e.g. `PENDING → CONFIRMED`.
3. The dialog shows a new **Status history** row with the actor and timestamp.
4. Open **Admin → Database insights** to see the same row in the audit table.

---

## 7. Integration points

| Feature | File |
| --- | --- |
| Checkout calls `fn_shipping_fee` | `server/src/services/orderService.js` |
| Status triggers receive the actor id | `server/src/services/orderService.js` |
| Analytics pool for `CALL` | `server/src/config/analyticsDb.js` |
| Insights queries (views, procedure, subqueries) | `server/src/services/advancedSqlService.js` |
| Admin-only endpoint | `server/src/controllers/advancedSqlController.js` |
| API route | `server/src/routes/reportRoutes.js` (`GET /api/reports/database-insights`) |
| Admin page | `client/src/pages/admin/DatabaseInsights.jsx` |
| Order history UI | `client/src/pages/admin/Orders.jsx` |

---

## 8. One-minute verification

```bash
cd server

# 1. Show the objects
mysql -u root -p E-Commerce-System -e "
  SHOW FUNCTION STATUS WHERE Db = 'E-Commerce-System';
  SHOW PROCEDURE STATUS WHERE Db = 'E-Commerce-System';
  SHOW TRIGGERS;
  SELECT TABLE_NAME FROM information_schema.VIEWS
   WHERE TABLE_SCHEMA = 'E-Commerce-System';"

# 2. Exercise the function and procedure
mysql -u root -p E-Commerce-System -e "
  SELECT fn_shipping_fee(1499), fn_shipping_fee(1500);
  CALL sp_sales_summary(30);"

# 3. Run the application-level checks
npm run db:verify-security
```

Expected security result: **8/8 security checks passed.**
