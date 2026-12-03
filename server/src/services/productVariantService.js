import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";

const productVariantInclude = {
  product: { select: { id: true, name: true, slug: true } },
};

export const createProductVariant = async (data) => {
  return prisma.productVariant.create({
    data,
    include: productVariantInclude,
  });
};

export const getAllProductVariants = async ({ productId } = {}) => {
  return prisma.productVariant.findMany({
    where: productId ? { productId } : undefined,
    include: productVariantInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getProductVariantById = async (id) => {
  return prisma.productVariant.findUniqueOrThrow({
    where: { id },
    include: productVariantInclude,
  });
};

export const updateProductVariant = async (id, data) => {
  return prisma.productVariant.update({
    where: { id },
    data,
    include: productVariantInclude,
  });
};

export const deleteProductVariant = async (id) => {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUniqueOrThrow({
      where: { id },
      select: { sku: true },
    });

    const orderItemCount = await tx.orderItem.count({
      where: { variantId: id },
    });

    if (orderItemCount > 0) {
      throw httpError(
        409,
        `Cannot delete variant ${variant.sku} because it appears in ${orderItemCount} order item(s). Set its stock to 0 instead.`,
      );
    }

    await tx.cartItem.deleteMany({ where: { variantId: id } });
    await tx.inventoryMovement.deleteMany({ where: { variantId: id } });

    return tx.productVariant.delete({ where: { id } });
  });
};
