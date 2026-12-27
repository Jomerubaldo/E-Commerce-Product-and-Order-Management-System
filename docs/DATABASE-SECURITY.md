# Database Security

This document covers the database security work for JCM Store:

- least-privilege database accounts,
- `GRANT` and `REVOKE` examples,
- authentication and authorization,
- SQL-injection prevention evidence,
- auditing.

The setup script is
[`server/scripts/setupDatabaseSecurity.js`](../server/scripts/setupDatabaseSecurity.js)
and the verification script is
[`server/scripts/verifyDatabaseSecurity.js`](../server/scripts/verifyDatabaseSecurity.js).

---

## 1. Security model

The application never connects to MySQL as `root`. Three accounts separate the
three jobs:

| Account        | Used by                          | Privileges                                                                                                                   | Cannot do                                                                           |
| -------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `jcm_app`      | Express API runtime              | `SELECT, INSERT, UPDATE, DELETE` on business tables; `SELECT, INSERT` on `order_status_logs`; `EXECUTE` on `fn_shipping_fee` | Create/alter/drop tables; delete audit rows; read migration history beyond `SELECT` |
| `jcm_report`   | Reporting SQL / security verification | `SELECT` on the seven `vw_*` reporting views; `EXECUTE` on `sp_sales_summary` and `fn_shipping_fee`                     | Read base tables; write anything                                                    |
| `jcm_migrator` | Prisma Migrate                   | `ALL PRIVILEGES` on `E-Commerce-System.*` and `jcm_shadow.*`                                                                 | Run the application; touch other databases                                          |

This is the principle of **least privilege**: each account can do its job and
nothing more.

```
Browser / React client
        │  HTTPS + JWT
        ▼
Express API  ──►  jcm_app      (DML only)
        │
        └────────►  jcm_report   (views + procedure only)

Developer / CI
        │
        └────────►  jcm_migrator (DDL only)
```

---

## 2. Creating the accounts

```bash
cd server
npm run db:security
```

The script is idempotent: it creates the accounts if missing, resets their demo
passwords, clears old grants, and re-applies the least-privilege grants.

On a brand-new database, run it **twice**:

1. before migrations — creates the accounts and the migration user's privileges;
2. after migrations — grants `SELECT` on the new views and `EXECUTE` on the new
   routines.

If the views or routines do not exist yet, the first run prints a
`Not created yet: ...` note and skips only those grants.

It reads passwords from:

| Variable                                        | Default in local demo   |
| ----------------------------------------------- | ----------------------- |
| `DATABASE_APP_PASSWORD`                         | `jcm_app_dev_2026`      |
| `DATABASE_REPORT_PASSWORD`                      | `jcm_report_dev_2026`   |
| `DATABASE_MIGRATOR_PASSWORD`                    | `jcm_migrator_dev_2026` |
| `DATABASE_ROOT_USER` / `DATABASE_ROOT_PASSWORD` | local administrator     |

> The defaults exist only so the school demo runs out of the box. Override every
> password in a shared or production environment.

---

## 3. GRANT examples

### 3.1 Application user

```sql
-- Runtime DML on each business table
GRANT SELECT, INSERT, UPDATE, DELETE
  ON `E-Commerce-System`.`orders`
  TO 'jcm_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `E-Commerce-System`.`users`
  TO 'jcm_app'@'localhost';

-- The audit log is append-only for the application
GRANT SELECT, INSERT
  ON `E-Commerce-System`.`order_status_logs`
  TO 'jcm_app'@'localhost';

-- Checkout calls this function
GRANT EXECUTE
  ON FUNCTION `E-Commerce-System`.`fn_shipping_fee`
  TO 'jcm_app'@'localhost';
```

The script grants DML per table, not `ON database.*`, so the audit-table
exception is explicit and easy to audit.

### 3.2 Reporting user

```sql
GRANT SELECT ON `E-Commerce-System`.`vw_sales_daily`          TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_product_sales`        TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_customer_order_stats` TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_low_stock`            TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_order_financials`     TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_status_history`       TO 'jcm_report'@'localhost';
GRANT SELECT ON `E-Commerce-System`.`vw_inactive_products`    TO 'jcm_report'@'localhost';

GRANT EXECUTE ON PROCEDURE `E-Commerce-System`.`sp_sales_summary`
  TO 'jcm_report'@'localhost';
```

The reporting account has **no** `SELECT` on `users`, `orders`, `payments`, or
any other base table. The views are `SQL SECURITY DEFINER`, so the view owner's
privileges are used for the join, while the caller only needs permission on the
view itself. This is a database-level security boundary, not just an API rule.

### 3.3 Migration user

```sql
GRANT ALL PRIVILEGES ON `E-Commerce-System`.* TO 'jcm_migrator'@'localhost';

