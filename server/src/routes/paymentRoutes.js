import express from "express";
import { adminOnly, authenticate, staffOrAdmin } from "../middleware/auth.js";
import upload from "../middleware/upload.js";
import {
  addPaymentProof,
  deletePayment,
  getAllPayments,
  getPaymentById,
  updatePayment,
  verifyPayment,
} from "../controllers/paymentController.js";

const router = express.Router();

router.get("/", authenticate, getAllPayments);
router.get("/:id", authenticate, getPaymentById);
router.post(
  "/:id/proofs",
  authenticate,
  upload.single("image"),
  addPaymentProof,
);
router.patch("/:id/verify", ...staffOrAdmin, verifyPayment);
router.patch("/:id", ...adminOnly, updatePayment);
router.delete("/:id", ...adminOnly, deletePayment);

export default router;
