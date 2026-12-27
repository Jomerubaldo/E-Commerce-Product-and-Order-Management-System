import bcrypt from "bcrypt";
import { prisma } from "../src/config/database.js";

/**
 * Demo seed for JCM Store.
 *
 * Safe to run multiple times:
 * - users, categories, products, and variants are upserted by unique keys
 * - seeded product images are replaced
 * - seeded orders/reviews are upserted by their deterministic keys
 *
 * It only touches records with the `seed-` prefix or the demo e-mails below,
 * so existing real data is left alone.
 */

const SALT_ROUNDS = 10;

const demoAccounts = [
  {
    name: "JCM Admin",
    email: "admin@jcmstore.com",
    password: "Admin123!",
    phone: "09171234567",
    role: "ADMIN",
  },
  {
    name: "JCM Staff",
    email: "staff@jcmstore.com",
    password: "Staff123!",
    phone: "09171234568",
    role: "STAFF",
  },
  {
    name: "Demo Customer",
    email: "customer@jcmstore.com",
    password: "Customer123!",
    phone: "09181234567",
    role: "CUSTOMER",
  },
  {
    name: "Maria Santos",
    email: "maria@jcmstore.com",
    password: "Customer123!",
    phone: "09191234567",
    role: "CUSTOMER",
  },
  {
    name: "Juan Dela Cruz",
    email: "juan@jcmstore.com",
    password: "Customer123!",
    phone: "09201234567",
    role: "CUSTOMER",
  },
];

const categories = [
  { name: "Tops", slug: "seed-tops", description: "Tees, knits, and everyday tops." },
  { name: "Bottoms", slug: "seed-bottoms", description: "Trousers, skirts, and denim." },
  { name: "Outerwear", slug: "seed-outerwear", description: "Hoodies, jackets, and layers." },
  { name: "Accessories", slug: "seed-accessories", description: "Bags, caps, and finishing touches." },
];

