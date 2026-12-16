import { prisma } from "../config/database.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 365;

const startOfUtcDay = (date) =>
  new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );

const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

const dateKey = (date) => date.toISOString().slice(0, 10);

const sum = (values) =>
  values.reduce((total, value) => total + Number(value), 0);

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

export const getDashboardSummary = async () => {
  const [revenue, totalOrders, totalProducts, totalCustomers, lowStock, recentOrders] =
    await Promise.all([
      prisma.order.aggregate({
        where: { status: "DELIVERED" },
        _sum: { totalAmount: true },
      }),
      prisma.order.count(),
      prisma.product.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.productVariant.findMany({
        where: { stock: { lte: 5 } },
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          stock: true,
          product: { select: { name: true } },
        },
        orderBy: { stock: "asc" },
        take: 6,
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          user: { select: { name: true } },
        },
      }),
    ]);

  return {
    revenue: Number(revenue._sum.totalAmount ?? 0),
    totalOrders,
    totalProducts,
    totalCustomers,
    lowStock: lowStock.map((variant) => ({
      id: variant.id,
      name: variant.product?.name ?? "Unknown product",
      sku: variant.sku,
      variant: `${variant.size}/${variant.color}`,
      stock: variant.stock,
    })),
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customer: order.user?.name ?? "Deleted customer",
      status: order.status,
      totalAmount: Number(order.totalAmount),
      createdAt: order.createdAt,
    })),
  };
};

export const getSalesTrend = async ({ days = 30 } = {}) => {
  const safeDays = Math.min(Math.max(Number(days) || 30, 1), MAX_DAYS);
  const today = startOfUtcDay(new Date());
  const rangeStart = addDays(today, -(safeDays - 1));
  const rangeEnd = addDays(today, 1);

  const orders = await prisma.order.findMany({
    where: {
      createdAt: { gte: rangeStart, lt: rangeEnd },
      status: { not: "CANCELLED" },
    },
    select: {
      totalAmount: true,
      createdAt: true,
    },
  });

  const buckets = new Map();

  for (let index = 0; index < safeDays; index += 1) {
    const key = dateKey(addDays(rangeStart, index));
    buckets.set(key, { date: key, revenue: 0, orders: 0 });
  }

  for (const order of orders) {
    const bucket = buckets.get(dateKey(order.createdAt));
    if (!bucket) continue;

    bucket.revenue += Number(order.totalAmount);
    bucket.orders += 1;
  }

  const salesByDay = [...buckets.values()];
  const grossSales = sum(salesByDay.map((day) => day.revenue));
  const totalOrders = orders.length;

  return {
    range: {
      days: safeDays,
      from: dateKey(rangeStart),
      to: dateKey(today),
    },
    updatedAt: new Date().toISOString(),
    summary: {
      grossSales,
      totalOrders,
      averageOrderValue: totalOrders ? grossSales / totalOrders : 0,
    },
    salesByDay,
  };
};

export const getSalesReport = async ({ days = 30 } = {}) => {
  const safeDays = Math.min(Math.max(Number(days) || 30, 1), MAX_DAYS);
  const today = startOfUtcDay(new Date());
  const rangeStart = addDays(today, -(safeDays - 1));
  const rangeEnd = addDays(today, 1);

  const [orders, orderItems, lowStock] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: rangeStart, lt: rangeEnd } },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        userId: true,
        user: { select: { name: true } },
        payment: { select: { method: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: rangeStart, lt: rangeEnd },
          status: { not: "CANCELLED" },
        },
      },
      select: {
        variantId: true,
        sku: true,
        productName: true,
        size: true,
        color: true,
        quantity: true,
        lineTotal: true,
      },
    }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 5 } },
      select: {
        id: true,
        sku: true,
        size: true,
        color: true,
        stock: true,
        product: { select: { name: true } },
      },
      orderBy: { stock: "asc" },
      take: 5,
    }),
  ]);

  const completedOrders = orders.filter(
    (order) => order.status !== "CANCELLED",
  );

  const grossSales = sum(completedOrders.map((order) => order.totalAmount));
  const collectedRevenue = sum(
    completedOrders
      .filter((order) => order.payment?.status === "PAID")
      .map((order) => order.totalAmount),
  );

  const totalOrders = completedOrders.length;
  const itemsSold = sum(orderItems.map((item) => item.quantity));
  const uniqueCustomers = new Set(
    completedOrders.map((order) => order.userId),
  ).size;
  const averageOrderValue = totalOrders ? grossSales / totalOrders : 0;

  // Daily buckets so the chart always has one point per day in the range,
  // including days with no orders.
  const buckets = new Map();

  for (let index = 0; index < safeDays; index += 1) {
    const key = dateKey(addDays(rangeStart, index));
    buckets.set(key, { date: key, revenue: 0, orders: 0 });
  }

  for (const order of completedOrders) {
    const bucket = buckets.get(dateKey(order.createdAt));
    if (!bucket) continue;

    bucket.revenue += Number(order.totalAmount);
    bucket.orders += 1;
  }

  const statusCounts = {};

  for (const order of orders) {
    statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
  }

  const statusBreakdown = ORDER_STATUSES.map((status) => ({
    status,
    count: statusCounts[status] ?? 0,
  }));

  const paymentMethods = {};

  for (const order of completedOrders) {
    const method = order.payment?.method ?? "COD";

    if (!paymentMethods[method]) {
      paymentMethods[method] = { method, orders: 0, collected: 0 };
    }

    paymentMethods[method].orders += 1;

    if (order.payment?.status === "PAID") {
      paymentMethods[method].collected += Number(order.totalAmount);
    }
  }

  const productTotals = new Map();

  for (const item of orderItems) {
    const current = productTotals.get(item.variantId) ?? {
      variantId: item.variantId,
      sku: item.sku,
      productName: item.productName,
      variant: `${item.size}/${item.color}`,
      quantity: 0,
      revenue: 0,
    };

    current.quantity += item.quantity;
    current.revenue += Number(item.lineTotal);

    productTotals.set(item.variantId, current);
  }

  const topProducts = [...productTotals.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const recentOrders = orders.slice(0, 6).map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    customer: order.user?.name ?? "Deleted customer",
    status: order.status,
    paymentStatus: order.payment?.status ?? null,
    paymentMethod: order.payment?.method ?? null,
    totalAmount: Number(order.totalAmount),
    createdAt: order.createdAt,
  }));

  return {
    range: {
      days: safeDays,
      from: dateKey(rangeStart),
      to: dateKey(today),
    },
    summary: {
      grossSales,
      collectedRevenue,
      totalOrders,
      averageOrderValue,
      itemsSold,
      uniqueCustomers,
      cancelledOrders: orders.length - totalOrders,
    },
    salesByDay: [...buckets.values()],
    statusBreakdown,
    paymentBreakdown: Object.values(paymentMethods),
    topProducts,
    recentOrders,
    lowStock: lowStock.map((variant) => ({
      id: variant.id,
      name: variant.product?.name ?? "Unknown product",
      sku: variant.sku,
      variant: `${variant.size}/${variant.color}`,
      stock: variant.stock,
    })),
  };
};
