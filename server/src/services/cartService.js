import { prisma } from "../config/database.js";

const cartInclude = {
  user: { select: { id: true, name: true, email: true } },
  items: {
    include: {
      variant: { include: { product: true } },
    },
  },
};

export const myCartInclude = {
  items: {
    orderBy: { createdAt: "desc" },
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: {
                orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
                take: 1,
              },
            },
          },
        },
      },
    },
  },
};

export const getCartByUserId = async (userId) => {
  const existing = await prisma.cart.findUnique({
    where: { userId },
    include: myCartInclude,
  });

  if (existing) {
    return existing;
  }

  return prisma.cart.create({
    data: { userId },
    include: myCartInclude,
  });
};

export const getAllCarts = async () => {
  return prisma.cart.findMany({
    include: cartInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getCartById = async (id) => {
  return prisma.cart.findUniqueOrThrow({
    where: { id },
    include: cartInclude,
  });
};

export const deleteCart = async (id) => {
  return prisma.cart.delete({ where: { id } });
};