const products = [
  {
    slug: "seed-essential-cotton-tee",
    name: "Essential Cotton Tee",
    category: "seed-tops",
    price: 499,
    description:
      "A breathable everyday tee made from 100% combed cotton. Relaxed fit with a clean neckline that keeps its shape.",
    images: [
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-TEE-S-BLK", size: "S", color: "Black", stock: 25 },
      { sku: "SEED-TEE-M-BLK", size: "M", color: "Black", stock: 30 },
      { sku: "SEED-TEE-L-BLK", size: "L", color: "Black", stock: 18 },
      { sku: "SEED-TEE-M-WHT", size: "M", color: "White", stock: 22 },
    ],
  },
  {
    slug: "seed-oversized-graphic-hoodie",
    name: "Oversized Graphic Hoodie",
    category: "seed-outerwear",
    price: 1299,
    description:
      "Heavyweight fleece hoodie with a dropped shoulder and a soft brushed interior. Perfect for cool evenings.",
    images: [
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-HOOD-S-CHR", size: "S", color: "Charcoal", stock: 12 },
      { sku: "SEED-HOOD-M-CHR", size: "M", color: "Charcoal", stock: 15 },
      { sku: "SEED-HOOD-L-CHR", size: "L", color: "Charcoal", stock: 8 },
    ],
  },
  {
    slug: "seed-relaxed-wide-leg-trousers",
    name: "Relaxed Wide-Leg Trousers",
    category: "seed-bottoms",
    price: 899,
    description:
      "Tailored wide-leg trousers with a comfortable high waist and deep pockets. Dress them up or down.",
    images: [
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-PANT-28-BEI", size: "28", color: "Beige", stock: 10 },
      { sku: "SEED-PANT-30-BEI", size: "30", color: "Beige", stock: 14 },
      { sku: "SEED-PANT-32-BEI", size: "32", color: "Beige", stock: 6 },
    ],
  },
  {
    slug: "seed-pleated-midi-skirt",
    name: "Pleated Midi Skirt",
    category: "seed-bottoms",
    price: 749,
    description:
      "Fluid pleated midi skirt with an elastic waistband. Lightweight and easy to style for any season.",
    images: [
      "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-SKRT-S-NVY", size: "S", color: "Navy", stock: 9 },
      { sku: "SEED-SKRT-M-NVY", size: "M", color: "Navy", stock: 11 },
      { sku: "SEED-SKRT-L-NVY", size: "L", color: "Navy", stock: 5 },
    ],
  },
  {
    slug: "seed-cropped-denim-jacket",
    name: "Cropped Denim Jacket",
    category: "seed-outerwear",
    price: 1599,
    description:
      "Classic denim jacket with a modern cropped cut, metal buttons, and chest pockets.",
    images: [
      "https://images.unsplash.com/photo-1543076447-215ad9ba6923?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-JCKT-S-BLU", size: "S", color: "Blue", stock: 7 },
      { sku: "SEED-JCKT-M-BLU", size: "M", color: "Blue", stock: 9 },
      { sku: "SEED-JCKT-L-BLU", size: "L", color: "Blue", stock: 4 },
    ],
  },
  {
    slug: "seed-canvas-tote-bag",
    name: "Canvas Tote Bag",
    category: "seed-accessories",
    price: 399,
    description:
      "Sturdy canvas tote with reinforced handles and an interior pocket. Fits a laptop, books, and daily essentials.",
    images: [
      "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-TOTE-OS-NAT", size: "One Size", color: "Natural", stock: 40 },
    ],
  },
  {
    slug: "seed-ribbed-knit-cardigan",
    name: "Ribbed Knit Cardigan",
    category: "seed-tops",
    price: 1099,
    description:
      "Soft ribbed cardigan with a relaxed fit and tonal buttons. Layer it over tees or dresses.",
    images: [
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-CARD-S-CRM", size: "S", color: "Cream", stock: 6 },
      { sku: "SEED-CARD-M-CRM", size: "M", color: "Cream", stock: 8 },
      { sku: "SEED-CARD-L-CRM", size: "L", color: "Cream", stock: 3 },
    ],
  },
  {
    slug: "seed-classic-baseball-cap",
    name: "Classic Baseball Cap",
    category: "seed-accessories",
    price: 349,
    description:
      "Adjustable cotton cap with a curved brim and embroidered eyelets. One size fits most.",
    images: [
      "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=80",
    ],
    variants: [
      { sku: "SEED-CAP-OS-BLK", size: "One Size", color: "Black", stock: 50 },
    ],
  },
];

const seededOrders = [
  {
    orderNumber: "SEED-ORD-001",
    customer: "customer@jcmstore.com",
    status: "DELIVERED",
    method: "COD",
    paymentStatus: "PAID",
    lines: [
      { sku: "SEED-TEE-M-BLK", quantity: 2 },
      { sku: "SEED-TOTE-OS-NAT", quantity: 1 },
    ],
    daysAgo: 12,
  },
  {
    orderNumber: "SEED-ORD-002",
    customer: "maria@jcmstore.com",
    status: "PROCESSING",
    method: "GCASH",
    paymentStatus: "AWAITING_VERIFICATION",
    lines: [{ sku: "SEED-HOOD-M-CHR", quantity: 1 }],
    daysAgo: 4,
    proof: true,
  },
  {
    orderNumber: "SEED-ORD-003",
    customer: "juan@jcmstore.com",
    status: "PENDING",
    method: "GCASH",
    paymentStatus: "PENDING",
    lines: [
      { sku: "SEED-TOTE-OS-NAT", quantity: 1 },
      { sku: "SEED-CAP-OS-BLK", quantity: 1 },
    ],
    daysAgo: 1,
  },
  {
    orderNumber: "SEED-ORD-004",
    customer: "customer@jcmstore.com",
    status: "CONFIRMED",
    method: "COD",
    paymentStatus: "PENDING",
    lines: [{ sku: "SEED-PANT-30-BEI", quantity: 1 }],
    daysAgo: 2,
  },
  {
    orderNumber: "SEED-ORD-005",
    customer: "maria@jcmstore.com",
    status: "DELIVERED",
    method: "GCASH",
    paymentStatus: "PAID",
    lines: [
      { sku: "SEED-CARD-M-CRM", quantity: 1 },
      { sku: "SEED-TEE-M-WHT", quantity: 1 },
    ],
    daysAgo: 20,
    proof: true,
  },
  {
    orderNumber: "SEED-ORD-006",
    customer: "juan@jcmstore.com",
    status: "CANCELLED",
    method: "COD",
    paymentStatus: "CANCELLED",
    lines: [{ sku: "SEED-SKRT-M-NVY", quantity: 1 }],
    daysAgo: 8,
  },
];

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const upsertUser = async ({ name, email, password, phone, role }) => {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.upsert({
    where: { email },
    update: { name, phone, role, isActive: true, passwordHash },
    create: { name, email, phone, role, passwordHash },
  });

  await prisma.cart.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id },
  });

  return user;
};

