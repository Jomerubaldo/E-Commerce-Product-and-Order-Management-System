import express from "express";
import { adminOnly } from "../middleware/auth.js";
import {
  createPaymentProof,
  deletePaymentProof,
  getAllPaymentProofs,
  getPaymentProofById,
  updatePaymentProof,
} from "../controllers/paymentProofController.js";

const router = express.Router();

router.use(...adminOnly);

router.post("/", createPaymentProof);
router.get("/", getAllPaymentProofs);
router.get("/:id", getPaymentProofById);
router.patch("/:id", updatePaymentProof);
router.delete("/:id", deletePaymentProof);

export default router;
