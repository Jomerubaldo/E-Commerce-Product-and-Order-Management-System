import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";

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

export const getAllInventoryMovements = async ({ variantId } = {}) => {
  return prisma.inventoryMovement.findMany({
    where: variantId ? { variantId } : undefined,
    include: inventoryMovementInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getInventoryMovementById = async (id) => {
  return prisma.inventoryMovement.findUniqueOrThrow({
    where: { id },
    include: inventoryMovementInclude,
  });
};
