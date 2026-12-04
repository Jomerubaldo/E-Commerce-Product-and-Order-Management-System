# Professor Demo — Talk Track

A 12–15 minute walkthrough of the database work. The goal is to show that the
advanced features are **used by the real system**, not bolted on for the demo.

---

## 0. Before the demo

Run these once, in order:

```bash
cd server

# 1. Create the least-privilege accounts (first run creates users + migrator)
npm run db:security

# 2. Apply all migrations (including the advanced SQL objects)
npx prisma migrate deploy      # or: npx prisma migrate dev
npx prisma generate

# 3. Grant the new views/routines to the reporting user
npm run db:security

# 4. Load demo data and verify the accounts
npm run db:seed
npm run db:verify-security
```

Then start the two dev servers:

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm run dev
```

Open:

- Storefront: <http://localhost:5173>
- Admin: <http://localhost:5173/admin>

Demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@jcmstore.com` | `Admin123!` |
| Customer | `customer@jcmstore.com` | `Customer123!` |
| Customer | `maria@jcmstore.com` | `Customer123!` |

Have these tabs open before you start:

1. Admin → **Database insights**
2. Admin → **Orders**
3. A terminal in `server/`
4. `docs/DATABASE-DESIGN.md` (ERD section)
5. `docs/PEER-FEEDBACK.md`

---

## 1. Opening (1 minute)

> “JCM Store is a complete e-commerce system: storefront, cart, checkout, orders,
> payments, inventory, reviews, and an admin back office. For the database final
> project I focused on three things: the design itself — ERD and 3NF — advanced
> SQL that the application actually calls, and database security with
> least-privilege accounts. I'll show each one live.”

Mention the stack in one sentence: Express 5 + Prisma 7 + MySQL 8, React 19 on
the client.

---

## 2. Database design: ERD and normalization (2 minutes)

Open `docs/DATABASE-DESIGN.md` and show the Mermaid ERD.

> “There are 15 tables. The core is `orders` and `order_items`; the catalog is
> `products`, `product_variants`, `product_images`, and `categories`; the
> customer side is `users`, `addresses`, `carts`, and `cart_items`; payments are
> `payments` and `payment_proofs`; and two audit tables record stock and status
> history.”

Point at the relationships:

- `users 1—N orders`
- `orders 1—N order_items`
- `products 1—N product_variants`
- `orders 1—1 payments`
- `product_variants 1—N inventory_movements`

Then explain normalization in three sentences:

> “In the unnormalized version, one order row held a list of items, the customer,
> the address, and the payment. 1NF split the repeating items into `order_items`
> and gave every table a key. 2NF moved product name and size/color to
> `products` and `product_variants`, because they depend on the variant, not on
> the whole order line. 3NF moved category to `categories`, customer to `users`,
> address to `addresses`, and payment to `payments`, so no non-key column depends
> on another non-key column.”

Then address the obvious question before the professor asks:

> “There is one deliberate exception: `order_items` keeps a snapshot of the
> product name, SKU, size, color, and price, and `orders` keeps the shipping
> address snapshot. That is intentional denormalization for historical accuracy.
> If the product is renamed tomorrow, the old receipt must not change. The live
> catalog stays normalized; the snapshot is written once at checkout.”

If asked about BCNF:

> “The operational tables are in 3NF, and the determinants we rely on are
> candidate keys — `id`, `email`, `slug`, `sku`, `orderNumber`,
> `cartId+variantId`, and `userId+productId` — so the practical design is also
> BCNF.”

---

## 3. Advanced SQL (4–5 minutes)

### 3.1 Show the admin page first

Log in as admin, open **Database insights**.

> “This page is not a mock-up. Every card and table below is produced by a
> database object: views, a stored procedure, a function, subqueries, and
> triggers.”

Walk through the page top to bottom:

1. **Summary cards** — “These five numbers come from one stored procedure,
   `sp_sales_summary(30)`.”
2. **Top products** — “This is `vw_product_sales`, a view that joins order items
   to orders and excludes cancelled orders.”
3. **Above-average customers** — “This uses `vw_customer_order_stats` plus a
   scalar subquery: `WHERE deliveredSpend > (SELECT AVG(deliveredSpend) ...)`.”
4. **Low stock** — “`vw_low_stock` filters `stock <= 5`.”
5. **Never-ordered products** — “`vw_inactive_products` uses a correlated
   `NOT EXISTS` subquery.”
6. **Status audit trail** — “These rows were written by triggers, not by
   application code.”
7. **Shipping function** — “`fn_shipping_fee` returns ₱100 below ₱1,500 and ₱0 at
   or above it.”
8. **Financial check** — “This compares every stored order total against the
   function. It currently shows 7/7 consistent.”

