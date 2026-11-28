import { prisma } from "../config/database.js";
import { slugify } from "../utils/helpers.js";

export const createCategory = async (data) => {
  return prisma.category.create({
    data: {
      ...data,
      slug: data.slug ?? slugify(data.name),
    },
  });
};

export const getAllCategories = async ({ includeInactive = false } = {}) => {
  return prisma.category.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: {
      _count: { select: { products: true } },
    },
    orderBy: { createdAt: "desc" },
  });
};

export const getCategoryById = async (id, { includeInactive = false } = {}) => {
  return prisma.category.findFirstOrThrow({
    where: {
      id,
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      _count: { select: { products: true } },
      products: true,
    },
  });
};

export const updateCategory = async (id, data) => {
  const updateData = { ...data };

  // Keep the unique slug in sync when the name changes and no slug is given.
  if (data.name && !data.slug) {
    updateData.slug = slugify(data.name);
  }

  return prisma.category.update({
    where: { id },
    data: updateData,
  });
};

export const deleteCategory = async (id) => {
  const category = await prisma.category.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { products: true } } },
  });

  if (category._count.products > 0) {
    const error = new Error(
      `Cannot delete "${category.name}" because it still has ${category._count.products} product(s). Deactivate it instead.`,
    );
    error.status = 409;
    throw error;
  }

  return prisma.category.delete({ where: { id } });
};