-- Fixed shadow database used only by `prisma migrate dev`
CREATE DATABASE IF NOT EXISTS `jcm_shadow`;
GRANT ALL PRIVILEGES ON `jcm_shadow`.* TO 'jcm_migrator'@'localhost';
```

The shadow database is configured with `SHADOW_DATABASE_URL` in
`server/.env`. Because it is a named database, the migration account does **not**
need global `CREATE` or `DROP` privileges.

MySQL with binary logging also needs the following before a non-`SUPER` account
can create stored functions or triggers:

```sql
SET GLOBAL log_bin_trust_function_creators = 1;
```

`npm run db:security` sets this for the local demo. In production, set it in
`my.cnf` instead of granting `SUPER` to the migration account.

---

## 4. REVOKE example

The setup script deliberately grants a privilege and then revokes it, so the
audit table is provably append-only:

```sql
GRANT DELETE ON `E-Commerce-System`.`order_status_logs` TO 'jcm_app'@'localhost';
REVOKE DELETE ON `E-Commerce-System`.`order_status_logs` FROM 'jcm_app'@'localhost';
```

The application can insert and read status history but cannot delete or rewrite
it. If an attacker gains the application connection, they still cannot erase the
audit trail.

Other revoke examples you can show in the demo:

```sql
-- Remove a privilege that was granted too broadly
REVOKE UPDATE ON `E-Commerce-System`.`orders` FROM 'jcm_report'@'localhost';

-- Remove DDL from the runtime user (defence in depth)
REVOKE CREATE, ALTER, DROP, INDEX, REFERENCES
  ON `E-Commerce-System`.* FROM 'jcm_app'@'localhost';
```

---

## 5. Verify the grants

```bash
cd server
npm run db:verify-security
```

Actual result:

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

You can also inspect the grants directly:

```sql
SHOW GRANTS FOR 'jcm_app'@'localhost';
SHOW GRANTS FOR 'jcm_report'@'localhost';
SHOW GRANTS FOR 'jcm_migrator'@'localhost';
```

Representative output:

```text
GRANT SELECT, INSERT, UPDATE, DELETE ON `E-Commerce-System`.`orders` TO `jcm_app`@`localhost`
GRANT SELECT, INSERT ON `E-Commerce-System`.`order_status_logs` TO `jcm_app`@`localhost`
GRANT SELECT ON `E-Commerce-System`.`vw_sales_daily` TO `jcm_report`@`localhost`
GRANT EXECUTE ON PROCEDURE `E-Commerce-System`.`sp_sales_summary` TO `jcm_report`@`localhost`
GRANT ALL PRIVILEGES ON `E-Commerce-System`.* TO `jcm_migrator`@`localhost`
```

---

## 6. Authentication

### 6.1 Password storage

- Passwords are hashed with **bcrypt** (`SALT_ROUNDS = 10`) in
  `server/src/services/authService.js`.
- Password policy is enforced on registration, profile password changes, and
  admin user creation/password resets through a shared Zod schema
  (`server/src/utils/passwordPolicy.js`): **8–72 characters**, including at
  least one uppercase letter, lowercase letter, number, and special character.
- The registration, account, and admin user forms apply the same rules on the
  client and show a live requirements checklist plus a password strength
  indicator (`client/src/utils/passwordPolicy.js`,
  `client/src/components/PasswordStrength.jsx`).
- Login accepts existing passwords without re-checking composition rules, so
  accounts created before the policy can still sign in.
- Only `passwordHash` is stored in `users`.
- Login uses `bcrypt.compare`; plaintext passwords are never stored or logged.
- Staff passwords are admin-managed: admins create staff accounts and reset
  staff passwords through `PATCH /api/users/:id` (admin-only). A staff account
  attempting to change its own password through `PATCH /api/auth/me` receives
  `403 Only an administrator can change staff passwords.`
- The API never returns `passwordHash`; the `publicUserSelect` projection removes
  it.

### 6.2 JWT sessions

- Login issues a signed JWT containing the user id, role, and email.
- `server/src/middleware/auth.js` verifies the signature and expiry on every
  protected request.
- The middleware reloads the user from the database and rejects missing or
  inactive accounts, so deactivating an account takes effect immediately.
- Expired tokens return `401 Session expired. Please log in again.`
- Invalid tokens return `401 Invalid token.`

### 6.3 Authorization (RBAC)

```js
// server/src/middleware/auth.js
export const adminOnly = [authenticate, authorize("ADMIN")];
export const customerOnly = [authenticate, authorize("CUSTOMER")];
export const staffOrAdmin = [authenticate, authorize("ADMIN", "STAFF")];
```

- Admin-only endpoints use `adminOnly`: user/staff management, deletes for
  products/categories/variants/images/orders, direct payment edits/deletes,
  sales reports/CSV export, and the read-only audit trail API.
- Staff operational endpoints use `staffOrAdmin`: dashboard summary, order
  status updates, GCash payment verification, inventory movements, product and
  category add/edit (not delete), and variant/image add/edit (not delete).
- Checkout and customer cancellation use `customerOnly`; public registration
  always creates a `CUSTOMER`.
- Order and payment reads use `authenticate`; services scope customers to their
  own `userId`, while admins and staff can read all records.
- Review deletion allows the review owner, admins, and staff; editing another
  customer's review remains admin-only.
- The React client uses `AdminRoute`, `AdminOnlyRoute`, and `CustomerRoute`
  guards, but the server check is the real security boundary.

Demo:

```bash
# No token → 401
curl -i http://localhost:5000/api/reports/dashboard

