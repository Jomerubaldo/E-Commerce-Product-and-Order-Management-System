import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";

const cartItemInclude = {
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
};

export const addCartItem = async (userId, { variantId, quantity }) => {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant) {
      throw httpError(404, "Product variant not found.");
    }

    if (variant.product.status !== "ACTIVE") {
      throw httpError(400, "This product is not available.");
    }

    let cart = await tx.cart.findUnique({ where: { userId } });

    if (!cart) {
      cart = await tx.cart.create({ data: { userId } });
    }

    const existing = await tx.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });

    const newQuantity = (existing?.quantity ?? 0) + quantity;

    if (newQuantity > variant.stock) {
      throw httpError(
        409,
        `Only ${variant.stock} item(s) left in stock for this variant.`,
      );
    }

    if (existing) {
      return tx.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQuantity },
        include: cartItemInclude,
      });
    }

    return tx.cartItem.create({
      data: { cartId: cart.id, variantId, quantity },
      include: cartItemInclude,
    });
  });
};

export const getAllCartItems = async () => {
  return prisma.cartItem.findMany({
    include: cartItemInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getCartItemById = async (id) => {
  return prisma.cartItem.findUniqueOrThrow({
    where: { id },
    include: cartItemInclude,
  });
};

export const updateCartItem = async (userId, itemId, { quantity }) => {
  return prisma.$transaction(async (tx) => {
    const item = await tx.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true, variant: true },
    });

    if (!item) {
      throw httpError(404, "Cart item not found.");
    }

    if (item.cart.userId !== userId) {
      throw httpError(403, "You do not have permission to update this item.");
    }

    if (quantity > item.variant.stock) {
      throw httpError(
        409,
        `Only ${item.variant.stock} item(s) left in stock for this variant.`,
      );
    }

    return tx.cartItem.update({
      where: { id: itemId },
      data: { quantity },
      include: cartItemInclude,
    });
  });
};

export const deleteCartItem = async (userId, itemId) => {
  return prisma.$transaction(async (tx) => {
    const item = await tx.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });

    if (!item) {
      throw httpError(404, "Cart item not found.");
    }

    if (item.cart.userId !== userId) {
      throw httpError(403, "You do not have permission to remove this item.");
    }

    return tx.cartItem.delete({ where: { id: itemId } });
  });
};
