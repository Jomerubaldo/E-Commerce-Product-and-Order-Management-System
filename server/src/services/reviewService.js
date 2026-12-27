import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";
import { getPagination } from "../utils/pagination.js";

const reviewInclude = {
  user: { select: { id: true, name: true } },
  product: { select: { id: true, name: true, slug: true } },
};

export const createReview = async (userId, data) => {
  const deliveredItem = await prisma.orderItem.findFirst({
    where: {
      variant: { productId: data.productId },
      order: { userId, status: "DELIVERED" },
    },
  });

  if (!deliveredItem) {
    throw httpError(
      403,
      "You can review this product only after your order has been delivered.",
    );
  }

  return prisma.review.create({
    data: { ...data, userId },
    include: reviewInclude,
  });
};

export const getAllReviews = async ({
  productId,
  search,
  page,
  limit,
} = {}) => {
  const where = {};

  if (productId) {
    where.productId = productId;
  }

  if (search) {
    const term = String(search).trim();

    if (term) {
      where.OR = [
        { comment: { contains: term } },
        { user: { name: { contains: term } } },
        { product: { name: { contains: term } } },
      ];
    }
  }

  const pagination = getPagination({ page, limit });

  const [items, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      include: reviewInclude,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.review.count({ where }),
  ]);

  return { items, total };
};

export const getReviewById = async (id) => {
  return prisma.review.findUniqueOrThrow({
    where: { id },
    include: reviewInclude,
  });
};

export const updateReview = async (id, user, data) => {
  const review = await prisma.review.findUniqueOrThrow({ where: { id } });

  if (review.userId !== user.id && user.role !== "ADMIN") {
    throw httpError(403, "You do not have permission to update this review.");
  }

  return prisma.review.update({
    where: { id },
    data,
    include: reviewInclude,
  });
};

export const deleteReview = async (id, user) => {
  const review = await prisma.review.findUniqueOrThrow({ where: { id } });
  const canModerate = ["ADMIN", "STAFF"].includes(user.role);

  if (review.userId !== user.id && !canModerate) {
    throw httpError(403, "You do not have permission to delete this review.");
  }

  return prisma.review.delete({ where: { id } });
};