### 3.2 Prove the objects in SQL

In the terminal:

```bash
cd server
mysql -u root -p E-Commerce-System
```

```sql
-- Function
SELECT fn_shipping_fee(1000) AS below,
       fn_shipping_fee(1500) AS at_threshold,
       fn_shipping_fee(2000) AS above;

-- Views
SELECT * FROM vw_sales_daily ORDER BY saleDate DESC LIMIT 5;
SELECT * FROM vw_product_sales ORDER BY revenue DESC LIMIT 5;
SELECT * FROM vw_order_financials LIMIT 5;

-- Stored procedure
CALL sp_sales_summary(30);

-- Objects that exist
SHOW TRIGGERS;
SELECT TABLE_NAME FROM information_schema.VIEWS
 WHERE TABLE_SCHEMA = 'E-Commerce-System';
```

> “The procedure takes a parameter, so the caller never concatenates SQL. The
> views are also the security boundary for the reporting account — I'll show that
> in the security section.”

### 3.3 Show a trigger firing live

Go to **Admin → Orders**.

1. Open an order in `PENDING`.
2. Click **Mark Confirmed**.
3. Scroll to **Status history**.

> “Before this action, the order had one audit row: `new → PENDING`, written by
> the insert trigger. After the click, there are two: `PENDING → CONFIRMED`, with
> my admin account as the actor. The application only ran an `UPDATE orders`;
> the trigger wrote the history row.”

Then go back to **Database insights** and refresh.

> “The same row appears here. The runtime account cannot delete it, so the audit
> trail is append-only.”

### 3.4 Show the function in checkout

Optional, if time allows. As the customer:

1. Add a product to the cart.
2. Checkout with a saved address.
3. Show the shipping fee.

> “Checkout calls `fn_shipping_fee` inside the same transaction that creates the
> order. The rule lives in the database, not in a JavaScript constant, so the
> order and the financial-check view always agree.”

---

## 4. Database security (3 minutes)

Open `docs/DATABASE-SECURITY.md`.

> “The application does not connect as root. There are three accounts: runtime,
> reporting, and migrations.”

Show the account table:

| Account | Job | Privileges |
| --- | --- | --- |
| `jcm_app` | API runtime | DML only; append-only audit log |
| `jcm_report` | Insights | `SELECT` on views only; execute procedure |
| `jcm_migrator` | Migrations | DDL only |

### 4.1 Show the grants

```sql
SHOW GRANTS FOR 'jcm_app'@'localhost';
SHOW GRANTS FOR 'jcm_report'@'localhost';
```

Point out:

- `jcm_app` has `SELECT, INSERT, UPDATE, DELETE` on business tables.
- `order_status_logs` has only `SELECT, INSERT` — no `UPDATE`, no `DELETE`.
- `jcm_report` has `SELECT` only on `vw_*`, not on `users` or `orders`.

### 4.2 Run the verification script

```bash
cd server
npm run db:verify-security
```

Expected output:

```text
OK allowed    jcm_app SELECT users
OK denied   jcm_app CREATE TABLE (DDL) (ER_TABLEACCESS_DENIED_ERROR)
OK denied   jcm_app DELETE order_status_logs (ER_TABLEACCESS_DENIED_ERROR)
OK allowed    jcm_app EXECUTE fn_shipping_fee
OK allowed    jcm_report SELECT vw_sales_daily
OK allowed    jcm_report CALL sp_sales_summary
OK denied   jcm_report SELECT users (base table) (ER_TABLEACCESS_DENIED_ERROR)
OK denied   jcm_report UPDATE orders (write) (ER_TABLEACCESS_DENIED_ERROR)

8/8 security checks passed.
```

> “This is the key result: the runtime account cannot create tables and cannot
> erase audit rows. The reporting account can read the views but cannot read the
> base tables.”

### 4.3 Show the REVOKE

Open `server/scripts/setupDatabaseSecurity.js` and point at:

```sql
GRANT DELETE ON `E-Commerce-System`.`order_status_logs` TO 'jcm_app'@'localhost';
REVOKE DELETE ON `E-Commerce-System`.`order_status_logs` FROM 'jcm_app'@'localhost';
```

> “The script grants the privilege and then revokes it, so the final state is
> provable: append-only audit. The same pattern works for any privilege that was
> granted too broadly.”

### 4.4 Authentication and authorization

Open `server/src/services/authService.js` and `server/src/middleware/auth.js`.

> “Passwords are bcrypt-hashed with 10 salt rounds. Login returns a signed JWT.
> Every protected route verifies the signature, reloads the user, and rejects
> inactive accounts. `adminOnly` and `customerOnly` enforce role-based access on
> the server; the React route guards are only UX.”

Demo:

