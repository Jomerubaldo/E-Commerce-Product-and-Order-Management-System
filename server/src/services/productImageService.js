import { prisma } from "../config/database.js";

const productImageInclude = {
  product: { select: { id: true, name: true, slug: true } },
};

export const createProductImage = async (data) => {
  return prisma.$transaction(async (tx) => {
    const existingCount = await tx.productImage.count({
      where: { productId: data.productId },
    });

    // The first image for a product always becomes primary so the storefront,
    // cart, and order history have a picture even if the admin forgets.
    const isPrimary = data.isPrimary === true || existingCount === 0;

    if (isPrimary) {
      await tx.productImage.updateMany({
        where: { productId: data.productId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return tx.productImage.create({
      data: { ...data, isPrimary },
      include: productImageInclude,
    });
  });
};

export const getAllProductImages = async ({ productId } = {}) => {
  return prisma.productImage.findMany({
    where: productId ? { productId } : undefined,
    include: productImageInclude,
    orderBy: [{ productId: "asc" }, { sortOrder: "asc" }],
  });
};

export const getProductImageById = async (id) => {
  return prisma.productImage.findUniqueOrThrow({
    where: { id },
    include: productImageInclude,
  });
};

export const updateProductImage = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.productImage.findUniqueOrThrow({ where: { id } });

    if (data.isPrimary === true) {
      await tx.productImage.updateMany({
        where: { productId: existing.productId, isPrimary: true, NOT: { id } },
        data: { isPrimary: false },
      });
    }

    return tx.productImage.update({
      where: { id },
      data,
      include: productImageInclude,
    });
  });
};

export const deleteProductImage = async (id) => {
  return prisma.productImage.delete({ where: { id } });
};
