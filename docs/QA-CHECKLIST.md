# QA Checklist — JCM Store

Use this checklist before a demo, submission, or deployment. Run it against a
fresh database after `npx prisma migrate dev` and `npm run db:seed`.

Legend: `[ ]` not yet checked · `[x]` passed · `[!]` failed / needs a fix.

## 0. Environment & build

- [ ] `server/.env` and `client/.env` exist and are **not** tracked by git
- [ ] `server/.env.example` and `client/.env.example` are tracked
- [ ] `cd server && npx prisma migrate status` reports the schema is up to date
- [ ] `cd server && npm run db:seed` runs without errors (run it twice; second
      run should also succeed)
- [ ] `cd server && npm run dev` starts without crashing
- [ ] `cd client && npm run dev` starts without crashing
- [ ] `cd client && npm run lint` is clean
- [ ] `cd client && npm run build` succeeds
- [ ] Build output is split into multiple chunks (no single ~600 kB entry)
- [ ] `GET /api/health` returns `200` with `database: "Connected"`

## 1. Authentication & access control

- [ ] Register a new customer, then log in
- [ ] Login with `admin@jcmstore.com / Admin123!` reaches `/admin`
- [ ] Login with `staff@jcmstore.com / Staff123!` reaches `/admin` with the
      Staff Panel title and without Customers/Reports/Audit Trail in the sidebar
- [ ] Staff sees Help & FAQs and its search works; admin-only FAQ entries and
      sections are hidden for staff
- [ ] Login with `customer@jcmstore.com / Customer123!` reaches the storefront
- [ ] Admin visiting `/`, `/shop`, `/cart`, `/checkout`, or `/account` is
      redirected to `/admin`
- [ ] Staff visiting `/`, `/shop`, `/cart`, `/checkout`, or `/account` is
      redirected to `/admin`
- [ ] Customer visiting `/admin` is redirected away from the admin panel
- [ ] Admin `POST /api/orders` returns `403`
- [ ] Admin `GET /api/carts/me` returns `403`
- [ ] Staff `POST /api/orders` and `GET /api/carts/me` return `403`
- [ ] Customer `GET /api/reports/sales` returns `403`
- [ ] Admin `GET /api/reports/sales` returns `200`
- [ ] Staff `GET /api/reports/dashboard` returns `200`
- [ ] Staff `GET /api/reports/sales` and `/sales/export` return `403`
- [ ] Staff `GET /api/users` and `PATCH /api/users/:id` return `403`
- [ ] Staff `GET /api/orders`, `PATCH /api/orders/:id/status`, and
      `PATCH /api/payments/:id/verify` return `200`/status-appropriate success
- [ ] Staff `DELETE /api/products/:id`, `/api/categories/:id`,
      `/api/orders/:id`, and `DELETE /api/product-variants/:id` return `403`
- [ ] Admin Reports **Export CSV** downloads the selected period; customer export returns `403`
- [ ] Staff cannot access `/admin/customers`, `/admin/reports`, or
      `/admin/audit-trail` directly; the client redirects back to `/admin`
- [ ] Staff `GET /api/audit-trail` returns `403`; admin returns `200` for both
      `type=ORDER_STATUS` and `type=INVENTORY`; anonymous returns `401`
- [ ] Staff cannot change their own password through `PATCH /api/auth/me`
      (`403`), and has no password-change UI
- [ ] Admin creates a staff account, staff logs in, and admin can reset the
      staff password from **Customers & users → Edit user**
- [ ] Logging out clears the session and protected pages redirect to `/login`
- [ ] Expired/invalid token returns `401` and does not crash the client

## 2. Storefront browsing

- [ ] Home page loads featured products with images and prices
- [ ] `/shop` lists products with correct count
- [ ] Category filter updates results and resets to page 1
- [ ] Search filters results and resets to page 1
- [ ] Price range filter works (min only, max only, both)
- [ ] "In stock only" hides products whose variants are all at 0
- [ ] Sorting by newest, price low/high, and name works across the whole
      catalog (not just the current page)
- [ ] Pagination shows "Showing X–Y of Z", Previous/Next enable correctly, and
      moving pages loads the next server page
- [ ] Deep link `/shop?category=<slug>&search=<term>` restores the filters
- [ ] Product detail page shows gallery, variants, stock, description, reviews
- [ ] Out-of-stock variant cannot be added to the cart
- [ ] Adding to cart updates the header cart badge

## 3. Cart & checkout