```bash
# No token → 401
curl -i http://localhost:5000/api/reports/dashboard

# Customer token on admin endpoint → 403
curl -i -H "Authorization: Bearer <CUSTOMER_TOKEN>" \
  http://localhost:5000/api/reports/dashboard
```

### 4.5 SQL injection

> “There is no string-concatenated SQL in production code. Prisma uses bound
> parameters, the analytics pool uses `?` placeholders, and Zod validates every
> input before it reaches the database.”

Show the live results:

| Attempt | Result |
| --- | --- |
| Login with `' OR 1=1 --` | `400 Validation failed` |
| Product search with `' OR 1=1 --` | `200`, 0 results — treated literally |
| `limit=1; DROP TABLE users` | `400 Validation failed` |

> “The runtime account also has no DDL, so even a hypothetical injection could
> not drop a table.”

---

## 5. Peer feedback (1 minute)

Open `docs/PEER-FEEDBACK.md`.

> “We logged the checkpoint feedback, marked each item accepted or declined, and
> linked it to the change and the evidence. For example, the traceability comment
> became the trigger-based audit trail you just saw. We also recorded one declined
> item and why.”

**If the real feedback notes are not pasted in yet, say so honestly:**

> “The written feedback form is still being consolidated; the mapping structure
> and the implemented evidence are ready, and I can attach the exact comments
> after the checkpoint record is finalized.”

Do not read invented quotes. The rubric rewards honest integration more than a
perfect-looking table.

---

## 6. Close (30 seconds)

> “To summarize: the schema is normalized to 3NF with documented snapshots for
> order history; advanced SQL is integrated into checkout and the admin insights
> page; the database uses three least-privilege accounts with verified grants and
> an append-only audit trail; and the peer-feedback mapping is ready with
> evidence. The system runs end to end, and every database feature I showed is
> exercised by the actual application.”

---

## 7. Likely questions and short answers

**“Why not put the shipping fee only in JavaScript?”**
> “Then the database and the application could disagree. The function is the
> single source of truth, checkout calls it, and `vw_order_financials` audits
> every stored order against it.”

**“Why use a stored procedure if Prisma can aggregate?”**
> “The procedure packages a multi-metric report into one call and keeps the
> aggregation in SQL. It also demonstrates a parameterized routine. Prisma is
> still the main data-access layer; the procedure is used only by the reporting
> pool.”

**“Why does the reporting user need a separate connection?”**
> “To prove least privilege. The insights page runs as `jcm_report`, which has
> `SELECT` only on views. It cannot read `users` or `orders` directly. That is a
> database-enforced boundary, not an API convention.”

**“What happens if two customers buy the last item at the same time?”**
> “Checkout runs in a transaction and uses a conditional update:
> `UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?`.
> If the row no longer has enough stock, the update affects zero rows and the
> transaction rolls back with a 409.”

**“Why keep product name and price in `order_items`? Isn't that duplication?”**
> “It is intentional denormalization for history. The order must preserve what
> was bought and what was charged, even if the catalog changes later.”

**“Can the application delete audit rows?”**
> “No. `jcm_app` has only `SELECT` and `INSERT` on `order_status_logs`, and the
> verification script proves a `DELETE` is denied.”

**“How do you know the grants are correct?”**
> “`npm run db:verify-security` runs eight positive and negative checks and
> prints `8/8 security checks passed`.”

**“What would you do with more time?”**
> “Add a scheduled audit archive, move the reporting pool to a read replica, and
> add integration tests for the triggers and grants in CI.”

---

## 8. Backup plan if the live demo fails

If the server or database will not start:

1. Show `docs/DATABASE-DESIGN.md` (ERD + normalization).
2. Show the migration SQL files — the objects are visible even without a running
   database.
3. Show `docs/ADVANCED-SQL.md` and `docs/DATABASE-SECURITY.md`.
4. Show the verification output saved from `npm run db:verify-security`.
5. Show the admin screenshots or a short screen recording.

The talk track still works; the evidence is in the repository.

---

## 9. One-page command summary

```bash
# Setup
cd server
npm run db:security            # first run: accounts + migrator
npx prisma migrate deploy
npx prisma generate
npm run db:security            # second run: view/routine grants
npm run db:seed
npm run db:verify-security

# Run
npm run dev                 # API on :5000
cd ../client && npm run dev # UI on :5173

# SQL demo
mysql -u root -p E-Commerce-System
SELECT fn_shipping_fee(1499), fn_shipping_fee(1500);
SELECT * FROM vw_sales_daily ORDER BY saleDate DESC LIMIT 5;
CALL sp_sales_summary(30);
SHOW TRIGGERS;
SHOW GRANTS FOR 'jcm_app'@'localhost';
```
