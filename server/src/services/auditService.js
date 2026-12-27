import { prisma } from "../config/database.js";
import { getPagination } from "../utils/pagination.js";

const actorSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
};

const orderStatusInclude = {
  order: { select: { id: true, orderNumber: true } },
  actor: { select: actorSelect },
};

const inventoryMovementInclude = {
  variant: {
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      product: { select: { id: true, name: true, slug: true } },
    },
  },
  actor: { select: actorSelect },
};

const normalizeOrderStatusLog = (log) => ({
  id: `order-status-${log.id}`,
  type: "ORDER_STATUS",
  timestamp: log.changedAt,
  actor: log.actor,
  order: log.order,
  fromStatus: log.fromStatus,
  toStatus: log.toStatus,
});

const normalizeInventoryMovement = (movement) => ({
  id: `inventory-${movement.id}`,
  type: "INVENTORY",
  timestamp: movement.createdAt,
  actor: movement.actor,
  variant: movement.variant,
  movementType: movement.type,
  quantity: movement.quantity,
  reason: movement.reason,
});

export const getOrderStatusAudit = async ({
  search,
  page,
  limit,
} = {}) => {
  const where = {};
  const term = search ? String(search).trim() : "";

  if (term) {
    where.OR = [
      { order: { orderNumber: { contains: term } } },
      { actor: { name: { contains: term } } },
      { actor: { email: { contains: term } } },
    ];
  }

  const pagination = getPagination({ page, limit });

  const [logs, total] = await prisma.$transaction([
    prisma.orderStatusLog.findMany({
      where,
      include: orderStatusInclude,
      orderBy: { changedAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.orderStatusLog.count({ where }),
  ]);

  return {
    items: logs.map(normalizeOrderStatusLog),
    total,
  };
};

export const getInventoryAudit = async ({ search, page, limit } = {}) => {
  const where = {};
  const term = search ? String(search).trim() : "";

  if (term) {
    where.OR = [
      { reason: { contains: term } },
      { variant: { sku: { contains: term } } },
      { variant: { product: { name: { contains: term } } } },
      { actor: { name: { contains: term } } },
      { actor: { email: { contains: term } } },
    ];
  }

  const pagination = getPagination({ page, limit });

  const [movements, total] = await prisma.$transaction([
    prisma.inventoryMovement.findMany({
      where,
      include: inventoryMovementInclude,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.inventoryMovement.count({ where }),
  ]);

  return {
    items: movements.map(normalizeInventoryMovement),
    total,
  };
};
