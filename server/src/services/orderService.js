import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";

const orderInclude = {
  user: { select: { id: true, name: true, email: true, phone: true } },
  address: true,
  items: {
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: { where: { isPrimary: true }, take: 1 },
            },
          },
        },
      },
    },
  },
  payment: { include: { proofs: true } },
};

const statusTransitions = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const generateOrderNumber = () =>
  `ORD-${Date.now()}-${Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0")}`;

export const checkout = async (
  userId,
  { addressId, paymentMethod, shippingFee = 0 },
) => {
  return prisma.$transaction(async (tx) => {
    const address = await tx.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw httpError(400, "Selected delivery address was not found.");
    }

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw httpError(400, "Your cart is empty.");
    }

    const lines = cart.items.map((item) => {
      const unitPrice = Number(
        item.variant.priceOverride ?? item.variant.product.price,
      );

      return {
        item,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      };
    });

    for (const { item } of lines) {
      if (item.quantity > item.variant.stock) {
        throw httpError(
          409,
          `Not enough stock for ${item.variant.product.name} (${item.variant.size}/${item.variant.color}). Only ${item.variant.stock} left.`,
        );
      }
    }

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const fee = Number(shippingFee) || 0;
    const totalAmount = subtotal + fee;

    const order = await tx.order.create({
      data: {
        userId,
        addressId: address.id,
        orderNumber: generateOrderNumber(),
        recipientName: address.recipientName,
        recipientPhone: address.phone,
        addressLine: address.addressLine,
        barangay: address.barangay,
        city: address.city,
        province: address.province,
        postalCode: address.postalCode,
        subtotal,
        shippingFee: fee,
        totalAmount,
        status: "PENDING",
        items: {
          create: lines.map(({ item, unitPrice, lineTotal }) => ({
            variantId: item.variantId,
            productName: item.variant.product.name,
            sku: item.variant.sku,
            size: item.variant.size,
            color: item.variant.color,
            quantity: item.quantity,
            unitPrice,
            lineTotal,
          })),
        },
        payment: {
          create: {
            method: paymentMethod,
            status: "PENDING",
            amount: totalAmount,
          },
        },
      },
      include: orderInclude,
    });

    for (const { item } of lines) {
      const updated = await tx.productVariant.updateMany({
        where: { id: item.variantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });

      if (updated.count === 0) {
        throw httpError(
          409,
          "Stock changed while checking out. Please review your cart and try again.",
        );
      }

      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          actorId: userId,
          type: "SALE",
          quantity: item.quantity,
          reason: `Order ${order.orderNumber}`,
        },
      });
    }

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return order;
  });
};

export const getAllOrders = async (user) => {
  return prisma.order.findMany({
    where: user.role === "ADMIN" ? undefined : { userId: user.id },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getOrderById = async (id, user) => {
  return prisma.order.findFirstOrThrow({
    where: {
      id,
      ...(user.role === "ADMIN" ? {} : { userId: user.id }),
    },
    include: orderInclude,
  });
};

export const updateOrderStatus = async (id, status, actorId) => {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: { items: true, payment: true },
    });

    if (!order) {
      throw httpError(404, "Order not found.");
    }

    if (order.status === status) {
      return tx.order.findUnique({ where: { id }, include: orderInclude });
    }

    const allowed = statusTransitions[order.status] ?? [];

    if (!allowed.includes(status)) {
      throw httpError(
        400,
        `Cannot change order status from ${order.status} to ${status}.`,
      );
    }

    if (status === "CANCELLED") {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: item.variantId,
            actorId,
            type: "RETURN",
            quantity: item.quantity,
            reason: `Cancelled order ${order.orderNumber}`,
          },
        });
      }

      if (
        order.payment &&
        ["PAID", "VERIFIED"].includes(order.payment.status)
      ) {
        await tx.payment.update({
          where: { orderId: order.id },
          data: { status: "REFUNDED" },
        });
      }
    }

    if (status === "DELIVERED" && order.payment?.method === "COD") {
      await tx.payment.update({
        where: { orderId: order.id },
        data: { status: "PAID" },
      });
    }

    return tx.order.update({
      where: { id },
      data: { status },
      include: orderInclude,
    });
  });
};

export const deleteOrder = async (id) => {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id } });

    await tx.payment.deleteMany({ where: { orderId: order.id } });
    await tx.orderItem.deleteMany({ where: { orderId: order.id } });

    return tx.order.delete({ where: { id } });
  });
};
