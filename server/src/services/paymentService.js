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

// Demo payment lifecycle. Real gateways would drive these transitions from
// signed webhooks; here an admin or staff member moves the payment through
// the same states.
const paymentTransitions = {
  PENDING: ["AWAITING_VERIFICATION", "PAID", "REFUNDED"],
  AWAITING_VERIFICATION: ["VERIFIED", "REJECTED"],
  VERIFIED: ["PAID", "REFUNDED"],
  REJECTED: ["AWAITING_VERIFICATION", "REFUNDED"],
  PAID: ["REFUNDED"],
  REFUNDED: [],
  CANCELLED: [],
};

const canViewAllPayments = (user) =>
  ["ADMIN", "STAFF"].includes(user.role);

export const getAllPayments = async (user) => {
  return prisma.payment.findMany({
    where: canViewAllPayments(user) ? undefined : { order: { userId: user.id } },
    include: paymentInclude,
    orderBy: { createdAt: "desc" },
  });
};

export const getPaymentById = async (id, user) => {
  return prisma.payment.findFirstOrThrow({
    where: {
      id,
      ...(canViewAllPayments(user) ? {} : { order: { userId: user.id } }),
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

    if (payment.order.status === "CANCELLED") {
      throw httpError(400, "This order has been cancelled.");
    }

    if (!["PENDING", "REJECTED"].includes(payment.status)) {
      throw httpError(
        400,
        "Payment proof cannot be added in its current state.",
      );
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

export const verifyPayment = async (id, status, actorId) => {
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

    if (payment.order.status === "CANCELLED") {
      throw httpError(400, "This order has been cancelled.");
    }

    const nextStatuses = paymentTransitions[payment.status] ?? [];

    if (!nextStatuses.includes(status)) {
      throw httpError(
        400,
        `Cannot change payment status from ${payment.status} to ${status}.`,
      );
    }

    if (
      status === "PAID" &&
      payment.method === "GCASH" &&
      payment.status !== "VERIFIED"
    ) {
      throw httpError(400, "Verify the GCash proof before marking it paid.");
    }

    const shouldConfirmOrder =
      (status === "VERIFIED" || status === "PAID") &&
      payment.order.status === "PENDING";

    if (shouldConfirmOrder) {
      const numericActorId = Number(actorId);
      const hasActor = Number.isInteger(numericActorId);

      if (hasActor) {
        await tx.$executeRaw`SET @app_actor_id = ${numericActorId}`;
      }

      try {
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: "CONFIRMED" },
        });
      } finally {
        if (hasActor) {
          await tx.$executeRaw`SET @app_actor_id = NULL`;
        }
      }
    }

    return tx.payment.update({
      where: { id },
      data: { status },
      include: paymentInclude,
    });
  });
};

export const updatePayment = async (id, data) => {
  // Only non-financial fields are editable here; status changes must go
  // through verifyPayment so the lifecycle above cannot be bypassed.
  const updateData = {};

  if (data.method !== undefined) updateData.method = data.method;
  if (data.referenceNumber !== undefined) {
    updateData.referenceNumber = data.referenceNumber;
  }

  return prisma.payment.update({
    where: { id },
    data: updateData,
    include: paymentInclude,
  });
};

export const deletePayment = async (id) => {
  return prisma.payment.delete({ where: { id } });
};
