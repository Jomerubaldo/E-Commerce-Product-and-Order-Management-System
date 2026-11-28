import express from "express";
import { adminOnly, authenticate } from "../middleware/auth.js";
import {
  createCartItem,
  deleteCartItem,
  getAllCartItems,
  getCartItemById,
  updateCartItem,
} from "../controllers/cartItemController.js";

const router = express.Router();

router.post("/", authenticate, createCartItem);
router.patch("/:id", authenticate, updateCartItem);
router.delete("/:id", authenticate, deleteCartItem);
router.get("/", ...adminOnly, getAllCartItems);
router.get("/:id", ...adminOnly, getCartItemById);

export default router;
