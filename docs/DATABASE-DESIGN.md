# Database Design

This document describes the final database design of the JCM Store system:
the ERD, table relationships, data dictionary, and the normalization process
from an unnormalized order record to the current 3NF schema.

The schema is defined in [`server/prisma/schema.prisma`](../server/prisma/schema.prisma)
and applied through Prisma Migrate.

---

## 1. Design goals

- Keep customer, catalog, cart, order, payment, and inventory data consistent.
- Preserve historical order facts even when a product, price, or address changes.
- Enforce referential integrity in the database with foreign keys and unique
  constraints.
- Support the real workflows in the application: checkout, cancellation,
  payment verification, stock movement, reporting, and review moderation.
- Keep the schema normalized to 3NF, with a small number of **documented,
  intentional snapshot columns** in order history.

---

## 2. ERD

```mermaid
erDiagram
    USERS ||--o{ ADDRESSES : "has"
    USERS ||--o| CARTS : "owns"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ INVENTORY_MOVEMENTS : "acts as"
    USERS ||--o{ ORDER_STATUS_LOGS : "changes"

    CATEGORIES ||--o{ PRODUCTS : "contains"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "has"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "has"
    PRODUCTS ||--o{ REVIEWS : "receives"

    CARTS ||--o{ CART_ITEMS : "contains"
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : "added as"

    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ ORDER_STATUS_LOGS : "audited by"
    ORDERS ||--o| PAYMENTS : "paid through"
    ADDRESSES ||--o{ ORDERS : "snapshot source"

    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "ordered as"
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : "moved by"

    PAYMENTS ||--o{ PAYMENT_PROOFS : "has"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar passwordHash
        varchar phone
        enum role
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    ADDRESSES {
        int id PK
        int userId FK
        varchar label
        varchar recipientName
        varchar phone
        varchar addressLine
        varchar barangay
        varchar city
        varchar province
        varchar postalCode
        boolean isDefault
        datetime createdAt
        datetime updatedAt
    }

    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK
        text description
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    PRODUCTS {
        int id PK
        int categoryId FK
        varchar name
        varchar slug UK
        text description
        decimal price
        enum status
        datetime createdAt
        datetime updatedAt
    }

    PRODUCT_IMAGES {
        int id PK
        int productId FK
        varchar imageUrl
        varchar publicId
        varchar altText
        boolean isPrimary
        int sortOrder
        datetime createdAt
    }

    PRODUCT_VARIANTS {
        int id PK
        int productId FK
        varchar sku UK
        varchar size
        varchar color
        int stock
        decimal priceOverride
        datetime createdAt
        datetime updatedAt
    }

    CARTS {
        int id PK
        int userId FK_UK
        datetime createdAt
        datetime updatedAt
    }

    CART_ITEMS {
        int id PK
        int cartId FK
        int variantId FK
        int quantity
        datetime createdAt
        datetime updatedAt
    }

    ORDERS {
        int id PK
        int userId FK
        int addressId FK
        varchar orderNumber UK
        varchar recipientName
        varchar recipientPhone
        varchar addressLine
        varchar barangay
        varchar city
        varchar province
        varchar postalCode
        decimal subtotal
        decimal shippingFee
        decimal totalAmount
        enum status
        datetime createdAt
        datetime updatedAt
    }

    ORDER_STATUS_LOGS {
        int id PK
        int orderId FK
        enum fromStatus
        enum toStatus
        int changedBy FK
        datetime changedAt
    }

    ORDER_ITEMS {
        int id PK
        int orderId FK
        int variantId FK
        varchar productName
        varchar sku
        varchar size
        varchar color
        int quantity
        decimal unitPrice
        decimal lineTotal
        datetime createdAt
    }

    PAYMENTS {
        int id PK
        int orderId FK_UK
        enum method
        enum status
        decimal amount
        varchar referenceNumber
        datetime createdAt
        datetime updatedAt
    }

    PAYMENT_PROOFS {
        int id PK
        int paymentId FK
        varchar imageUrl
        varchar publicId
        datetime createdAt
    }

    INVENTORY_MOVEMENTS {
        int id PK
        int variantId FK
        int actorId FK
        enum type
        int quantity
        varchar reason
        datetime createdAt
    }

    REVIEWS {
        int id PK
        int userId FK
        int productId FK
        int rating
        text comment
        datetime createdAt
        datetime updatedAt
    }
```

