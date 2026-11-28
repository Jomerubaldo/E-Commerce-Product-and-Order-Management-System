import { prisma } from "../config/database.js";
import { httpError } from "../utils/helpers.js";

const paymentInclude = {
  order: {
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: true,
    },
  },
  proofs: true,
};

export const getAllPayments = async (user) => {
  return prisma.payment.findMany({
    where: user.role === "ADMIN" ? undefined : { order: { userId: user.id } },
    include: paymentInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getPaymentById = async (id, user) => {
  return prisma.payment.findFirstOrThrow({
    where: {
      id,
      ...(user.role === "ADMIN" ? {} : { order: { userId: user.id } }),
    },
    include: paymentInclude,
  });
};

export const addPaymentProof = async (paymentId, user, data) => {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment) {
      throw httpError(404, "Payment not found.");
    }

    if (payment.order.userId !== user.id && user.role !== "ADMIN") {
      throw httpError(403, "You do not have permission to update this payment.");
    }

    if (payment.method !== "GCASH") {
      throw httpError(400, "Proof of payment is only required for GCash.");
    }

    if (["PAID", "REFUNDED"].includes(payment.status)) {
      throw httpError(400, "This payment can no longer be updated.");
    }

    const proof = await tx.paymentProof.create({
      data: { paymentId, ...data },
    });

    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: { status: "AWAITING_VERIFICATION" },
      include: paymentInclude,
    });

    return { proof, payment: updated };
  });
};

export const verifyPayment = async (id, status) => {
  const allowed = ["VERIFIED", "REJECTED", "PAID"];

  if (!allowed.includes(status)) {
    throw httpError(400, "Invalid verification status.");
  }

  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id },
      include: { order: true },
    });

    if (!payment) {
      throw httpError(404, "Payment not found.");
    }

    if (
      ["VERIFIED", "PAID"].includes(status) &&
      payment.order.status === "PENDING"
    ) {
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: "CONFIRMED" },
      });
    }

    return tx.payment.update({
      where: { id },
      data: { status },
      include: paymentInclude,
    });
  });
};

export const updatePayment = async (id, data) => {
  return prisma.payment.update({
    where: { id },
    data,
    include: paymentInclude,
  });
};

export const deletePayment = async (id) => {
  return prisma.payment.delete({ where: { id } });
};
