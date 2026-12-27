# JCM Store — E-Commerce Product & Order Management System

A capstone-ready e-commerce system with a customer storefront and a full admin
back office. Built with **React 19 + Vite** on the client and **Express 5 +
Prisma 7 + MySQL/MariaDB** on the server.

## Features

### Customer storefront

- Browse, search, filter, and sort products (server-side pagination)
- Product detail pages with variants, stock, images, and reviews
- Cart with live stock checks and image fallbacks
- Checkout with saved addresses and server-computed shipping fees
  (free shipping at ₱1,500, otherwise ₱100)
- Order history, payment proof upload, and **customer-initiated cancellation
  while the order is still `PENDING`**
- Profile and address book management

### Admin back office

- Dashboard with revenue, order, product, and customer summary cards
- Product, category, variant, and image management
- Inventory tracking with stock movements and low-stock alerts
- Order management with status transitions and payment verification
- Review moderation (search + delete)
- Customer and staff account management (admin-only)
- Sales reports with a live sales trend chart, top products, daily revenue, and CSV export
- Audit Trail (admin-only) with read-only order status and inventory history,
  search, and pagination
- Help & FAQs page for admin and staff with role-aware content and search
- Role-based access control: admins and staff cannot shop, customers cannot
  access back-office routes; staff can run day-to-day operations while deletes,
  user management, staff passwords, reports, and audit trail remain admin-only

### Database

- 15-table schema normalized to 3NF, with documented order-history snapshots
- Seven reporting views, one deterministic function, one stored procedure, and
  two audit triggers
- Least-privilege accounts: `jcm_app` (DML), `jcm_report` (views only), and
  `jcm_migrator` (DDL)
- Append-only order status audit trail written by the database
- `GRANT` / `REVOKE` scripts with an 8-check verification script
- SQL-injection prevention through Prisma parameter binding and Zod validation

### Platform

- JWT authentication with `ADMIN` / `STAFF` / `CUSTOMER` roles
- Zod request validation and a consistent `{ success, message, data }` API envelope
- Server-side pagination on products, orders, users, inventory movements, reviews, and audit trail
- Idempotent demo seed script
- Route-level code splitting with `React.lazy` + `Suspense`
- Helmet, CORS allow-list, and rate limiting (disabled for general traffic in development)

> **Payments are demo-only.** There is no real payment gateway. GCash payments
> accept a proof-of-payment image that an admin or staff member manually verifies.

## Tech stack

| Layer    | Tools                                                                                |
| -------- | ------------------------------------------------------------------------------------ |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS v4, shadcn/ui, Zustand, Axios, Lucide |
| Backend  | Node.js, Express 5, Prisma 7 (`@prisma/adapter-mariadb`), Zod, JWT, bcrypt, Multer   |
| Database | MySQL / MariaDB                                                                      |
| Storage  | Cloudinary (product images and payment proofs)                                       |
| Tooling  | oxlint, nodemon, Prisma Migrate                                                      |

## Project structure

```
.
├── client/                 # React + Vite storefront and admin panel
│   ├── src/
│   │   ├── components/     # Shared UI, store, admin, and skeleton components
│   │   ├── pages/          # Storefront pages and pages/admin/*
│   │   ├── services/       # Axios API wrappers
│   │   ├── store/          # Zustand auth and cart stores
│   │   └── utils/
│   └── .env.example
├── server/                 # Express API
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.js
│   ├── scripts/            # Database security setup and verification
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── .env.example
├── docs/                   # ERD, advanced SQL, security, peer feedback, demo
│   ├── DATABASE-DESIGN.md
│   ├── ADVANCED-SQL.md
│   ├── DATABASE-SECURITY.md
│   ├── PEER-FEEDBACK.md
│   ├── DEMO-TALK-TRACK.md
│   └── QA-CHECKLIST.md
└── README.md
```

## Getting started

### Prerequisites

- Node.js 20+ and npm
- MySQL or MariaDB running locally
- A Cloudinary account (required for image uploads; browsing seeded remote
  images works without it)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd E-Commerce-Product-and-Order-Management-System

cd server && npm install
cd ../client && npm install
```

### 2. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Fill in `server/.env`:

- `DATABASE_*` — the runtime `jcm_app` connection and the `jcm_migrator` URL
- `SHADOW_DATABASE_URL` — the fixed shadow database used by `prisma migrate dev`
- `DATABASE_REPORT_*` — the read-only reporting account
- `DATABASE_ROOT_*` — the administrator used only by `npm run db:security`
- `JWT_SECRET` — a long random string
- `CLOUDINARY_*` — your Cloudinary credentials
- `CLIENT_URL` — the storefront origin (default `http://localhost:5173`)

`client/.env` only needs `VITE_API_URL` (default
`http://localhost:5000/api`) and `VITE_SITE_URL`.

> Never commit `.env` files. Only `.env.example` files are tracked.

### 3. Create the database and database accounts

If the database does not exist yet, create it first:

```sql
CREATE DATABASE `E-Commerce-System`;
```

Then create the least-privilege accounts:

```bash
cd server
npm run db:security
```

On a brand-new database this prints `Not created yet: ...` for the views and
routines. That is expected: the accounts exist, but the schema has not been
migrated yet.

