import { prisma } from "../config/database.js";
import { slugify } from "../utils/helpers.js";

const productInclude = {
  category: true,
  images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
  variants: { orderBy: { id: "asc" } },
  _count: { select: { reviews: true } },
};

const productDetailInclude = {
  ...productInclude,
  reviews: {
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  },
};

export const createProduct = async (data) => {
  return prisma.product.create({
    data: {
      ...data,
      slug: data.slug ?? slugify(data.name),
    },
    include: productInclude,
  });
};

export const getAllProducts = async ({
  includeInactive = false,
  category,
  search,
} = {}) => {
  const where = {};

  if (!includeInactive) {
    where.status = "ACTIVE";
    where.category = { isActive: true };
  }

  if (category) {
    const categoryId = Number(category);

    if (Number.isInteger(categoryId) && categoryId > 0) {
      where.categoryId = categoryId;
    } else {
      where.category = { ...(where.category ?? {}), slug: String(category) };
    }
  }

  if (search) {
    where.name = { contains: String(search) };
  }

  return prisma.product.findMany({
    where,
    include: productInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getProductById = async (id, { includeInactive = false } = {}) => {
  return prisma.product.findFirstOrThrow({
    where: {
      id,
      ...(includeInactive ? {} : { status: "ACTIVE" }),
    },
    include: productDetailInclude,
  });
};

export const getProductBySlug = async (
  slug,
  { includeInactive = false } = {},
) => {
  return prisma.product.findFirstOrThrow({
    where: {
      slug,
      ...(includeInactive ? {} : { status: "ACTIVE" }),
    },
    include: productDetailInclude,
  });
};

export const updateProduct = async (id, data) => {
  const updateData = { ...data };

  if (data.name && !data.slug) {
    updateData.slug = slugify(data.name);
  }

  return prisma.product.update({
    where: { id },
    data: updateData,
    include: productInclude,
  });
};

export const deleteProduct = async (id) => {
  return prisma.product.delete({ where: { id } });
};
