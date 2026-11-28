import { z } from "zod";
import * as reviewService from "../services/reviewService.js";
import { handleError, hasAtLeastOneField, parseIdParam } from "../utils/helpers.js";

const createReviewSchema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

const updateReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    comment: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(hasAtLeastOneField, {
    message: "Provide at least one field to update.",
  });

export const createReview = async (req, res) => {
  try {
    const data = createReviewSchema.parse(req.body);
    const review = await reviewService.createReview(req.user.id, data);

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      data: review,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllReviews = async (req, res) => {
  try {
    let productId;

    if (req.query.productId !== undefined) {
      const parsed = z.coerce
        .number()
        .int()
        .positive()
        .safeParse(req.query.productId);

      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Invalid productId filter.",
        });
      }

      productId = parsed.data;
    }

    const reviews = await reviewService.getAllReviews({ productId });

    return res.status(200).json({
      success: true,
      message: "Reviews retrieved successfully.",
      data: reviews,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getReviewById = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const review = await reviewService.getReviewById(id);

    return res.status(200).json({
      success: true,
      message: "Review retrieved successfully.",
      data: review,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateReview = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const data = updateReviewSchema.parse(req.body);
    const review = await reviewService.updateReview(id, req.user, data);

    return res.status(200).json({
      success: true,
      message: "Review updated successfully.",
      data: review,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteReview = async (req, res) => {
  const id = parseIdParam(req, res);
  if (id === null) return;

  try {
    const review = await reviewService.deleteReview(id, req.user);

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
      data: review,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