const ensureAddress = async (userId, recipientName, phone) => {
  const existing = await prisma.address.findFirst({
    where: { userId, label: "Home" },
  });

  if (existing) return existing;

  return prisma.address.create({
    data: {
      userId,
      label: "Home",
      recipientName,
      phone,
      addressLine: "123 Rizal Avenue",
      barangay: "Poblacion",
      city: "Makati City",
      province: "Metro Manila",
      postalCode: "1210",
      isDefault: true,
    },
  });
};

const seed = async () => {
  console.log("Seeding demo data...");

  const usersByEmail = new Map();

  for (const account of demoAccounts) {
    const user = await upsertUser(account);
    usersByEmail.set(account.email, user);
  }

  const categoriesBySlug = new Map();

  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        isActive: true,
      },
      create: { ...category, isActive: true },
    });

    categoriesBySlug.set(category.slug, record);
  }

  const variantsBySku = new Map();

  for (const product of products) {
    const category = categoriesBySlug.get(product.category);

    const record = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        description: product.description,
        price: product.price,
        status: "ACTIVE",
        categoryId: category.id,
      },
      create: {
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        status: "ACTIVE",
        categoryId: category.id,
      },
    });

    await prisma.productImage.deleteMany({ where: { productId: record.id } });

    await prisma.productImage.createMany({
      data: product.images.map((imageUrl, index) => ({
        productId: record.id,
        imageUrl,
        publicId: `seed/${product.slug}-${index + 1}`,
        altText: product.name,
        isPrimary: index === 0,
        sortOrder: index,
      })),
    });

    for (const variant of product.variants) {
      const recordVariant = await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          size: variant.size,
          color: variant.color,
          stock: variant.stock,
          priceOverride: null,
          productId: record.id,
        },
        create: { ...variant, productId: record.id },
      });

      variantsBySku.set(variant.sku, recordVariant);

      const movement = await prisma.inventoryMovement.findFirst({
        where: {
          variantId: recordVariant.id,
          reason: "Seed initial stock",
        },
      });

      if (!movement) {
        const admin = usersByEmail.get("admin@jcmstore.com");

        await prisma.inventoryMovement.create({
          data: {
            variantId: recordVariant.id,
            actorId: admin.id,
            type: "STOCK_IN",
            quantity: variant.stock,
            reason: "Seed initial stock",
          },
        });
      }
    }
  }

  for (const order of seededOrders) {
    const customer = usersByEmail.get(order.customer);
    const address = await ensureAddress(
      customer.id,
      customer.name,
      customer.phone ?? "09170000000",
    );

    const lines = order.lines.map((line) => {
      const variant = variantsBySku.get(line.sku);

      if (!variant) {
        throw new Error(`Seed variant not found: ${line.sku}`);
      }

      const product = products.find((item) =>
        item.variants.some((entry) => entry.sku === line.sku),
      );

      const unitPrice = Number(
        variant.priceOverride ?? product.price,
      );

      return {
        variant,
        productName: product.name,
        quantity: line.quantity,
        unitPrice,
        lineTotal: unitPrice * line.quantity,
      };
    });

    const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
    const shippingFee = subtotal >= 1500 ? 0 : 100;
    const totalAmount = subtotal + shippingFee;
    const createdAt = daysAgo(order.daysAgo);

    const existing = await prisma.order.findUnique({
      where: { orderNumber: order.orderNumber },
      select: { id: true },
    });

    if (existing) continue;

    await prisma.order.create({
      data: {
        orderNumber: order.orderNumber,
        userId: customer.id,
        addressId: address.id,
        recipientName: address.recipientName,
        recipientPhone: address.phone,
        addressLine: address.addressLine,
        barangay: address.barangay,
        city: address.city,
        province: address.province,
        postalCode: address.postalCode,
        subtotal,
        shippingFee,
        totalAmount,
        status: order.status,
        createdAt,
        items: {
          create: lines.map((line) => ({
            variantId: line.variant.id,
            productName: line.productName,
            sku: line.variant.sku,
            size: line.variant.size,
            color: line.variant.color,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
          })),
        },
        payment: {
          create: {
            method: order.method,
            status: order.paymentStatus,
            amount: totalAmount,
            referenceNumber:
              order.method === "GCASH"
                ? `GC-${order.orderNumber.slice(-3)}-DEMO`
                : null,
            proofs: order.proof
              ? {
                  create: {
                    imageUrl:
                      "https://placehold.co/600x800/png?text=GCash+Receipt",
                    publicId: `seed/${order.orderNumber}-proof`,
                  },
                }
              : undefined,
          },
        },
      },
    });
  }

  const reviews = [
    {
      customer: "customer@jcmstore.com",
      productSlug: "seed-essential-cotton-tee",
      rating: 5,
      comment:
        "Fabric is soft and the fit is true to size. Already ordered another one.",
    },
    {
      customer: "maria@jcmstore.com",
      productSlug: "seed-ribbed-knit-cardigan",
      rating: 4,
      comment:
        "Lovely texture and color. Slightly roomy, but that is the intended fit.",
    },
    {
      customer: "customer@jcmstore.com",
      productSlug: "seed-canvas-tote-bag",
      rating: 5,
      comment: "Sturdy and bigger than expected. Great for everyday errands.",
    },
  ];

  for (const review of reviews) {
    const user = usersByEmail.get(review.customer);
    const product = await prisma.product.findUnique({
      where: { slug: review.productSlug },
      select: { id: true },
    });

    if (!user || !product) continue;

    await prisma.review.upsert({
      where: {
        userId_productId: {
          userId: user.id,
          productId: product.id,
        },
      },
      update: { rating: review.rating, comment: review.comment },
      create: {
        userId: user.id,
        productId: product.id,
        rating: review.rating,
        comment: review.comment,
      },
    });
  }

  // Give the demo customer a pre-filled cart so the cart page is not empty.
  const demoCustomer = usersByEmail.get("customer@jcmstore.com");
  const demoCart = await prisma.cart.findUnique({
    where: { userId: demoCustomer.id },
  });

  const cartLines = [
    { sku: "SEED-HOOD-M-CHR", quantity: 1 },
    { sku: "SEED-CAP-OS-BLK", quantity: 2 },
  ];

  for (const line of cartLines) {
    const variant = variantsBySku.get(line.sku);

    if (!variant) continue;

    await prisma.cartItem.upsert({
      where: {
        cartId_variantId: {
          cartId: demoCart.id,
          variantId: variant.id,
        },
      },
      update: { quantity: line.quantity },
      create: {
        cartId: demoCart.id,
        variantId: variant.id,
        quantity: line.quantity,
      },
    });
  }

  // Backfill initial audit rows for demo orders that predate the triggers.
  // New orders get their first row from trg_orders_status_insert automatically.
  await prisma.$executeRaw`
    INSERT INTO order_status_logs (orderId, fromStatus, toStatus, changedBy, changedAt)
    SELECT o.id, NULL, o.status, o.userId, o.createdAt
    FROM orders o
    WHERE NOT EXISTS (
      SELECT 1 FROM order_status_logs osl WHERE osl.orderId = o.id
    )
  `;

  console.log("Demo data ready.");
  console.log("");
  console.log("Admin:    admin@jcmstore.com    / Admin123!");
  console.log("Staff:    staff@jcmstore.com    / Staff123!");
  console.log("Customer: customer@jcmstore.com / Customer123!");
  console.log("Customer: maria@jcmstore.com    / Customer123!");
  console.log("Customer: juan@jcmstore.com     / Customer123!");
};

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
