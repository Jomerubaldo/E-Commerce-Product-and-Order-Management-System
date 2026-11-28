import express from "express";
import { adminOnly, authenticate } from "../middleware/auth.js";
import {
  deleteCart,
  getAllCarts,
  getCartById,
  getMyCart,
} from "../controllers/cartController.js";

const router = express.Router();

router.get("/me", authenticate, getMyCart);
router.get("/", ...adminOnly, getAllCarts);
router.get("/:id", ...adminOnly, getCartById);
router.delete("/:id", ...adminOnly, deleteCart);

export default router;
