import express from "express";
import { adminOnly, customerOnly } from "../middleware/auth.js";
import {
  deleteCart,
  getAllCarts,
  getCartById,
  getMyCart,
} from "../controllers/cartController.js";

const router = express.Router();

router.get("/me", ...customerOnly, getMyCart);
router.get("/", ...adminOnly, getAllCarts);
router.get("/:id", ...adminOnly, getCartById);
router.delete("/:id", ...adminOnly, deleteCart);

export default router;