- [ ] Cart page lists items with correct quantity, unit price, and line totals
- [ ] Increasing/decreasing quantity updates totals
- [ ] Removing an item updates totals and the header badge
- [ ] Quantity cannot exceed available stock
- [ ] Checkout requires a saved address (or allows adding one)
- [ ] Shipping fee is ₱0 when subtotal ≥ ₱1,500 and ₱100 otherwise
- [ ] Order summary total = subtotal + shipping fee
- [ ] Placing a COD order creates a `PENDING` order and clears the cart
- [ ] Placing a GCash order creates a `PENDING` order with a `PENDING` payment
- [ ] Stock is decremented after checkout and `SALE` movements are recorded

## 4. Customer orders & cancellation

- [ ] `/account` → Orders lists only the logged-in customer's orders
- [ ] Order cards show status, items, totals, and date
- [ ] A `PENDING` order shows the **Cancel order** button
- [ ] Cancelling a `PENDING` order:
  - [ ] asks for confirmation
  - [ ] sets status to `CANCELLED`
  - [ ] returns quantities to stock (verify in admin inventory)
  - [ ] records `RETURN` inventory movements
  - [ ] sets payment to `REFUNDED` when already paid/verified, otherwise
        `CANCELLED`
  - [ ] shows a success message
- [ ] A `CONFIRMED`, `PROCESSING`, `SHIPPED`, or `DELIVERED` order does **not**
      show the Cancel button
- [ ] Directly calling `PATCH /api/orders/:id/cancel` on a non-`PENDING` order
      returns `400`
- [ ] Cancelling someone else's order returns `404`
- [ ] Cancelled orders are excluded from revenue on the dashboard/reports
- [ ] Payment proof upload works for GCash orders that are `PENDING`/`REJECTED`
- [ ] Payment proof upload is rejected for cancelled orders

## 5. Admin dashboard & reports

- [ ] Dashboard cards show revenue (delivered only), total orders, products,
      and customers, and remain visible to staff
- [ ] Recent orders list shows the 5 newest orders with status and total
- [ ] Low-stock panel lists variants at ≤ 5 units and links to inventory
- [ ] `/admin/reports` is admin-only; staff are redirected to `/admin`
- [ ] Changing the report range reloads the data
- [ ] Cancelled orders do not appear in revenue totals
- [ ] Empty ranges render zeros/empty states without crashing

## 6. Admin products & categories

- [ ] Products table is paginated and shows "Showing X–Y of Z"
- [ ] Creating a product with valid data succeeds
- [ ] Duplicate name/slug is rejected with a clear error
- [ ] Editing a product updates the table
- [ ] Activate/deactivate toggles status and hides it from the shop
- [ ] Deleting a product with order history is blocked; an unused product can
      be deleted
- [ ] Staff can add/edit/toggle products, variants, and images, but delete
      buttons are hidden and delete API calls return `403`
- [ ] Variants can be added, edited, and deleted by an admin
- [ ] Deleting a variant that appears in an order is blocked
- [ ] Image upload works when Cloudinary is configured
- [ ] Deleting an image removes it from Cloudinary and the gallery (admin-only)
- [ ] Categories can be created, edited, and toggled active/inactive by admin
      and staff
- [ ] Staff cannot delete a category (delete button hidden, API returns `403`)
- [ ] Deleting a category with products is blocked

## 7. Admin inventory

- [ ] Inventory tab shows tracked variants and stat cards (total, units, low,
      out of stock)
- [ ] History tab is paginated and shows date, variant, type, qty, reason, actor
- [ ] Recording `STOCK_IN` increases stock and logs a movement
- [ ] Recording `STOCK_OUT` decreases stock and blocks negative stock
- [ ] Recording `ADJUSTMENT` sets the correct stock value
- [ ] Stock-in/out movement with quantity < 1 is rejected
- [ ] Search in inventory filters the variant list

## 8. Admin orders & payments

- [ ] Orders table is paginated, searchable by order number, customer, and
      recipient
- [ ] Status filter works and resets to page 1
- [ ] Opening an order shows items, address, payment, and totals
- [ ] Valid status transitions are allowed (e.g. `PENDING` → `CONFIRMED` →
      `PROCESSING` → `SHIPPED` → `DELIVERED`)
- [ ] Invalid transitions are rejected
- [ ] Payment verification actions are gated by current payment status
- [ ] Verifying a GCash proof moves the payment to `VERIFIED`/`PAID` correctly
- [ ] Rejecting a proof requires/handles a reason and allows re-upload
- [ ] Deleting an order is admin-only

## 9. Admin reviews

- [ ] `/admin/reviews` is reachable from the sidebar
- [ ] Reviews table shows product, customer, star rating, comment, and date
- [ ] Search by customer, product, or comment works and resets to page 1
- [ ] Pagination works
- [ ] Deleting a review asks for confirmation and removes it
- [ ] Deletion also updates the product's review list on the storefront

