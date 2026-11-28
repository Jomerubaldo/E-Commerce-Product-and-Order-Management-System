import { z } from "zod";
import * as paymentService from "../services/paymentService.js";
import { deleteImage, uploadBuffer } from "../services/cloudinaryService.js";
import { handleError, hasAtLeastOneField, parseIdParam } from "../utils/helpers.js";

const paymentMethodSchema = z.enum(["COD", "GCASH"]);

const paymentStatusSchema = z.enum([
  "PENDING",
  "AWAITING_VERIFICATION",
  "VERIFIED",
  "REJECTED",
  "PAID",
  "REFUNDED",
]);

const updatePaymentSchema = z
  .object({
    method: paymentMethodSchema.optional(),
    status: paymentStatusSchema.optional(),
    amount: z.coerce.number().nonnegative().optional(),
    referenceNumber: z.string().trim().max(100).nullable().optional(),
  })
  .refine(hasAtLeastOneField, {
    message: "Provide at least one field to update.",
  });

const verifyPaymentSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED", "PAID"]),
});

export const getAllPayments = async (req, res) => {
  try {
    const payments = await paymentService.getAllPayments(req.user);

    return res.status(200).json({
      success: true,
      message: "Payments retrieved successfully.",
      data: payments,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getPaymentById = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const payment = await paymentService.getPaymentById(id, req.user);

    return res.status(200).json({
      success: true,
      message: "Payment retrieved successfully.",
      data: payment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const addPaymentProof = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message:
        'Proof image is required. Send multipart/form-data with field name "image".',
    });
  }

  let uploaded = null;

  try {
    uploaded = await uploadBuffer(
      req.file.buffer,
      "ecommerce/payment-proofs",
    );

    const result = await paymentService.addPaymentProof(id, req.user, {
      imageUrl: uploaded.secure_url,
      publicId: uploaded.public_id,
    });

    return res.status(201).json({
      success: true,
      message: "Payment proof uploaded successfully.",
      data: result,
    });
  } catch (error) {
    if (uploaded) {
      try {
        await deleteImage(uploaded.public_id);
      } catch (cleanupError) {
        console.error("Failed to clean up Cloudinary image:", cleanupError);
      }
    }

    return handleError(res, error);
  }
};

export const verifyPayment = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const { status } = verifyPaymentSchema.parse(req.body);
    const payment = await paymentService.verifyPayment(id, status);

    return res.status(200).json({
      success: true,
      message: "Payment updated successfully.",
      data: payment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updatePayment = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const data = updatePaymentSchema.parse(req.body);
    const payment = await paymentService.updatePayment(id, data);

    return res.status(200).json({
      success: true,
      message: "Payment updated successfully.",
      data: payment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deletePayment = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const payment = await paymentService.deletePayment(id);

    return res.status(200).json({
      success: true,
      message: "Payment deleted successfully.",
      data: payment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
