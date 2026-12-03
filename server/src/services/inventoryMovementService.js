import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";
import { getPagination } from "../utils/pagination.js";

const inventoryMovementInclude = {
  variant: { include: { product: true } },
  actor: { select: { id: true, name: true, email: true } },
};

export const createInventoryMovement = async (
  actorId,
  { variantId, type, quantity, reason },
) => {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
    });

    if (!variant) {
      throw httpError(404, "Product variant not found.");
    }

    if (type !== "ADJUSTMENT" && quantity < 1) {
      throw httpError(400, "Quantity must be at least 1 for this movement type.");
    }

    let newStock;

    switch (type) {
      case "STOCK_IN":
      case "RETURN":
        newStock = variant.stock + quantity;
        break;
      case "STOCK_OUT":
      case "SALE":
        newStock = variant.stock - quantity;

        if (newStock < 0) {
          throw httpError(
            409,
            `Not enough stock. Current stock is ${variant.stock}.`,
          );
        }
        break;
      case "ADJUSTMENT":
        newStock = quantity;
        break;
      default:
        throw httpError(400, "Invalid inventory movement type.");
    }

    await tx.productVariant.update({
      where: { id: variantId },
      data: { stock: newStock },
    });

    return tx.inventoryMovement.create({
      data: { variantId, actorId, type, quantity, reason },
      include: inventoryMovementInclude,
    });
  });
};

export const getAllInventoryMovements = async ({
  variantId,
  search,
  page,
  limit,
} = {}) => {
  const where = {};

  if (variantId) {
    where.variantId = variantId;
  }

  if (search) {
    const term = String(search).trim();

    if (term) {
      where.OR = [
        { reason: { contains: term } },
        { variant: { sku: { contains: term } } },
        { variant: { product: { name: { contains: term } } } },
      ];
    }
  }

  const pagination = getPagination({ page, limit });

  const [items, total] = await prisma.$transaction([
    prisma.inventoryMovement.findMany({
      where,
      include: inventoryMovementInclude,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.inventoryMovement.count({ where }),
  ]);

  return { items, total };
};

export const getInventoryMovementById = async (id) => {
  return prisma.inventoryMovement.findUniqueOrThrow({
    where: { id },
    include: inventoryMovementInclude,
  });
};