# Customer token on an admin endpoint → 403
curl -i -H "Authorization: Bearer <CUSTOMER_TOKEN>" \
  http://localhost:5000/api/reports/dashboard

# Staff token on an admin-only endpoint → 403
curl -i -H "Authorization: Bearer <STAFF_TOKEN>" \
  http://localhost:5000/api/reports/sales
```

---

## 7. SQL-injection prevention

### 7.1 Parameterized queries

The application uses Prisma's tagged-template raw queries, which send values as
bound parameters:

```js
// server/src/services/orderService.js
const [feeRow] = await tx.$queryRaw`SELECT fn_shipping_fee(${subtotal}) AS fee`;

await tx.$executeRaw`SET @app_actor_id = ${Number(actorId)}`;
```

There is **no** `$queryRawUnsafe` or `$executeRawUnsafe` in production code.
The analytics pool uses the driver's parameter array:

```js
await connection.query("CALL sp_sales_summary(?)", [safeDays]);
await connection.query("SELECT ... FROM vw_sales_daily WHERE saleDate >= ?", [
  since,
]);
```

### 7.2 Input validation

Every write endpoint validates the request body with Zod before it reaches the
database. Examples:

- Email must be a valid email; a login payload of `' OR 1=1 --` is rejected with
  `400 Validation failed`.
- `limit` must be an integer; `1; DROP TABLE users` is rejected.
- Order status must be one of the six enum values.
- IDs are coerced to positive integers.

### 7.3 Evidence

Live tests against the API:

| Test                 | Payload                       | Result                                                   |
| -------------------- | ----------------------------- | -------------------------------------------------------- |
| Login injection      | `email = ' OR 1=1 --`         | `400 Validation failed` (Zod email rule)                 |
| Search injection     | `search = ' OR 1=1 --`        | `200`, **0 products** (treated as a literal search term) |
| Pagination injection | `limit = 1; DROP TABLE users` | `400 Validation failed` (integer rule)                   |

The database still contains all tables after these attempts, and no login
succeeded.

### 7.4 Defence in depth

- The runtime account has no DDL, so even a hypothetical SQL injection cannot
  drop tables.
- The runtime account cannot delete audit rows.
- Helmet sets security headers.
- CORS is restricted to `CLIENT_URL`.
- Login and registration have a stricter rate limit (`AUTH_RATE_LIMIT`).
- Request bodies are limited to 1 MB.

---

## 8. Auditing

Two audit trails exist:

### 8.1 Order status audit

`order_status_logs` is written by triggers, not by application code. It records:

- the order,
- the previous status,
- the new status,
- the actor (`changedBy`),
- the timestamp.

Because `jcm_app` has no `DELETE` on this table, the trail is append-only. The
admin order dialog displays it, and `order_status_logs` remains queryable via SQL for verification.

### 8.2 Inventory audit

`inventory_movements` records every stock change with:

- the variant,
- the actor,
- the movement type (`STOCK_IN`, `STOCK_OUT`, `ADJUSTMENT`, `SALE`, `RETURN`),
- the quantity,
- a reason such as `Order ORD-...` or `Cancelled order ORD-...`.

Checkout writes `SALE` movements, cancellation writes `RETURN` movements, and
admin stock adjustments write their own movement.

---

## 9. Production hardening checklist

- [ ] Replace all demo passwords with strong secrets from a secret manager.
- [ ] Set `NODE_ENV=production` and a long random `JWT_SECRET`.
- [ ] Use `npx prisma migrate deploy` (not `migrate dev`) so no shadow database is
      needed; `jcm_migrator` then only needs privileges on the application
      database.
- [ ] Require TLS for MySQL connections.
- [ ] Restrict MySQL to the application host, not `%`.
- [ ] Keep `jcm_report` view-only; never grant it base-table access.
- [ ] Rotate the JWT secret and database passwords on a schedule.
- [ ] Back up `order_status_logs` and `inventory_movements` separately; they are
      evidence, not disposable cache.
- [ ] Add a scheduled job to archive old audit rows if the table grows large.
