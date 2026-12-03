import { prisma } from "../config/database.js";
import { deleteImage } from "./cloudinaryService.js";
import { httpError, slugify } from "../utils/helpers.js";
import { getPagination } from "../utils/pagination.js";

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

const productSorts = {
  newest: { createdAt: "desc" },
  "price-asc": { price: "asc" },
  "price-desc": { price: "desc" },
  "name-asc": { name: "asc" },
  "name-desc": { name: "desc" },
};

export const getAllProducts = async ({
  includeInactive = false,
  category,
  search,
  minPrice,
  maxPrice,
  inStock = false,
  sort = "newest",
  page,
  limit,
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
    const term = String(search).trim();

    if (term) {
      where.name = { contains: term };
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};

    if (minPrice !== undefined && minPrice !== "") {
      where.price.gte = Number(minPrice);
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      where.price.lte = Number(maxPrice);
    }
  }

  if (inStock) {
    where.variants = { some: { stock: { gt: 0 } } };
  }

  const pagination = getPagination({ page, limit });

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: productSorts[sort] ?? productSorts.newest,
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.product.count({ where }),
  ]);

  return { items, total };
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
  const images = await prisma.productImage.findMany({
    where: { productId: id },
    select: { publicId: true },
  });

  const deleted = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUniqueOrThrow({
      where: { id },
      include: { variants: { select: { id: true } } },
    });

    const variantIds = product.variants.map((variant) => variant.id);

    if (variantIds.length > 0) {
      const orderItemCount = await tx.orderItem.count({
        where: { variantId: { in: variantIds } },
      });

      if (orderItemCount > 0) {
        throw httpError(
          409,
          `Cannot delete "${product.name}" because it appears in ${orderItemCount} order item(s). Archive the product instead to keep order history intact.`,
        );
      }

      await tx.cartItem.deleteMany({ where: { variantId: { in: variantIds } } });
      await tx.inventoryMovement.deleteMany({
        where: { variantId: { in: variantIds } },
      });
      await tx.productVariant.deleteMany({ where: { id: { in: variantIds } } });
    }

    await tx.review.deleteMany({ where: { productId: id } });

    return tx.product.delete({ where: { id } });
  });

  // Remove the Cloudinary assets after the database commit. Failures are
  // non-fatal so a storage hiccup cannot block the delete.
  await Promise.allSettled(
    images
      .map((image) => image.publicId)
      .filter(Boolean)
      .map((publicId) => deleteImage(publicId)),
  );

  return deleted;
};