### 4. Run migrations and finish the grants

```bash
cd server
npx prisma migrate dev
npx prisma generate
npm run db:security
npm run db:verify-security
```

The second `db:security` run grants `SELECT` on the new views and `EXECUTE` on
the new routines. `db:verify-security` runs eight positive and negative
privilege checks and should print `8/8 security checks passed`.

### 5. Seed demo data

```bash
cd server
npm run db:seed
```

The seed is idempotent — it upserts records with deterministic keys and leaves
unrelated data alone. It creates:

| Role     | Email                   | Password      |
| -------- | ----------------------- | ------------- |
| Admin    | `admin@jcmstore.com`    | `***********` |
| Staff    | `staff@jcmstore.com`    | `***********` |
| Customer | `customer@jcmstore.com` | `***********` |
| Customer | `maria@jcmstore.com`    | `***********` |
| Customer | `juan@jcmstore.com`     | `***********` |

It also adds demo categories, products, variants, orders in every status,
reviews, inventory movements, and a pre-filled cart for the demo customer.

### 6. Run the app

Terminal 1 — API:

```bash
cd server
npm run dev
```

Terminal 2 — client:

```bash
cd client
npm run dev
```

- Storefront: <http://localhost:5173>
- Admin panel: <http://localhost:5173/admin>
- API health: <http://localhost:5000/api/health>

## Available scripts

### Server

| Command               | Description                      |
| --------------------- | -------------------------------- |
| `npm run dev`         | Start the API with nodemon       |
| `npm start`           | Start the API in production mode |
| `npm run db:migrate`  | Create/apply a Prisma migration  |
| `npm run db:generate` | Regenerate the Prisma client     |
| `npm run db:seed`     | Seed demo data                   |
| `npm run db:security` | Create/refresh least-privilege DB accounts |
| `npm run db:verify-security` | Verify grants with 8 checks |
| `npm run db:studio`   | Open Prisma Studio               |

### Client

| Command           | Description                  |
| ----------------- | ---------------------------- |
| `npm run dev`     | Start the Vite dev server    |
| `npm run build`   | Build for production         |
| `npm run preview` | Preview the production build |
| `npm run lint`    | Run oxlint                   |

## Order cancellation rules

Customers can cancel their own order **only while it is `PENDING`**, i.e. before
the store accepts it. Once an admin moves the order to `CONFIRMED` or later,
customer cancellation is rejected and the customer is asked to contact support.

When a customer cancels:

1. Ordered quantities are returned to stock.
2. An inventory `RETURN` movement is recorded.
3. Payments that were `PAID`/`VERIFIED` are marked `REFUNDED`; all others are
   marked `CANCELLED`.
4. The order status becomes `CANCELLED` and the order is excluded from revenue.

## Main API areas

| Prefix                                                      | Purpose                                     |
| ----------------------------------------------------------- | ------------------------------------------- |
| `/api/auth`                                                 | Register, login, current user               |
| `/api/products`, `/api/categories`, `/api/product-variants` | Catalog                                     |
| `/api/carts`, `/api/cart-items`                             | Shopping cart                               |
| `/api/orders`, `/api/order-items`                           | Orders and cancellation                     |
| `/api/payments`, `/api/payment-proofs`                      | Demo payment flow                           |
| `/api/reviews`                                              | Product reviews and moderation              |
| `/api/inventory-movements`                                  | Stock movements                             |
| `/api/users`, `/api/addresses`                              | Accounts and addresses                      |
| `/api/reports`                                              | Dashboard, sales reports, live sales trend, and CSV export (admin) |

List endpoints accept `page` and `limit` and return pagination metadata:

```json
{
  "success": true,
  "message": "Products retrieved successfully.",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 12,
    "total": 0,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

`data` remains the array, so existing clients keep working.

## Production notes

- Set `NODE_ENV=production`, a strong `JWT_SECRET`, and real Cloudinary keys.
- Set `TRUST_PROXY=1` when running behind Render, Railway, Nginx, or another
  reverse proxy so rate limiting sees the real client IP.
- Run `npm run build` in `client` and serve `client/dist` from a static host or
  the same reverse proxy.
- Run `npx prisma migrate deploy` (not `migrate dev`) on production databases.

## QA

See [`docs/QA-CHECKLIST.md`](docs/QA-CHECKLIST.md) for the manual acceptance
checklist covering customer and admin flows, plus the advanced SQL and database
security checks.

## Database documentation

| Document | Contents |
| --- | --- |
| [`docs/DATABASE-DESIGN.md`](docs/DATABASE-DESIGN.md) | ERD, relationships, data dictionary, 1NF → 3NF |
| [`docs/ADVANCED-SQL.md`](docs/ADVANCED-SQL.md) | Views, function, procedure, triggers, subqueries |
| [`docs/DATABASE-SECURITY.md`](docs/DATABASE-SECURITY.md) | Accounts, GRANT/REVOKE, auth, SQL injection, auditing |
| [`docs/PEER-FEEDBACK.md`](docs/PEER-FEEDBACK.md) | Feedback log and change mapping |
| [`docs/DEMO-TALK-TRACK.md`](docs/DEMO-TALK-TRACK.md) | Professor demo script and Q&A |