## 10. Admin customers & users

- [ ] Customers table is paginated
- [ ] Search by name, email, or phone works and resets to page 1
- [ ] Role filter (`ALL`, `CUSTOMER`, `STAFF`, `ADMIN`) works
- [ ] Creating a customer/staff/admin succeeds; duplicate email is rejected
- [ ] Editing name, phone, role, active status, and password works
- [ ] Staff passwords are admin-managed and follow the same strong password
      policy
- [ ] Deleting a user with order history is blocked
- [ ] A user can log in with a password changed by an admin

## 10.1 Audit trail & Help / FAQs

- [ ] Audit Trail appears in the admin sidebar; staff and customers cannot see
      or open it
- [ ] Order status tab lists order number, from/to status, actor, and timestamp
- [ ] Inventory tab lists product/variant, movement type, quantity, reason,
      actor, and timestamp
- [ ] Searching and paginating both tabs works, and empty states render cleanly
- [ ] Audit entries cannot be edited or deleted from the page
- [ ] Help & FAQs appears for both admin and staff; customer storefront has no
      Help/FAQ admin route
- [ ] FAQ search filters questions and answers; clearing search restores all
      role-appropriate FAQs
- [ ] Staff content omits admin-only entries (Customer/Reports/Audit/delete FAQ)

## 11. Responsive & UX

- [ ] Storefront works at 375 px, 768 px, and 1440 px widths
- [ ] Admin tables remain usable on mobile (no clipped action buttons)
- [ ] Mobile navigation drawer opens/closes on the storefront and admin
- [ ] Loading skeletons appear instead of blank tables
- [ ] Empty states appear for no results / no data
- [ ] API errors show a readable message and do not blank the page
- [ ] Admin and customer success/failure feedback uses friendly AlertDialogs;
      destructive actions ask for confirmation and form validation stays inline
- [ ] Raw technical errors (Prisma/SQL/status/stack traces) never appear in
      dialogs or pages; details are logged to the browser console
- [ ] Dark mode toggle persists across reloads

## 12. Security & data integrity

- [ ] Registration, profile password change, and admin user create/reset reject
      weak passwords and show the password requirements checklist and strength
      indicator
- [ ] Login still accepts existing accounts without re-validating password
      composition
- [ ] Passwords are never returned by any API response
- [ ] `GET /api/users` is admin-only
- [ ] `GET /api/order-items` is admin-only
- [ ] Customers cannot read or modify another customer's cart, orders,
      addresses, or payment proofs
- [ ] Product/order/user deletes respect foreign-key guards
- [ ] Uploaded files are validated (type/size) before reaching Cloudinary
- [ ] Rate limiting engages on repeated failed logins in production mode
- [ ] Unknown routes return the JSON 404 envelope
- [ ] Unhandled errors return a safe message without stack traces

## 13. Advanced SQL & database security

- [ ] `npx prisma migrate status` shows both advanced SQL migrations applied
- [ ] `SHOW FUNCTION STATUS` lists `fn_shipping_fee`
- [ ] `SHOW PROCEDURE STATUS` lists `sp_sales_summary`
- [ ] `SHOW TRIGGERS` lists both `trg_orders_status_*` triggers
- [ ] `information_schema.VIEWS` lists all seven `vw_*` views
- [ ] Checkout total matches `fn_shipping_fee` (free at ₱1,500+, ₱100 below)
- [ ] A new order creates one `order_status_logs` row automatically
- [ ] Changing an order status creates a second row with the admin as actor
- [ ] Admin → Reports loads the live sales trend chart with no console errors
- [ ] Admin order dialog shows the status history
- [ ] `npm run db:security` completes and `npm run db:verify-security` prints
      `8/8 security checks passed`
- [ ] `jcm_app` cannot `CREATE TABLE` and cannot `DELETE` from
      `order_status_logs`
- [ ] `jcm_report` can `SELECT` the views but not the `users` base table
- [ ] Login with `' OR 1=1 --` returns `400`, not a session
- [ ] Product search with `' OR 1=1 --` returns zero results, not all products
- [ ] No `$queryRawUnsafe` / `$executeRawUnsafe` in production code
- [ ] `docs/PEER-FEEDBACK.md` contains the real checkpoint comments, not
      placeholders

## 14. Final sign-off

- [ ] No `console.log` debug noise in normal flows
- [ ] `git status` contains only intended changes
- [ ] `.env` files are not staged
- [ ] Migrations are committed
- [ ] Seed runs cleanly on a fresh database
- [ ] README setup steps were followed successfully from scratch
- [ ] Demo script rehearsed end-to-end (browse → cart → checkout → admin
      process → customer cancel/review)