---

## 3. Relationship summary

| Relationship | Cardinality | Delete rule | Why |
| --- | --- | --- | --- |
| `users` → `addresses` | 1 : N | `CASCADE` | Deleting a user removes their address book. |
| `users` → `carts` | 1 : 1 | `CASCADE` | Each customer has at most one active cart. |
| `users` → `orders` | 1 : N | `RESTRICT` | Orders are financial history and must not disappear with a user. |
| `users` → `reviews` | 1 : N | `CASCADE` | Reviews belong to the account. |
| `users` → `inventory_movements` | 1 : N | `SET NULL` | Keep the stock audit row even if the actor is removed. |
| `users` → `order_status_logs` | 1 : N | `SET NULL` | Keep the status audit row even if the actor is removed. |
| `categories` → `products` | 1 : N | `RESTRICT` | A category with products cannot be deleted silently. |
| `products` → `product_images` | 1 : N | `CASCADE` | Images are owned by the product. |
| `products` → `product_variants` | 1 : N | `RESTRICT` | Variants are referenced by carts, orders, and stock history. |
| `products` → `reviews` | 1 : N | `CASCADE` | Reviews are attached to the product. |
| `carts` → `cart_items` | 1 : N | `CASCADE` | Cart lines are owned by the cart. |
| `product_variants` → `cart_items` | 1 : N | `RESTRICT` | A variant in a cart cannot be deleted. |
| `orders` → `order_items` | 1 : N | `CASCADE` | Order lines are owned by the order. |
| `orders` → `order_status_logs` | 1 : N | `CASCADE` | The audit trail is scoped to its order. |
| `orders` → `payments` | 1 : 1 | `RESTRICT` | Every order has one payment record. |
| `payments` → `payment_proofs` | 1 : N | `CASCADE` | Proof images belong to the payment. |
| `product_variants` → `order_items` | 1 : N | `RESTRICT` | Ordered variants cannot be deleted. |
| `product_variants` → `inventory_movements` | 1 : N | `RESTRICT` | Stock history must remain valid. |
| `addresses` → `orders` | 1 : N | `SET NULL` | The order keeps its address snapshot after the saved address is deleted. |

### Uniqueness rules

| Constraint | Purpose |
| --- | --- |
| `users.email` unique | One account per email. |
| `products.slug` unique | Stable public product URL. |
| `product_variants.sku` unique | One stock-keeping unit per variant. |
| `product_variants(productId, size, color)` unique | No duplicate size/color combination per product. |
| `carts.userId` unique | One cart per customer. |
| `cart_items(cartId, variantId)` unique | One line per variant in a cart; quantity is updated instead of duplicated. |
| `orders.orderNumber` unique | Human-readable order identifier. |
| `payments.orderId` unique | One payment per order. |
| `reviews(userId, productId)` unique | One review per customer per product. |

---

## 4. Data dictionary

