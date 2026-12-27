import { prisma } from "../config/database.js";
import { deleteImage } from "./cloudinaryService.js";
import { httpError } from "../utils/helpers.js";
import { getPagination } from "../utils/pagination.js";

const orderInclude = {
  user: { select: { id: true, name: true, email: true, phone: true } },
  address: true,
  items: {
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
  payment: { include: { proofs: true } },
  statusLogs: {
    orderBy: { changedAt: "desc" },
    take: 20,
    include: { actor: { select: { id: true, name: true } } },
  },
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

export const checkout = async (userId, { addressId, paymentMethod }) => {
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
      if (item.variant.product.status !== "ACTIVE") {
        throw httpError(
          400,
          `${item.variant.product.name} is no longer available. Please remove it from your cart.`,
        );
      }

      if (item.quantity > item.variant.stock) {
        throw httpError(
          409,
          `Not enough stock for ${item.variant.product.name} (${item.variant.size}/${item.variant.color}). Only ${item.variant.stock} left.`,
        );
      }
    }

    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    // The shipping-fee rule also lives in the database as fn_shipping_fee().
    // Calling it here proves the function is part of the real checkout flow.
    const [feeRow] = await tx.$queryRaw`SELECT fn_shipping_fee(${subtotal}) AS fee`;
    const fee = Number(feeRow.fee);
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

export const getAllOrders = async (
  user,
  { status, search, page, limit } = {},
) => {
  const canViewAllOrders = ["ADMIN", "STAFF"].includes(user.role);
  const where = canViewAllOrders ? {} : { userId: user.id };

  if (status) {
    where.status = status;
  }

  if (search) {
    const term = String(search).trim();

    if (term) {
      where.OR = [
        { orderNumber: { contains: term } },
        { recipientName: { contains: term } },
        { user: { name: { contains: term } } },
        { user: { email: { contains: term } } },
      ];
    }
  }

  const pagination = getPagination({ page, limit });

  const [items, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.order.count({ where }),
  ]);

  return { items, total };
};

export const getOrderById = async (id, user) => {
  const canViewAllOrders = ["ADMIN", "STAFF"].includes(user.role);

  return prisma.order.findFirstOrThrow({
    where: {
      id,
      ...(canViewAllOrders ? {} : { userId: user.id }),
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

      if (order.payment) {
        await tx.payment.update({
          where: { orderId: order.id },
          data: {
            status: ["PAID", "VERIFIED"].includes(order.payment.status)
              ? "REFUNDED"
              : ["REFUNDED", "CANCELLED"].includes(order.payment.status)
                ? order.payment.status
                : "CANCELLED",
          },
        });
      }
    }

    if (status === "DELIVERED" && order.payment?.method === "COD") {
      await tx.payment.update({
        where: { orderId: order.id },
        data: { status: "PAID" },
      });
    }

    await tx.$executeRaw`SET @app_actor_id = ${Number(actorId)}`;

    const updatedOrder = await tx.order.update({
      where: { id },
      data: { status },
      include: orderInclude,
    });

    await tx.$executeRaw`SET @app_actor_id = NULL`;

    return updatedOrder;
  });
};

// Customers can cancel their own orders only while they are still PENDING.
// Once the store accepts (CONFIRMED) or starts processing the order, only an
// admin or staff member can cancel it.
export const cancelOrderByCustomer = async (id, userId) => {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, userId },
      include: { items: true, payment: true },
    });

    if (!order) {
      throw httpError(404, "Order not found.");
    }

    if (order.status === "CANCELLED") {
      return tx.order.findUnique({ where: { id }, include: orderInclude });
    }

    if (order.status !== "PENDING") {
      throw httpError(
        400,
        "This order can no longer be cancelled because the store has already accepted or processed it. Please contact support for help.",
      );
    }

    for (const item of order.items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });

      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          actorId: userId,
          type: "RETURN",
          quantity: item.quantity,
          reason: `Customer cancelled order ${order.orderNumber}`,
        },
      });
    }

    if (order.payment) {
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: ["PAID", "VERIFIED"].includes(order.payment.status)
            ? "REFUNDED"
            : "CANCELLED",
        },
      });
    }

    await tx.$executeRaw`SET @app_actor_id = ${Number(userId)}`;

    const updatedOrder = await tx.order.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: orderInclude,
    });

    await tx.$executeRaw`SET @app_actor_id = NULL`;

    return updatedOrder;
  });
};

export const deleteOrder = async (id) => {
  const proofPublicIds = [];

  const deleted = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      include: {
        items: true,
        payment: { include: { proofs: true } },
      },
    });

    // A cancelled order already returned its stock when it was cancelled, so
    // only non-cancelled orders need the stock restored on delete.
    if (order.status !== "CANCELLED") {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: item.variantId,
            type: "RETURN",
            quantity: item.quantity,
            reason: `Deleted order ${order.orderNumber}`,
          },
        });
      }
    }

    for (const proof of order.payment?.proofs ?? []) {
      if (proof.publicId) proofPublicIds.push(proof.publicId);
    }

    await tx.payment.deleteMany({ where: { orderId: order.id } });
    await tx.orderItem.deleteMany({ where: { orderId: order.id } });

    return tx.order.delete({ where: { id } });
  });

  await Promise.allSettled(
    proofPublicIds.map((publicId) => deleteImage(publicId)),
  );

  return deleted;
};
