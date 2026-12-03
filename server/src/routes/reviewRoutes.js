import express from "express";
import { authenticate, customerOnly } from "../middleware/auth.js";
import {
  createReview,
  deleteReview,
  getAllReviews,
  getReviewById,
  updateReview,
} from "../controllers/reviewController.js";

const router = express.Router();

router.get("/", getAllReviews);
router.get("/:id", getReviewById);
// Only customers can write reviews; admins may still moderate (edit/delete).
router.post("/", ...customerOnly, createReview);
router.patch("/:id", authenticate, updateReview);
router.delete("/:id", authenticate, deleteReview);

export default router;