### `users`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK, auto-increment. |
| `name` | `VARCHAR(150)` | Required. |
| `email` | `VARCHAR(191)` | Required, unique. |
| `passwordHash` | `VARCHAR(255)` | bcrypt hash; plaintext is never stored. |
| `phone` | `VARCHAR(30)` | Optional. |
| `role` | `ENUM('CUSTOMER','ADMIN','STAFF')` | Defaults to `CUSTOMER`. `ADMIN` has full access; `STAFF` has limited back-office access; self-registration always creates `CUSTOMER`. |
| `isActive` | `BOOLEAN` | Defaults to `true`; inactive accounts cannot authenticate. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `addresses`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `userId` | `INT` | FK → `users.id`, `ON DELETE CASCADE`, indexed. |
| `label` | `VARCHAR(50)` | Optional label such as “Home”. |
| `recipientName` | `VARCHAR(150)` | Required. |
| `phone` | `VARCHAR(30)` | Required. |
| `addressLine` | `VARCHAR(255)` | Required. |
| `barangay` | `VARCHAR(100)` | Required. |
| `city` | `VARCHAR(100)` | Required. |
| `province` | `VARCHAR(100)` | Required. |
| `postalCode` | `VARCHAR(20)` | Required. |
| `isDefault` | `BOOLEAN` | Defaults to `false`. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `categories`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `name` | `VARCHAR(100)` | Required, unique. |
| `slug` | `VARCHAR(120)` | Required, unique. |
| `description` | `TEXT` | Optional. |
| `isActive` | `BOOLEAN` | Defaults to `true`; inactive categories are hidden publicly. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `products`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `categoryId` | `INT` | FK → `categories.id`, `ON DELETE RESTRICT`, indexed. |
| `name` | `VARCHAR(191)` | Required. |
| `slug` | `VARCHAR(220)` | Required, unique. |
| `description` | `TEXT` | Optional. |
| `price` | `DECIMAL(10,2)` | Base price; a variant may override it. |
| `status` | `ENUM('ACTIVE','INACTIVE','ARCHIVED')` | Defaults to `ACTIVE`, indexed. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `product_images`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `productId` | `INT` | FK → `products.id`, `ON DELETE CASCADE`, indexed. |
| `imageUrl` | `VARCHAR(500)` | Cloudinary URL. |
| `publicId` | `VARCHAR(255)` | Cloudinary public id used for deletion. |
| `altText` | `VARCHAR(191)` | Optional accessibility text. |
| `isPrimary` | `BOOLEAN` | Defaults to `false`. |
| `sortOrder` | `INT` | Defaults to `0`. |
| `createdAt` | `DATETIME(3)` | Audit timestamp. |

### `product_variants`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `productId` | `INT` | FK → `products.id`, `ON DELETE RESTRICT`, indexed. |
| `sku` | `VARCHAR(100)` | Required, unique. |
| `size` | `VARCHAR(30)` | Required. |
| `color` | `VARCHAR(50)` | Required. |
| `stock` | `INT` | Defaults to `0`; the source of truth for available stock. |
| `priceOverride` | `DECIMAL(10,2)` | Optional variant price. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |
| Unique | `(productId, size, color)` | Prevents duplicate combinations. |

### `carts`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `userId` | `INT` | FK → `users.id`, `ON DELETE CASCADE`, unique. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `cart_items`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `cartId` | `INT` | FK → `carts.id`, `ON DELETE CASCADE`. |
| `variantId` | `INT` | FK → `product_variants.id`, `ON DELETE RESTRICT`. |
| `quantity` | `INT` | Defaults to `1`. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |
| Unique | `(cartId, variantId)` | One line per variant per cart. |

### `orders`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `userId` | `INT` | FK → `users.id`, `ON DELETE RESTRICT`, indexed. |
| `addressId` | `INT` | FK → `addresses.id`, `ON DELETE SET NULL`, nullable. |
| `orderNumber` | `VARCHAR(50)` | Required, unique. |
| `recipientName` | `VARCHAR(150)` | Snapshot at checkout. |
| `recipientPhone` | `VARCHAR(30)` | Snapshot at checkout. |
| `addressLine` | `VARCHAR(255)` | Snapshot at checkout. |
| `barangay` | `VARCHAR(100)` | Snapshot at checkout. |
| `city` | `VARCHAR(100)` | Snapshot at checkout. |
| `province` | `VARCHAR(100)` | Snapshot at checkout. |
| `postalCode` | `VARCHAR(20)` | Snapshot at checkout. |
| `subtotal` | `DECIMAL(10,2)` | Sum of order line totals. |
| `shippingFee` | `DECIMAL(10,2)` | Defaults to `0`; computed by `fn_shipping_fee`. |
| `totalAmount` | `DECIMAL(10,2)` | `subtotal + shippingFee`. |
| `status` | `ENUM(...)` | Defaults to `PENDING`, indexed. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | `createdAt` is indexed for reports. |

### `order_status_logs`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `orderId` | `INT` | FK → `orders.id`, `ON DELETE CASCADE`, indexed. |
| `fromStatus` | `ENUM(...)` | Nullable; `NULL` means the order was just created. |
| `toStatus` | `ENUM(...)` | Required. |
| `changedBy` | `INT` | FK → `users.id`, `ON DELETE SET NULL`; actor of the change. |
| `changedAt` | `DATETIME(3)` | Defaults to now, indexed. |

This table is written by database triggers, not by application code. It is the
audit trail for the order lifecycle.

### `order_items`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `orderId` | `INT` | FK → `orders.id`, `ON DELETE CASCADE`, indexed. |
| `variantId` | `INT` | FK → `product_variants.id`, `ON DELETE RESTRICT`. |
| `productName` | `VARCHAR(191)` | Snapshot of the product name at purchase time. |
| `sku` | `VARCHAR(100)` | Snapshot of the SKU at purchase time. |
| `size` | `VARCHAR(30)` | Snapshot of the size at purchase time. |
| `color` | `VARCHAR(50)` | Snapshot of the color at purchase time. |
| `quantity` | `INT` | Required. |
| `unitPrice` | `DECIMAL(10,2)` | Price actually charged. |
| `lineTotal` | `DECIMAL(10,2)` | `unitPrice * quantity`. |
| `createdAt` | `DATETIME(3)` | Audit timestamp. |

### `payments`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `orderId` | `INT` | FK → `orders.id`, `ON DELETE RESTRICT`, unique. |
| `method` | `ENUM('COD','GCASH')` | Demo-only payment methods. |
| `status` | `ENUM(...)` | `PENDING`, `AWAITING_VERIFICATION`, `VERIFIED`, `REJECTED`, `PAID`, `REFUNDED`, `CANCELLED`. |
| `amount` | `DECIMAL(10,2)` | Snapshot of the order total. |
| `referenceNumber` | `VARCHAR(100)` | Optional GCash reference. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |

### `payment_proofs`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `paymentId` | `INT` | FK → `payments.id`, `ON DELETE CASCADE`, indexed. |
| `imageUrl` | `VARCHAR(500)` | Cloudinary URL. |
| `publicId` | `VARCHAR(255)` | Cloudinary public id. |
| `createdAt` | `DATETIME(3)` | Audit timestamp. |

### `inventory_movements`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `variantId` | `INT` | FK → `product_variants.id`, `ON DELETE RESTRICT`, indexed. |
| `actorId` | `INT` | FK → `users.id`, `ON DELETE SET NULL`, nullable. |
| `type` | `ENUM('STOCK_IN','STOCK_OUT','ADJUSTMENT','SALE','RETURN')` | Reason category. |
| `quantity` | `INT` | Positive movement quantity. |
| `reason` | `VARCHAR(255)` | Optional human-readable note. |
| `createdAt` | `DATETIME(3)` | Indexed for recent-movement queries. |

### `reviews`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | `INT` | PK. |
| `userId` | `INT` | FK → `users.id`, `ON DELETE CASCADE`. |
| `productId` | `INT` | FK → `products.id`, `ON DELETE CASCADE`, indexed. |
| `rating` | `INT` | 1–5, validated by the API. |
| `comment` | `TEXT` | Optional. |
| `createdAt`, `updatedAt` | `DATETIME(3)` | Audit timestamps. |
| Unique | `(userId, productId)` | One review per customer per product. |

---

## 5. Normalization: from a spreadsheet to 3NF

### 5.1 Unnormalized form (UNF)

A single order spreadsheet row would look like this:

| orderNumber | customer | customerEmail | address | items | payment |
| --- | --- | --- | --- | --- | --- |
| ORD-001 | Maria Santos | maria@example.com | 12 Rizal St, Makati | `TEE-M-BLK x2 @499; TOTE-OS-NAT x1 @699` | GCash / PAID |

Problems:

- `items` is a repeating group with multiple products in one cell.
- Customer, address, product, and payment facts are mixed into one row.
- Updating a customer email would require changing many order rows.
- Deleting an order could accidentally delete the only copy of customer data.

### 5.2 First Normal Form (1NF) — atomic values

Rule: every column contains one atomic value, and each row is unique.

Changes:

- Split each order line into its own row: one row per ordered variant.
- Give every table a primary key (`id`).
- Replace the combined `items` cell with `order_items(orderId, variantId,
  quantity, unitPrice, lineTotal)`.

Result: `orders` and `order_items` are now separate relations, and no cell holds
a list.

### 5.3 Second Normal Form (2NF) — no partial dependency

Rule: the table is in 1NF, and every non-key attribute depends on the **whole**
primary key.

`order_items` has the candidate key `(orderId, variantId)`. In the UNF design,
product name, size, color, and price were stored with the line. Product name and
size/color depend on `variantId` alone, not on the whole order line, so they were
moved to `products` and `product_variants`.

Result:

- `products` owns product-level attributes: name, slug, description, base price,
  status, category.
- `product_variants` owns variant-level attributes: SKU, size, color, stock,
  price override.
- `order_items` keeps the quantity and the **historical** price/name snapshot.

### 5.4 Third Normal Form (3NF) — no transitive dependency

Rule: the table is in 2NF, and no non-key attribute depends on another non-key
attribute.

Changes:

- `categoryName` was removed from `products`; `categoryId` references
  `categories`, so category details depend on the category key, not the product.
- Customer name/email/phone were removed from `orders`; `userId` references
  `users`.
- The saved address was moved to `addresses`, referenced by `addressId`.
- Payment method, status, reference number, and amount were moved to `payments`,
  referenced by `orderId`.
- Stock was moved to `product_variants`; stock changes are recorded in
  `inventory_movements`.

Result: every non-key column depends on **the key, the whole key, and nothing but
the key**.

### 5.5 Final normal form

The operational tables are in 3NF. The schema also satisfies the practical
requirements of BCNF because the determinants used by the application
(`id`, `email`, `slug`, `sku`, `orderNumber`, `cartId+variantId`,
`userId+productId`) are candidate keys.

---

## 6. Intentional denormalization (snapshots)

A normalized schema answers “what is true now?”. An order also needs to answer
“what was true when the customer bought?”. For that reason, a few columns are
**deliberately copied** into order history:

| Snapshot | Where | Why it is intentional |
| --- | --- | --- |
| `productName`, `sku`, `size`, `color` | `order_items` | If a product is renamed or a variant is retired, the receipt must still show what was bought. |
| `unitPrice`, `lineTotal` | `order_items` | A later price change must not rewrite past revenue. |
| `recipientName`, `recipientPhone`, full address | `orders` | Deleting or editing a saved address must not change where a past order was shipped. |
| `amount` | `payments` | The payment record keeps the amount that was actually charged. |

These are not normalization mistakes: they are **historical facts**. The live
catalog remains normalized, and the duplicated values are write-once snapshots
taken at checkout.

---

## 7. Indexes and integrity

- Foreign keys protect every relationship listed above.
- Unique indexes protect natural keys (`email`, `slug`, `sku`, `orderNumber`)
  and business rules (`cart_items`, `reviews`, `product_variants`).
- Report and lookup indexes exist on `orders(status)`, `orders(createdAt)`,
  `orders(userId)`, `order_status_logs(orderId)`, `order_status_logs(changedAt)`,
  `inventory_movements(createdAt)`, and the foreign-key columns used by joins.
- `DECIMAL(10,2)` is used for money; floating-point types are avoided.
- Checkout uses a conditional `UPDATE ... WHERE stock >= quantity` inside a
  transaction to prevent overselling under concurrency.

---

## 8. Where the design is used

| Design element | Application evidence |
| --- | --- |
| `orders` + `order_items` | Checkout creates both in one Prisma transaction. |
| `order_status_logs` | Written automatically by `trg_orders_status_insert` and `trg_orders_status_update`. |
| `inventory_movements` | Written on checkout, cancellation, stock-in, and adjustment. |
| `vw_*` views | Read-only reporting objects granted to `jcm_report`; verified by `npm run db:verify-security`. |
| `fn_shipping_fee` | Called by checkout and by `vw_order_financials`. |
| `sp_sales_summary` | Parameterized reporting procedure granted to `jcm_report`. |
| `jcm_report` account | Reads only the reporting views; verified by `npm run db:verify-security`. |
